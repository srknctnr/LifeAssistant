-- Linkten fiyat takibi.
--
-- The link lives on the wish; every price seen is a row. The check-prices edge
-- function writes automatic rows with the service role, the user writes manual
-- ones, and the chart does not care which.

alter table public.wishlist_items
  add column product_url text check (product_url ~* '^https?://'),
  add column price_checked_at timestamptz,
  add column price_check_error text;

comment on column public.wishlist_items.price_check_error is
  'Why the last automatic check found no price (blocked, no_price, unreachable); null = it worked. The UI then asks for the price by hand.';

create table public.price_points (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  wishlist_item_id uuid not null references public.wishlist_items (id) on delete cascade,
  price numeric(12, 2) not null check (price > 0),
  currency text not null default 'TRY' check (currency ~ '^[A-Z]{3}$'),
  source text not null default 'manual' check (source in ('manual', 'auto')),
  seen_at timestamptz not null default now()
);

create index price_points_item_idx on public.price_points (wishlist_item_id, seen_at);

alter table public.price_points enable row level security;

create policy "price_points_select_own" on public.price_points
  for select to authenticated using (user_id = (select auth.uid()));
create policy "price_points_insert_own" on public.price_points
  for insert to authenticated with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.wishlist_items w
      where w.id = wishlist_item_id and w.user_id = (select auth.uid())
    )
  );
create policy "price_points_delete_own" on public.price_points
  for delete to authenticated using (user_id = (select auth.uid()));

-- Spelled out because newer projects no longer grant these by default. RLS
-- above still decides which rows.
grant select, insert, update, delete on public.price_points to authenticated, service_role;

notify pgrst, 'reload schema';
