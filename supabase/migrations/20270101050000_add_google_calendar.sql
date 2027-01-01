-- Google Takvim bağlantısı.
--
-- The refresh token is a standing key to someone's calendar. It sits in a
-- table with RLS on and NO policy, and the API roles lose their grants as
-- well: only the google-calendar edge function (service role) can read it. The
-- app asks that function whether a connection exists; it never sees the key.

create table public.google_accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  refresh_token text not null,
  created_at timestamptz not null default now()
);

comment on table public.google_accounts is
  'Service role only. Never add a policy here; the browser must not read the token.';

-- No column on events: the copy's id in Google is derived from the event's own
-- uuid, so sending the same event twice updates it instead of duplicating it.

alter table public.google_accounts enable row level security;
revoke all on public.google_accounts from anon, authenticated;
grant select, insert, update, delete on public.google_accounts to service_role;

notify pgrst, 'reload schema';
