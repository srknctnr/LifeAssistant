-- Past months stop moving.
--
-- incomes and expense_items stored one amount and one is_active, so "August's
-- plan" was whatever the row says TODAY: raising the rent in September made a
-- month that had been kept look overspent, and deleting a line erased it from
-- every month it had ever been true in.
--
-- The history lives in the row itself rather than in a second table. RLS,
-- family sharing and every `select *` reader then carry it for free, the
-- change and its record are one atomic write, and there is no join for a
-- reader to forget.
--
--   past_values = [{ "until": "2026-12", "amount": 15000, ... }, ...]
--   "through December 2026 inclusive, this row said 15000"
--
-- A reader asking about month M takes the entry with the smallest until >= M,
-- or the live row when there is none.
--
-- A TRIGGER writes it, not the client: pausing a goal, re-planning it and the
-- forms are four different writers, and one that forgot would rewrite the past
-- silently.

alter table public.incomes
  add column past_values jsonb not null default '[]'::jsonb
    check (jsonb_typeof(past_values) = 'array'),
  add column ended_on date,
  add column corrected_at timestamptz;

alter table public.expense_items
  add column past_values jsonb not null default '[]'::jsonb
    check (jsonb_typeof(past_values) = 'array'),
  add column ended_on date,
  add column corrected_at timestamptz;

comment on column public.expense_items.past_values is
  'What this row said in earlier months: [{until: YYYY-MM, amount, period, is_active, expense_date}]. Written by record_amount_history.';
comment on column public.expense_items.ended_on is
  'First month-day the line no longer counts; earlier months keep it. null = still running.';
comment on column public.expense_items.corrected_at is
  'Changing this in the same update means "it was wrong all along": no history entry is written and one from this month is withdrawn, so the months that used the wrong amount are corrected too. Older raises stay.';
comment on column public.incomes.past_values is
  'What this row said in earlier months: [{until: YYYY-MM, amount, income_date}]. Written by record_amount_history.';

create or replace function public.record_amount_history()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $fn$
declare
  -- the household's month, not the server's: at 01:00 on the 1st in Istanbul
  -- UTC still says yesterday, and the change would land on the wrong side
  v_now timestamp := timezone('Europe/Istanbul', now());
  v_previous text := to_char(v_now - interval '1 month', 'YYYY-MM');
  v_created text := to_char(timezone('Europe/Istanbul', old.created_at), 'YYYY-MM');
  v_old jsonb := to_jsonb(old);
  v_new jsonb := to_jsonb(new);
  v_keys text[] := array['amount', 'period', 'is_active', 'expense_date', 'income_date'];
  v_entry jsonb := '{}'::jsonb;
  v_changed boolean := false;
  v_key text;
begin
  -- interval arithmetic clamps (31 March - 1 month = 28 February), so the
  -- month above is always the previous one

  -- only this function writes history
  new.past_values := old.past_values;

  -- "It was wrong all along" also withdraws a raise recorded this month:
  -- someone who fixed a typo as a raise and then says so would otherwise be
  -- left with the typo in every past month, and no way to reach it.
  if new.corrected_at is distinct from old.corrected_at then
    new.past_values := coalesce(
      (select jsonb_agg(e) from jsonb_array_elements(old.past_values) e
       where e ->> 'until' < v_previous),
      '[]'::jsonb);
    return new;
  end if;

  foreach v_key in array v_keys loop
    if v_old ? v_key then
      v_entry := v_entry || jsonb_build_object(v_key, v_old -> v_key);
      if (v_old -> v_key) is distinct from (v_new -> v_key) then
        v_changed := true;
      end if;
    end if;
  end loop;

  -- A dated one-off belongs to its own month; editing it is always a fix.
  if coalesce(v_old ->> 'expense_date', v_old ->> 'income_date') is not null
     and coalesce(v_new ->> 'expense_date', v_new ->> 'income_date') is not null then
    return new;
  end if;

  -- The row did not exist last month, or this month already has its "before":
  -- the FIRST change of a month is the one that knows what last month said.
  if not v_changed
     or v_created > v_previous
     or exists (
       select 1 from jsonb_array_elements(old.past_values) e
       where e ->> 'until' >= v_previous
     ) then
    return new;
  end if;

  new.past_values := old.past_values
    || jsonb_build_array(v_entry || jsonb_build_object('until', v_previous));
  return new;
end;
$fn$;

create trigger record_incomes_history
  before update on public.incomes
  for each row execute function public.record_amount_history();
create trigger record_expense_items_history
  before update on public.expense_items
  for each row execute function public.record_amount_history();

-- The group summary reads the current month, so history does not concern it,
-- but an ended line does.
create or replace function public.family_budget_summary(p_owner uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_month text := to_char(timezone('Europe/Istanbul', now()), 'YYYY-MM');
  v_income numeric;
  v_planned numeric;
  v_spent numeric;
begin
  if not exists (
    select 1
    from public.module_shares s
    join public.family_members me
      on me.family_id = s.family_id and me.user_id = auth.uid()
    where s.user_id = p_owner and s.module = 'budget'
  ) then
    raise exception 'Bu bütçe seninle paylaşılmamış';
  end if;

  select coalesce(sum(
    case
      when income_date is null then amount
      when to_char(income_date, 'YYYY-MM') = v_month then amount
      else 0
    end
  ), 0)
  into v_income
  from public.incomes
  where user_id = p_owner
    and (ended_on is null or to_char(ended_on, 'YYYY-MM') > v_month);

  select coalesce(sum(
    case
      when not is_active then 0
      when period = 'once' then
        case
          when expense_date is not null
            and to_char(expense_date, 'YYYY-MM') = v_month then amount
          else 0
        end
      when period = 'weekly' then amount * 52 / 12
      when period = 'monthly' then amount
      when period = 'yearly' then amount / 12
    end
  ), 0)
  into v_planned
  from public.expense_items
  where user_id = p_owner
    and (ended_on is null or to_char(ended_on, 'YYYY-MM') > v_month);

  select coalesce(sum(amount), 0)
  into v_spent
  from public.transactions
  where user_id = p_owner and to_char(spent_on, 'YYYY-MM') = v_month;

  return jsonb_build_object(
    'income', v_income,
    'planned', v_planned,
    'spent', v_spent
  );
end;
$$;

notify pgrst, 'reload schema';
