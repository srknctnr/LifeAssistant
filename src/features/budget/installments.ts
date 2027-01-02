import { fromMinor, splitEvenly, toMinor } from '@/features/expenses/split-math'

export const MAX_MONTHS = 120

interface Spread {
  /** the first payment */
  expense_date: string | null
  /** what each month owes, first month first — see 20270102020000 */
  installments?: unknown
}

const monthNumber = (key: string) =>
  Number(key.slice(0, 4)) * 12 + Number(key.slice(5, 7)) - 1

/** the plan's amounts, or null for a line that is not paid in instalments */
export function installmentsOf(item: Spread): number[] | null {
  return Array.isArray(item.installments) && item.expense_date
    ? (item.installments as number[])
    : null
}

/** the day payment `index` falls on; the 31st is the 30th in a short month */
export function paymentDate(first: string, index: number): string {
  const at = monthNumber(first) + index
  const year = Math.floor(at / 12)
  const month = (at % 12) + 1
  const last = new Date(year, month, 0).getDate()
  const day = Math.min(Number(first.slice(8, 10)), last)
  return [year, month, day]
    .map((part) => String(part).padStart(2, '0'))
    .join('-')
}

export interface InstallmentStatus {
  /** 1 for the first payment */
  number: number
  count: number
  amount: number
  date: string
  /** still owed once this month is paid */
  left: number
  last: string
}

/** where a plan stands in the given month, or null outside its months */
export function installmentIn(
  item: Spread,
  month: string,
): InstallmentStatus | null {
  const amounts = installmentsOf(item)
  if (!amounts) return null
  const first = item.expense_date!
  const index = monthNumber(month) - monthNumber(first)
  if (index < 0 || index >= amounts.length) return null
  return {
    number: index + 1,
    count: amounts.length,
    amount: amounts[index],
    date: paymentDate(first, index),
    left: fromMinor(
      amounts.slice(index + 1).reduce((sum, a) => sum + toMinor(a), 0),
    ),
    last: paymentDate(first, amounts.length - 1),
  }
}

/**
 * The months a plan is made of, from the ones that were typed.
 *
 * A month left blank takes an equal share of whatever the typed ones leave,
 * so naming one different month is enough and the plan still adds up. `gap`
 * is what it is short by (negative: over); it can only be anything but zero
 * when no month is left to absorb it, or the typed ones already pass the
 * total. Worked out in kuruş: 1000 in three is not 333,33 three times.
 */
export function fillPlan(
  total: number,
  count: number,
  typed: (number | null)[],
): { amounts: number[]; gap: number } {
  const own = Array.from({ length: count }, (_, i) => typed[i] ?? null)
  const blanks = own.filter((a) => a === null).length
  const rest =
    toMinor(total) - own.reduce<number>((sum, a) => sum + toMinor(a ?? 0), 0)
  const shares = splitEvenly(Math.max(0, rest), blanks)
  const amounts = own.map((a) => a ?? fromMinor(shares.shift()!))
  const sum = amounts.reduce((s, a) => s + toMinor(a), 0)
  return { amounts, gap: fromMinor(toMinor(total) - sum) }
}

/** is this the plan an equal split would have made */
export function isEvenPlan(total: number, amounts: number[]): boolean {
  const even = fillPlan(total, amounts.length, []).amounts
  return amounts.every((a, i) => toMinor(a) === toMinor(even[i]))
}
