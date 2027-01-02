-- Joint budget: a member can let their group EDIT their budget, not only read
-- it. Until now every family policy was SELECT, so "ortak bütçe" could be
-- looked at and never managed.
--
-- A flag next to the level rather than a fifth level: reading is still decided
-- by record_shared_with_me alone, and every reader of `level` keeps working.
-- It is off for everyone, including people who already share in full. Being
-- able to see someone's salary was agreed to; being able to change it was not.
--
-- Three things stay with the owner even then:
--   * lines fed by a savings goal (the goal writes them, by id)
--   * spends mirrored from the shared ledger (the wallet toggle owns them)
--   * ownership itself: a row can never be moved to another person

alter table public.module_shares
  add column can_edit boolean not null default false;

comment on column public.module_shares.can_edit is
  'Budget only: the group may add, change and delete this member''s rows. Counts only while level = full.';

-- The owner has to be a member still: leaving a group leaves the share row
-- behind, and a right to write must not outlive the membership.
create function public.budget_managed_with_me(p_owner uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.module_shares s
    join public.family_members me
      on me.family_id = s.family_id and me.user_id = (select auth.uid())
    join public.family_members owner
      on owner.family_id = s.family_id and owner.user_id = s.user_id
    where s.user_id = p_owner
      and s.module = 'budget'
      and s.level = 'full'
      and s.can_edit
  );
$$;

revoke execute on function public.budget_managed_with_me(uuid) from public, anon;
grant execute on function public.budget_managed_with_me(uuid)
  to authenticated, service_role;

create policy "incomes_insert_family" on public.incomes
  for insert to authenticated
  with check (public.budget_managed_with_me(user_id));
create policy "incomes_update_family" on public.incomes
  for update to authenticated
  using (public.budget_managed_with_me(user_id))
  with check (public.budget_managed_with_me(user_id));
create policy "incomes_delete_family" on public.incomes
  for delete to authenticated
  using (public.budget_managed_with_me(user_id));

create policy "expense_items_insert_family" on public.expense_items
  for insert to authenticated
  with check (source = 'manual' and public.budget_managed_with_me(user_id));
create policy "expense_items_update_family" on public.expense_items
  for update to authenticated
  using (source = 'manual' and public.budget_managed_with_me(user_id))
  with check (source = 'manual' and public.budget_managed_with_me(user_id));
create policy "expense_items_delete_family" on public.expense_items
  for delete to authenticated
  using (source = 'manual' and public.budget_managed_with_me(user_id));

create policy "transactions_insert_family" on public.transactions
  for insert to authenticated
  with check (
    shared_expense_id is null and public.budget_managed_with_me(user_id)
  );
create policy "transactions_update_family" on public.transactions
  for update to authenticated
  using (shared_expense_id is null and public.budget_managed_with_me(user_id))
  with check (
    shared_expense_id is null and public.budget_managed_with_me(user_id)
  );
create policy "transactions_delete_family" on public.transactions
  for delete to authenticated
  using (shared_expense_id is null and public.budget_managed_with_me(user_id));

-- Policies are OR-ed, so an update that turned someone's salary into my own
-- would satisfy the family USING and then my own WITH CHECK.
create function public.pin_budget_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.user_id := old.user_id;
  return new;
end;
$$;

create trigger pin_incomes_owner
  before update on public.incomes
  for each row execute function public.pin_budget_owner();
create trigger pin_expense_items_owner
  before update on public.expense_items
  for each row execute function public.pin_budget_owner();
create trigger pin_transactions_owner
  before update on public.transactions
  for each row execute function public.pin_budget_owner();

notify pgrst, 'reload schema';
