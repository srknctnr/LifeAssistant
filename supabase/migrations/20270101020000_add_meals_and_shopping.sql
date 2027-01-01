-- Haftalık yemek planı ve market listesi.
--
-- Two tables and one direction: a meal puts its ingredients on the list, the
-- list never writes a meal. A shopping row remembers which meal wanted it
-- (meal_id), so changing Tuesday's dinner takes back exactly what Tuesday had
-- asked for and nothing the user typed by hand.
--
-- Sharing follows trips: family_id null = mine, set = the group's, and every
-- member co-edits. No new sharing axis and no new definer function.

create table public.meals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  family_id uuid references public.families (id) on delete cascade,
  planned_on date not null,
  title text not null check (btrim(title) <> ''),
  -- a snapshot, not a link to a recipe: last week's dinner is next week's
  -- recipe book, and editing one dinner must not rewrite the others
  ingredients text[] not null default '{}',
  minutes smallint check (minutes between 1 and 1440),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.meals is 'One dinner per day and per owner (a person or a group)';

create unique index meals_personal_day_unique
  on public.meals (user_id, planned_on) where family_id is null;
create unique index meals_group_day_unique
  on public.meals (family_id, planned_on) where family_id is not null;

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  family_id uuid references public.families (id) on delete cascade,
  meal_id uuid references public.meals (id) on delete cascade,
  name text not null check (btrim(name) <> ''),
  name_key text generated always as (lower(btrim(name))) stored,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (meal_id, name_key)
);

comment on column public.shopping_items.meal_id is
  'The meal that asked for it; null = typed by hand. Two meals wanting onions are two rows, shown as one line.';
comment on column public.shopping_items.done_at is
  'bought, or already at home: either way it is off the list';

create index shopping_items_user_idx on public.shopping_items (user_id, created_at);
create index shopping_items_family_idx on public.shopping_items (family_id, created_at)
  where family_id is not null;

create trigger set_meals_updated_at
  before update on public.meals
  for each row execute function public.set_updated_at();
create trigger set_shopping_items_updated_at
  before update on public.shopping_items
  for each row execute function public.set_updated_at();

-- The writer and the group are fixed at birth. Without this a PATCH could move
-- a group row into a private list: USING sees the old group and WITH CHECK the
-- new one, and both pass for a member (the hole closed on trip_items).
create or replace function public.pin_group_row()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
begin
  new.user_id := old.user_id;
  new.family_id := old.family_id;
  return new;
end;
$fn$;

create trigger pin_meals before update on public.meals
  for each row execute function public.pin_group_row();
create trigger pin_shopping_items before update on public.shopping_items
  for each row execute function public.pin_group_row();

alter table public.meals enable row level security;
alter table public.shopping_items enable row level security;

create policy "meals_select" on public.meals
  for select to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
create policy "meals_insert" on public.meals
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (family_id is null or public.is_family_member(family_id))
  );
create policy "meals_update" on public.meals
  for update to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
create policy "meals_delete" on public.meals
  for delete to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );

create policy "shopping_items_select" on public.shopping_items
  for select to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
-- the subquery runs under the caller's own RLS on meals, so a row can only
-- hang off a meal the caller can see, and only on that meal's own list
create policy "shopping_items_insert" on public.shopping_items
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (family_id is null or public.is_family_member(family_id))
    and (meal_id is null or exists (
      select 1 from public.meals m
      where m.id = meal_id
        and m.family_id is not distinct from shopping_items.family_id
    ))
  );
create policy "shopping_items_update" on public.shopping_items
  for update to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
create policy "shopping_items_delete" on public.shopping_items
  for delete to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );

-- Meal and ingredients in one transaction: a dinner whose shopping never
-- arrived is worse than no dinner planned. Security invoker, so RLS decides.
create or replace function public.plan_meal(
  p_planned_on date,
  p_title text,
  p_ingredients text[] default '{}',
  p_minutes int default null,
  p_family_id uuid default null
) returns uuid
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  v_user uuid := (select auth.uid());
  v_old uuid;
  v_bought text[] := '{}';
  v_id uuid;
begin
  select id into v_old from public.meals
  where planned_on = p_planned_on
    and family_id is not distinct from p_family_id
    and (p_family_id is not null or user_id = v_user);

  if v_old is not null then
    -- what was already bought for the old dinner stays bought
    select coalesce(array_agg(name_key), '{}') into v_bought
    from public.shopping_items where meal_id = v_old and done_at is not null;
    delete from public.meals where id = v_old;
  end if;

  insert into public.meals (user_id, family_id, planned_on, title, ingredients, minutes)
  values (v_user, p_family_id, p_planned_on, btrim(p_title), p_ingredients, p_minutes)
  returning id into v_id;

  insert into public.shopping_items (user_id, family_id, meal_id, name, done_at)
  select v_user, p_family_id, v_id, btrim(i),
         case when lower(btrim(i)) = any (v_bought) then now() end
  from unnest(p_ingredients) as i
  where btrim(i) <> ''
  on conflict (meal_id, name_key) do nothing;

  return v_id;
end;
$fn$;

revoke execute on function public.plan_meal(date, text, text[], int, uuid) from public, anon;
grant execute on function public.plan_meal(date, text, text[], int, uuid) to authenticated, service_role;

-- Spelled out because newer projects no longer grant these by default. RLS
-- above still decides which rows.
grant select, insert, update, delete on public.meals to authenticated, service_role;
grant select, insert, update, delete on public.shopping_items to authenticated, service_role;

notify pgrst, 'reload schema';
