-- Büyük alımlar: plandan bağımsız birikim ve önem sırası.
--
-- Birikim artık hedefe değil ürüne ait. Eskiden savings_contributions yalnız
-- bir hedefe bağlanabiliyordu: plana almadan para ayrılamıyor, plandan
-- çıkarınca da birikim kaydı hedefle birlikte siliniyordu.

alter table public.savings_contributions
  add column wishlist_item_id uuid
    references public.wishlist_items (id) on delete cascade;

update public.savings_contributions c
set wishlist_item_id = g.wishlist_item_id
from public.savings_goals g
where g.id = c.savings_goal_id;

alter table public.savings_contributions
  alter column wishlist_item_id set not null,
  alter column savings_goal_id drop not null,
  drop constraint savings_contributions_savings_goal_id_fkey,
  add constraint savings_contributions_savings_goal_id_fkey
    foreign key (savings_goal_id)
    references public.savings_goals (id) on delete set null;

create index savings_contributions_wishlist_item_id_idx
  on public.savings_contributions (wishlist_item_id);

comment on column public.savings_contributions.wishlist_item_id is
  'Who the money is for. savings_goal_id only says which plan it currently counts towards, and is null while there is none.';

-- One caller knows the product, another (an app version still open on a
-- phone) only the goal. Whichever is given, the other follows from it, so the
-- two can never name different products.
create function public.link_contribution()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.wishlist_item_id is null then
    select g.wishlist_item_id into new.wishlist_item_id
    from public.savings_goals g
    where g.id = new.savings_goal_id;
  end if;
  new.savings_goal_id := (
    select g.id from public.savings_goals g
    where g.wishlist_item_id = new.wishlist_item_id
  );
  return new;
end;
$$;

create trigger link_contribution
  before insert on public.savings_contributions
  for each row execute function public.link_contribution();

-- money goes only to a product of your own
drop policy "savings_contributions_insert_own" on public.savings_contributions;
create policy "savings_contributions_insert_own" on public.savings_contributions
  for insert to authenticated with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.wishlist_items w
      where w.id = wishlist_item_id and w.user_id = (select auth.uid())
    )
  );
drop policy "savings_contributions_update_own" on public.savings_contributions;
create policy "savings_contributions_update_own" on public.savings_contributions
  for update to authenticated using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.wishlist_items w
      where w.id = wishlist_item_id and w.user_id = (select auth.uid())
    )
  );

-- it used to be read through the goal, which a product may not have
drop policy "savings_contributions_select_family" on public.savings_contributions;
create policy "savings_contributions_select_family" on public.savings_contributions
  for select to authenticated
  using (
    public.record_shared_with_me(
      user_id,
      'wishlist',
      exists (
        select 1 from public.wishlist_items w
        where w.id = wishlist_item_id and w.is_family_visible
      )
    )
  );

-- Same as before, plus the last step: what was already saved joins the plan.
create or replace function public.convert_wishlist_item(
  p_wishlist_item_id uuid,
  p_monthly_amount numeric,
  p_target_date date default null,
  p_start_date date default current_date
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_item public.wishlist_items%rowtype;
  v_expense_id uuid;
  v_goal_id uuid;
begin
  if p_monthly_amount is null or p_monthly_amount <= 0 then
    raise exception 'monthly amount must be positive';
  end if;

  select * into v_item
  from public.wishlist_items
  where id = p_wishlist_item_id
  for update;

  if not found then
    raise exception 'wishlist item not found';
  end if;

  if v_item.status <> 'active' then
    raise exception 'wishlist item is not active';
  end if;

  if p_target_date is not null then
    update public.wishlist_items
    set target_date = p_target_date
    where id = v_item.id;
  end if;

  insert into public.expense_items
    (user_id, name, amount, currency, period, category, source)
  values
    (v_item.user_id, v_item.name, p_monthly_amount, v_item.currency,
     'monthly', 'Tasarruf', 'savings_goal')
  returning id into v_expense_id;

  insert into public.savings_goals
    (user_id, wishlist_item_id, target_amount, currency, monthly_amount,
     start_date, expense_item_id)
  values
    (v_item.user_id, v_item.id, v_item.estimated_amount, v_item.currency,
     p_monthly_amount, p_start_date, v_expense_id)
  returning id into v_goal_id;

  update public.savings_contributions
  set savings_goal_id = v_goal_id
  where wishlist_item_id = v_item.id;

  update public.wishlist_items
  set status = 'converted'
  where id = v_item.id;

  return v_goal_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Order of importance. Not a column on the product: in the family's list one
-- member moves a product between two that belong to somebody else, and may not
-- edit any of them. So a list has an order, and the products stay as they are.
-- ---------------------------------------------------------------------------
create table public.wish_orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete cascade,
  family_id uuid unique references public.families (id) on delete cascade,
  item_ids uuid[] not null default '{}' check (cardinality(item_ids) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint wish_orders_one_list check (num_nonnulls(user_id, family_id) = 1)
);

comment on table public.wish_orders is
  'Most important first: one row per person for their own list, one per group for the shared one. Ids that no longer exist are ignored by the reader.';

create trigger set_wish_orders_updated_at
  before update on public.wish_orders
  for each row execute function public.set_updated_at();

alter table public.wish_orders enable row level security;

create policy "wish_orders_select" on public.wish_orders
  for select to authenticated using (
    user_id = (select auth.uid()) or public.is_family_member(family_id)
  );
create policy "wish_orders_insert" on public.wish_orders
  for insert to authenticated with check (
    user_id = (select auth.uid()) or public.is_family_member(family_id)
  );
create policy "wish_orders_update" on public.wish_orders
  for update to authenticated using (
    user_id = (select auth.uid()) or public.is_family_member(family_id)
  )
  with check (
    user_id = (select auth.uid()) or public.is_family_member(family_id)
  );
