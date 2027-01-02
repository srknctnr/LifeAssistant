import { installmentIn, installmentsOf } from '@/features/budget/installments'
import { fromMinor, toMinor } from '@/features/expenses/split-math'
import { toISODate } from '@/lib/dates'
import type { Enums } from '@/lib/database.types'

export type ExpensePeriod = Enums<'expense_period'>

export const PERIOD_LABELS: Record<ExpensePeriod, string> = {
  once: 'Tek seferlik',
  weekly: 'Haftalık',
  monthly: 'Aylık',
  yearly: 'Yıllık',
}

export const PERIOD_SUFFIX: Record<ExpensePeriod, string> = {
  once: '',
  weekly: '/hafta',
  monthly: '/ay',
  yearly: '/yıl',
}

const WEEKS_PER_MONTH = 52 / 12

function monthKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
}

// Monthly cost of a recurring expense; one-time expenses don't recur
export function monthlyEquivalent(
  amount: number,
  period: ExpensePeriod,
): number {
  switch (period) {
    case 'once':
      return 0
    case 'weekly':
      return amount * WEEKS_PER_MONTH
    case 'monthly':
      return amount
    case 'yearly':
      return amount / 12
  }
}

interface Historic {
  // optional so callers with synthetic rows still type-check; when present it
  // bounds how far back the item existed
  created_at?: string
  /** what the row said in earlier months — see 20270101010000 */
  past_values?: unknown
  /** the month it stopped counting; earlier months keep it */
  ended_on?: string | null
}

interface ExpenseLike extends Historic {
  amount: number
  period: ExpensePeriod
  expense_date: string | null
  is_active: boolean
  /** set when the line is one price paid over several months */
  installments?: unknown
}

// A recurring row did not exist before the month it was created in, nor from
// the month it ended in. Two readers of the same data once disagreed about
// the first half of that — the totals counted every recurring row in every
// month while the flow series gated on created_at — and nothing showed until
// a month could be chosen. One definition, used by every reader.
export function existedIn(item: Historic, month: string): boolean {
  if (item.created_at && monthKey(new Date(item.created_at)) > month) {
    return false
  }
  return !item.ended_on || item.ended_on.slice(0, 7) > month
}

/**
 * The row as it stood in the given month.
 *
 * Each history entry says "through `until`, the row was this", so the one
 * that answers for a month is the entry with the smallest `until` that is not
 * before it. None means the live row was already true then.
 */
export function asOf<T extends Historic>(item: T, month: string): T {
  if (!Array.isArray(item.past_values)) return item
  let found: { until: string } | null = null
  for (const entry of item.past_values as { until?: unknown }[]) {
    if (typeof entry?.until !== 'string' || entry.until < month) continue
    if (!found || entry.until < found.until) found = entry as { until: string }
  }
  return found ? { ...item, ...found } : item
}

/** is the line part of this month's plan, whatever it costs there */
export function isExpenseIn(row: ExpenseLike, month: string): boolean {
  const item = asOf(row, month)
  if (item.period !== 'once') return existedIn(item, month)
  if (installmentsOf(item)) return installmentIn(item, month) !== null
  return item.expense_date?.startsWith(month) ?? false
}

/** the figure to print beside it: this month's instalment, never the price */
export function expenseAmountIn(row: ExpenseLike, month: string): number {
  const item = asOf(row, month)
  return item.period === 'once' && installmentsOf(item)
    ? (installmentIn(item, month)?.amount ?? 0)
    : item.amount
}

// What this item contributes to the given month: recurring items are
// normalized to monthly, one-time items count only in their own month,
// inactive items (e.g. paused savings goals) count as zero
function monthlyValue(row: ExpenseLike, month: string): number {
  const item = asOf(row, month)
  if (!item.is_active) return 0
  if (item.period === 'once') {
    return isExpenseIn(row, month) ? expenseAmountIn(row, month) : 0
  }
  if (!existedIn(item, month)) return 0
  return monthlyEquivalent(item.amount, item.period)
}

export function monthlyExpenseTotal(
  items: ExpenseLike[],
  today: Date = new Date(),
): number {
  const month = monthKey(today)
  return items.reduce((sum, item) => sum + monthlyValue(item, month), 0)
}

// This month's expense distribution, largest first; uncategorized items are
// grouped under "Diğer"
export function expenseTotalsByCategory(
  items: (ExpenseLike & { category: string | null })[],
  today: Date = new Date(),
): { category: string; total: number }[] {
  const month = monthKey(today)
  const totals = new Map<string, number>()

  for (const item of items) {
    const value = monthlyValue(item, month)
    if (value <= 0) continue
    const category = item.category?.trim() || 'Diğer'
    totals.set(category, (totals.get(category) ?? 0) + value)
  }

  return [...totals.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total)
}

