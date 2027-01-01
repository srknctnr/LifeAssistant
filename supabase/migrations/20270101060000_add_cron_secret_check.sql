-- The daily price check proves itself with a secret the database made and
-- keeps (vault). The edge function asks here whether what it was sent is
-- right, so nobody has to copy the same text into two places.

create or replace function public.is_cron_secret(p_secret text)
returns boolean
language plpgsql
security definer
set search_path = ''
stable
as $fn$
begin
  -- digests, so how long the comparison takes says nothing about the secret
  return exists (
    select 1 from vault.decrypted_secrets
    where name = 'cron_secret'
      and sha256(convert_to(decrypted_secret, 'UTF8'))
        = sha256(convert_to(p_secret, 'UTF8'))
  );
end;
$fn$;

revoke execute on function public.is_cron_secret(text) from public, anon, authenticated;
grant execute on function public.is_cron_secret(text) to service_role;

notify pgrst, 'reload schema';
