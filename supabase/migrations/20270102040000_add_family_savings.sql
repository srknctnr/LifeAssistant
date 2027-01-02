-- Members of a group can put money aside for each other's products.
--
-- The row still belongs to the product's owner (user_id), so everything that
-- adds savings up keeps being right without knowing about this; added_by only
-- says whose hand it was. Null means the owner's own.
--
-- It goes through functions, not through a wider insert policy, because a
-- saving above the month's share also lowers the plan and its budget line,
-- and those stay out of reach of everybody but their owner.

alter table public.savings_contributions
  add column added_by uuid references auth.users (id) on delete set null;

comment on column public.savings_contributions.added_by is
  'The group member who put it in, when that is not the owner. Written by save_for_family only.';

create index savings_contributions_added_by_idx
  on public.savings_contributions (added_by) where added_by is not null;

-- nobody puts somebody else's name on a saving
drop policy "savings_contributions_insert_own" on public.savings_contributions;
create policy "savings_contributions_insert_own" on public.savings_contributions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and added_by is null
    and exists (
      select 1 from public.wishlist_items w
      where w.id = wishlist_item_id and w.user_id = (select auth.uid())
    )
  );

-- Somebody else's product that I may see in a group we are both still in.
-- The share row outlives a membership, so both are asked for.
create function public.wish_open_to_me(p_wish uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.wishlist_items w
    join public.module_shares s
      on s.user_id = w.user_id and s.module = 'wishlist'
    join public.family_members me
      on me.family_id = s.family_id and me.user_id = (select auth.uid())
    join public.family_members owner
      on owner.family_id = s.family_id and owner.user_id = w.user_id
    where w.id = p_wish
      and w.user_id <> (select auth.uid())
      and (s.level = 'full' or (s.level = 'ask' and w.is_family_visible))
  );
$$;

-- Moves a plan to what its savings now ask for. The app works the amount out
-- (one rule, monthlyAfter); this only accepts one the savings can explain, so
-- the right to add money never becomes a right to rewrite someone's plan.
create function public.replan_after_saving(
  p_wish uuid, p_monthly numeric, p_lower boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date := timezone('Europe/Istanbul', now())::date;
  v_goal public.savings_goals%rowtype;
  v_target date;
  v_left numeric;
  v_months int;
begin
  if p_monthly is null then return; end if;

  select * into v_goal from public.savings_goals
  where wishlist_item_id = p_wish and status in ('active', 'paused')
  for update;
  if not found then return; end if;

  select target_date into v_target from public.wishlist_items where id = p_wish;
  select v_goal.target_amount - coalesce(sum(amount), 0) into v_left
  from public.savings_contributions where wishlist_item_id = p_wish;

  if p_monthly = 0 then
    if v_left > 0 then
      raise exception 'Birikim bu arada değişti, kapatıp yeniden dene.';
    end if;
    update public.expense_items
    set ended_on = (date_trunc('month', v_today) + interval '1 month')::date
    where id = v_goal.expense_item_id;
    return;
  end if;

  v_months := greatest(1,
    (extract(year from v_target) - extract(year from v_today)) * 12
    + extract(month from v_target) - extract(month from v_today));
  if p_monthly < 0
    or v_left <= 0
    or (p_lower and p_monthly > v_goal.monthly_amount)
    or (not p_lower and p_monthly < v_goal.monthly_amount)
    -- with the same amount only the line that had ended comes back
    or (p_monthly <> v_goal.monthly_amount and (
      v_target is null
      or p_monthly < floor(v_left / v_months)
      or p_monthly > ceil((v_left + v_goal.monthly_amount) / greatest(1, v_months - 1))
    ))
  then
    raise exception 'Birikim bu arada değişti, kapatıp yeniden dene.';
  end if;

  update public.savings_goals set monthly_amount = p_monthly
  where id = v_goal.id;
  update public.expense_items set amount = p_monthly, ended_on = null
  where id = v_goal.expense_item_id;
end;
$$;

-- p_monthly: what the plan asks for afterwards; null leaves it, 0 ends it
create function public.save_for_family(
  p_wish uuid,
  p_amount numeric,
  p_contributed_on date,
  p_note text default null,
  p_monthly numeric default null
) returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.wish_open_to_me(p_wish) then
    raise exception 'Bu ürün seninle paylaşılmamış.';
  end if;
  insert into public.savings_contributions
    (user_id, wishlist_item_id, amount, contributed_on, note, added_by)
  select w.user_id, w.id, p_amount, p_contributed_on, p_note, auth.uid()
  from public.wishlist_items w
  where w.id = p_wish and w.status in ('active', 'converted')
  returning id into v_id;
  if v_id is null then
    raise exception 'Bu ürün alınmış.';
  end if;
  perform public.replan_after_saving(p_wish, p_monthly, true);
  return v_id;
end;
$$;

-- what I put in I can take back; the owner can remove any of them as before
create function public.take_back_family_saving(
  p_id uuid,
  p_monthly numeric default null
) returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_wish uuid;
begin
  delete from public.savings_contributions c
  where c.id = p_id
    and c.added_by = auth.uid()
    and public.wish_open_to_me(c.wishlist_item_id)
  returning c.wishlist_item_id into v_wish;
  if v_wish is null then
    raise exception 'Bu birikimi silme yetkin yok.';
  end if;
  perform public.replan_after_saving(v_wish, p_monthly, false);
end;
$$;

revoke execute on function public.replan_after_saving(uuid, numeric, boolean)
  from public, anon, authenticated;
revoke execute on function public.wish_open_to_me(uuid) from public, anon;
revoke execute on function
  public.save_for_family(uuid, numeric, date, text, numeric) from public, anon;
revoke execute on function public.take_back_family_saving(uuid, numeric)
  from public, anon;
grant execute on function public.wish_open_to_me(uuid)
  to authenticated, service_role;
grant execute on function
  public.save_for_family(uuid, numeric, date, text, numeric)
  to authenticated, service_role;
grant execute on function public.take_back_family_saving(uuid, numeric)
  to authenticated, service_role;

notify pgrst, 'reload schema';
