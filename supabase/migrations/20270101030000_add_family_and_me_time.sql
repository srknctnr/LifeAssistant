-- Aile vakti, me time ve yapılacak etkinlikler.
--
-- "Kimin zamanı?" is a property of the event, not a new kind of event: a film
-- night can be the family's or yours. event_kind stays as it is.

alter table public.events
  add column time_kind text check (time_kind in ('family', 'me')),
  -- a planned guitar hour knows which hobby it is, so the week can say
  -- "planned twice, done once" without matching titles
  add column category_id uuid references public.life_categories (id) on delete set null;

comment on column public.events.time_kind is
  'whose time this is: family | me | null (just an appointment)';

-- Ideas with no date yet. The weekly ritual picks from here.
create table public.activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  family_id uuid references public.families (id) on delete cascade,
  title text not null check (btrim(title) <> ''),
  time_kind text not null default 'family' check (time_kind in ('family', 'me')),
  done_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.activities is 'Things to do some day; planning one creates an event';

create index activities_user_idx on public.activities (user_id);
create index activities_family_idx on public.activities (family_id) where family_id is not null;

create trigger set_activities_updated_at
  before update on public.activities
  for each row execute function public.set_updated_at();
create trigger pin_activities before update on public.activities
  for each row execute function public.pin_group_row();

alter table public.activities enable row level security;

create policy "activities_select" on public.activities
  for select to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
create policy "activities_insert" on public.activities
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and (family_id is null or public.is_family_member(family_id))
  );
create policy "activities_update" on public.activities
  for update to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );
create policy "activities_delete" on public.activities
  for delete to authenticated using (
    case when family_id is null then user_id = (select auth.uid())
         else public.is_family_member(family_id) end
  );

-- Spelled out because newer projects no longer grant these by default. RLS
-- above still decides which rows.
grant select, insert, update, delete on public.activities to authenticated, service_role;

notify pgrst, 'reload schema';
