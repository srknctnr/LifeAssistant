-- One purchase or debt, paid over several months.
--
-- The user types what it costs and how many months it takes; the app works
-- out what each month owes. Until now that division was theirs to do, and a
-- plan whose months differ could not be written down at all.
--
-- It stays ONE row: the amounts sit in an array on the line, first month
-- first. Twelve rows would need their own grouping, would be edited twelve
-- writes at a time, and could be left half deleted. `amount` is the total and
-- `expense_date` the first payment, so the line is a dated one-off that
-- happens to be spread: record_amount_history already treats editing one of
-- those as a correction, which is right here too, because each month carries
-- its own amount and nothing else moves the past.

create function public.installments_total(p jsonb)
returns numeric
language sql
immutable
set search_path = ''
as $$
  -- null (which a check would let through) for anything that is not a list of
  -- amounts, so the constraint below compares it with coalesce
  select case
    when jsonb_typeof(p) <> 'array' then null
    when exists (
      select 1 from jsonb_array_elements(p) e where jsonb_typeof(e) <> 'number'
    ) then null
    when exists (
      select 1 from jsonb_array_elements_text(p) e where e::numeric < 0
    ) then null
    else (select sum(e::numeric) from jsonb_array_elements_text(p) e)
  end;
$$;

revoke execute on function public.installments_total(jsonb) from public, anon;
grant execute on function public.installments_total(jsonb)
  to authenticated, service_role;

alter table public.expense_items
  add column installments jsonb,
  add constraint expense_items_installments_check check (
    installments is null
    or (
      period = 'once'
      and expense_date is not null
      and coalesce(public.installments_total(installments) = amount, false)
      and jsonb_array_length(installments) between 2 and 120
    )
  );

comment on column public.expense_items.installments is
  'What each month owes, first payment month first: [1000, 1000, 1500]. Adds up to amount. null = not paid in instalments.';

-- Same function as 20270101010000 with one more key. Turning a plan into a
-- monthly line (or back) is the one edit that does write history, and the
-- months before it have to keep the plan they had.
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
  v_keys text[] := array['amount', 'period', 'is_active', 'expense_date', 'income_date', 'installments'];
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

-- The group summary counts this month's instalment, not the whole price.
create or replace function public.family_budget_summary(p_owner uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_today date := timezone('Europe/Istanbul', now())::date;
  v_month text := to_char(v_today, 'YYYY-MM');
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
      when installments is not null then
        case
          -- a negative index would count from the end of the array
          when v_month < to_char(expense_date, 'YYYY-MM') then 0
          else coalesce((installments ->> (
            (extract(year from v_today) - extract(year from expense_date)) * 12
            + extract(month from v_today) - extract(month from expense_date)
          )::int)::numeric, 0)
        end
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
