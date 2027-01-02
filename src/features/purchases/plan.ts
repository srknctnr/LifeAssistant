import { fromMinor, toMinor } from '@/features/expenses/split-math'
import { toISODate } from '@/lib/dates'

export function monthKeyOf(date: Date): string {
  return toISODate(date).slice(0, 7)
}

export function shiftMonth(key: string, by: number): string {
  const d = new Date(
    Number(key.slice(0, 4)),
    Number(key.slice(5, 7)) - 1 + by,
    1,
  )
  return monthKeyOf(d)
}

/** months you can still pay into before the month you want it */
export function monthsTo(key: string, today: Date): number {
  return (
    (Number(key.slice(0, 4)) - today.getFullYear()) * 12 +
    (Number(key.slice(5, 7)) - 1 - today.getMonth())
  )
}

// The last day, not the first: monthsUntil() drops a month when the target's
// day is earlier than today's, and the reminder falls due at month end. With
// the last day all three agree on how many payments are left.
export function targetDateOf(key: string): string {
  return toISODate(
    new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)), 0),
  )
}

/** what to set aside each month to own it in `key`; whole liras, rounded up */
export function monthlyFor(
  price: number,
  saved: number,
  key: string,
  today: Date,
): number {
  const left = toMinor(price) - toMinor(saved)
  if (left <= 0) return 0
  return Math.ceil(fromMinor(left) / Math.max(1, monthsTo(key, today)))
}

/**
 * What was put into a plan this month.
 *
 * Money saved before the plan was made is not a payment of it: the plan was
 * worked out from what was still missing then, and counts this month as one
 * it can still be paid in.
 */
export function paidInMonth(
  contributions: {
    savings_goal_id: string | null
    amount: number
    contributed_on: string
    created_at: string
  }[],
  goal: { id: string; created_at: string },
  today: Date,
): number {
  const month = monthKeyOf(today)
  const since = Date.parse(goal.created_at)
  return fromMinor(
    contributions.reduce(
      (sum, c) =>
        c.savings_goal_id === goal.id &&
        c.contributed_on.startsWith(month) &&
        Date.parse(c.created_at) >= since
          ? sum + toMinor(c.amount)
          : sum,
      0,
    ),
  )
}

/**
 * The monthly amount a running plan needs to be done in `key`.
 *
 * monthlyFor() spreads what is missing over the months left, this one
 * included. Half-way through a month that is wrong twice: a share already
 * paid would be asked for again, and would lower every month after it. So a
 * paid month is off the list, and a part payment is put back.
 */
export function monthlyAfter(input: {
  price: number
  saved: number
  paidThisMonth: number
  monthly: number
  key: string
  today: Date
}): number {
  const { price, saved, paidThisMonth, monthly, key, today } = input
  if (toMinor(saved) >= toMinor(price)) return 0
  const paid = toMinor(paidThisMonth) >= toMinor(monthly)
  return paid && monthsTo(key, today) > 1
    ? monthlyFor(price, saved, shiftMonth(key, -1), today)
    : monthlyFor(
        price,
        fromMinor(toMinor(saved) - toMinor(paidThisMonth)),
        key,
        today,
      )
}

/** the month a fixed monthly amount gets you there */
export function monthFor(
  price: number,
  saved: number,
  monthly: number,
  today: Date,
): string | null {
  const left = price - saved
  const now = monthKeyOf(today)
  if (left <= 0) return now
  if (monthly <= 0) return null
  return shiftMonth(now, Math.ceil(left / monthly))
}

export interface PurchaseBalance {
  income: number
  regular: number
  aside: number
  /** what is left for daily life once both are out; can be negative */
  free: number
  /** usual spending, null when there is no finished month to learn from */
  usual: number | null
  verdict: 'no-income' | 'over' | 'tight' | 'ok'
}

/**
 * Does the plan fit the month?
 *
 * "Free" alone cannot say: ₺20.000 is plenty for one house and impossible for
 * another. So it is held against what this person actually spends.
 */
export function purchaseBalance(input: {
  income: number
  regular: number
  aside: number
  pastSpends: number[]
}): PurchaseBalance {
  const { income, regular, aside } = input
  const free = income - regular - aside
  const real = input.pastSpends.filter((s) => s > 0)
  const usual = real.length
    ? Math.round(real.reduce((a, b) => a + b, 0) / real.length)
    : null
  const verdict =
    income <= 0
      ? 'no-income'
      : free < 0
        ? 'over'
        : usual !== null && free < usual
          ? 'tight'
          : 'ok'
  return { income, regular, aside, free, usual, verdict }
}

export interface PricePointLike {
  price: number
  seen_at: string
}

export interface PriceTrend {
  current: number
  previous: number | null
  lowest: number
  /** current minus previous; negative = cheaper */
  change: number
  isLowest: boolean
}

export function priceTrend(points: PricePointLike[]): PriceTrend | null {
  if (!points.length) return null
  const sorted = [...points].sort((a, b) => a.seen_at.localeCompare(b.seen_at))
  const current = sorted[sorted.length - 1].price
  // "previous" is the last DIFFERENT price: a daily check writes the same
  // number for weeks and the last change is what anyone wants to hear about
  const previous =
    [...sorted].reverse().find((p) => p.price !== current)?.price ?? null
  const lowest = Math.min(...sorted.map((p) => p.price))
  return {
    current,
    previous,
    lowest,
    change: previous === null ? 0 : current - previous,
    isLowest: previous !== null && current === lowest,
  }
}