interface IncomeLike extends Historic {
  amount: number
  income_date: string | null
  salary_day?: number | null
}

// Same rule as expenses: recurring incomes count from the month they were
// created onward, one-time incomes only in their own month
function monthlyIncomeValue(row: IncomeLike, month: string): number {
  const item = asOf(row, month)
  if (item.income_date) {
    return item.income_date.startsWith(month) ? item.amount : 0
  }
  return existedIn(item, month) ? item.amount : 0
}

/**
 * Recurring income this month that has not landed yet.
 *
 * The month's budget rightly counts a salary paid on the 15th from the 1st —
 * the daily share already stops it being spent early — but the page should
 * not let anyone think the money is in the account. This names the amount and
 * the day; it never changes the budget.
 */
export function incomeStillToCome(
  items: IncomeLike[],
  today: Date = new Date(),
): { amount: number; day: number } | null {
  const month = monthKey(today)
  const lastDay = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0,
  ).getDate()
  let amount = 0
  let day = 32
  for (const row of items) {
    const item = asOf(row, month)
    if (item.income_date || !item.salary_day || !existedIn(item, month)) {
      continue
    }
    // a salary "on the 31st" lands on the last day of a shorter month
    const lands = Math.min(item.salary_day, lastDay)
    if (lands <= today.getDate()) continue
    amount += item.amount
    day = Math.min(day, lands)
  }
  return amount > 0 ? { amount, day } : null
}

export function monthlyIncomeTotal(
  items: IncomeLike[],
  today: Date = new Date(),
): number {
  const month = monthKey(today)
  return items.reduce((sum, item) => sum + monthlyIncomeValue(item, month), 0)
}

export interface PaceReport {
  spendable: number // ay bütçesi: gelir − planlı giderler
  spent: number // bu ayki gerçek harcamalar (transactions)
  remaining: number
  dailyAllowance: number // kalan güne bölünmüş güvenli günlük harcama
  projectedTotal: number // bu hızla ay sonu tahmini toplam harcama
  onTrack: boolean
  daysLeft: number
  spentToday: number
  todayBudget: number // bugünün payı — gün boyunca sabit
  todayLeft: number // bugünün payından kalan; eksiye düşebilir
  tomorrowRate: number | null // yarından itibaren günlük; ayın son günü null
}

interface PaceInput {
  monthlyIncome: number
  plannedExpense: number
  transactions: { amount: number; spent_on: string }[]
  today?: Date
}

// PocketGuard-style pace: how much is safe to spend per remaining day, and
// whether the current burn rate fits the month's budget
export function paceReport({
  monthlyIncome,
  plannedExpense,
  transactions,
  today = new Date(),
}: PaceInput): PaceReport {
  const month = monthKey(today)
  const spent = transactions
    .filter((t) => t.spent_on.startsWith(month))
    .reduce((sum, t) => sum + t.amount, 0)

  const daysInMonth = new Date(
    today.getFullYear(),
    today.getMonth() + 1,
    0,
  ).getDate()
  const dayOfMonth = today.getDate()
  const daysLeft = daysInMonth - dayOfMonth + 1

  const spendable = monthlyIncome - plannedExpense
  const remaining = spendable - spent
  const dailyAllowance = Math.max(0, remaining / daysLeft)
  const projectedTotal = (spent / dayOfMonth) * daysInMonth
  const onTrack = projectedTotal <= spendable

  // Today's share of what is left, and what is left OF today.
  //
  // The whole point is that logging 200₺ takes 200₺ off the headline. That
  // only holds if today's budget is blind to today's own spending, so the
  // numerator is spendable minus what was spent on OTHER days. Deriving it
  // from `remaining` instead looks like the same thing — algebraically
  // `spendable - spentBefore === remaining + spentToday` — but `remaining`
  // already contains today, so the headline would move by 200/daysLeft again,
  // which is the invisible feedback this exists to fix. It would also pass a
  // test that logs nothing today, because with spentToday = 0 the two agree.
  //
  // Only the pool is clamped, never todayLeft: a day you have blown reads
  // negative, because it is.
  const todayIso = toISODate(today)
  const spendableMinor = toMinor(spendable)
  const spentMinor = toMinor(spent)
  const spentTodayMinor = transactions.reduce(
    (sum, t) => (t.spent_on === todayIso ? sum + toMinor(t.amount) : sum),
    0,
  )
  const spentBeforeMinor = spentMinor - spentTodayMinor
  const poolMinor = Math.max(0, spendableMinor - spentBeforeMinor)
  const todayBudgetMinor = Math.floor(poolMinor / daysLeft)

  // Tomorrow's own budget, worked out exactly the way tomorrow will work it
  // out — which means leaving out what is already booked FOR tomorrow, since
  // tomorrow's budget will be blind to its own day too. Subtracting the whole
  // month instead makes tonight's promise smaller than the number the user
  // actually wakes up to, and a spend can legitimately be dated ahead.
  const tomorrow = new Date(
    today.getFullYear(),
    today.getMonth(),
    today.getDate() + 1,
  )
  const tomorrowIso = toISODate(tomorrow)
  const spentTomorrowMinor = transactions.reduce(
    (sum, t) => (t.spent_on === tomorrowIso ? sum + toMinor(t.amount) : sum),
    0,
  )
  const tomorrowPoolMinor = Math.max(
    0,
    spendableMinor - (spentMinor - spentTomorrowMinor),
  )

  return {
    spendable,
    spent,
    remaining,
    dailyAllowance,
    projectedTotal,
    onTrack,
    daysLeft,
    spentToday: fromMinor(spentTodayMinor),
    todayBudget: fromMinor(todayBudgetMinor),
    todayLeft: fromMinor(todayBudgetMinor - spentTodayMinor),
    // Tomorrow's rate IS tomorrow's todayBudget — same numerator, same
    // denominator, floored the same way — so tonight's forecast and tomorrow's
    // headline can never disagree. On the last day there is no tomorrow to
    // promise: null forces the card to say so rather than print a 0 ₺ target.
    tomorrowRate:
      daysLeft > 1
        ? fromMinor(Math.floor(tomorrowPoolMinor / (daysLeft - 1)))
        : null,
  }
}

export interface MonthFlow {
  key: string // yyyy-mm
  date: Date // first day of the month
  income: number
  expense: number // planned
  spent: number // actually logged
}

interface FlowSeriesInput {
  incomes: (IncomeLike & { created_at: string })[]
  expenses: (ExpenseLike & { created_at: string })[]
  transactions?: TransactionLike[]
  monthsBack?: number
  monthsForward?: number
  today?: Date
}

// Month by month: what was planned to come in, what was planned to go out, and
// what was actually spent. The same monthlyValue/monthlyIncomeValue the totals
// use, so a month reads identically here and in the header above it.
export function monthlyFlowSeries({
  incomes,
  expenses,
  transactions = [],
  monthsBack = 11,
  monthsForward = 7,
  today = new Date(),
}: FlowSeriesInput): MonthFlow[] {
  const series: MonthFlow[] = []

  for (let offset = -monthsBack; offset <= monthsForward; offset++) {
    const date = new Date(today.getFullYear(), today.getMonth() + offset, 1)
    const key = monthKey(date)

    series.push({
      key,
      date,
      income: incomes.reduce(
        (sum, item) => sum + monthlyIncomeValue(item, key),
        0,
      ),
      expense: expenses.reduce((sum, item) => sum + monthlyValue(item, key), 0),
      spent: fromMinor(
        transactions.reduce(
          (sum, t) =>
            t.spent_on.startsWith(key) ? sum + toMinor(t.amount) : sum,
          0,
        ),
      ),
    })
  }

  return series
}

interface TransactionLike {
  amount: number
  category: string | null
  spent_on: string
}

/**
 * What was ACTUALLY spent in a month, by category, largest first.
 *
 * The form asks for a category on every single spend and until now nothing
 * ever read it back: "Kategori dökümü" was expenseTotalsByCategory over the
 * PLANNED budget, so it answered "what did I commit to" while looking like an
 * answer to "where does my money go". This is the other half.
 *
 * Summed in kuruş: a month is a long list of small amounts, and adding lira
 * floats one by one drifts.
 */
export function transactionTotalsByCategory(
  transactions: TransactionLike[],
  today: Date = new Date(),
): { category: string; total: number }[] {
  const month = monthKey(today)
  const totals = new Map<string, number>()

  for (const t of transactions) {
    if (!t.spent_on.startsWith(month)) continue
    const category = t.category?.trim() || 'Diğer'
    totals.set(category, (totals.get(category) ?? 0) + toMinor(t.amount))
  }

  return [...totals.entries()]
    .map(([category, minor]) => ({ category, total: fromMinor(minor) }))
    .sort((a, b) => b.total - a.total)
}

// This month's actual spend. Kuruş-summed for the same reason.
export function monthSpendTotal(
  transactions: TransactionLike[],
  today: Date = new Date(),
): number {
  const month = monthKey(today)
  return fromMinor(
    transactions.reduce(
      (sum, t) =>
        t.spent_on.startsWith(month) ? sum + toMinor(t.amount) : sum,
      0,
    ),
  )
}
