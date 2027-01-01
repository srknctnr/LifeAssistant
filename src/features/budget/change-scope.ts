import { shiftMonth } from '@/features/purchases/plan'
import { todayISO, toISODate } from '@/lib/dates'

export type ChangeScope = 'from-now' | 'always'

/**
 * Only a change to a running line that already has a past needs the question.
 * A new line, a dated one-off and a rename all have one possible answer.
 */
export function needsScope(
  row:
    { created_at: string; amount: number; past_values?: unknown } | undefined,
  next: { amount: number | null; changed?: boolean },
): boolean {
  if (!row || next.amount === null) return false
  // Changed earlier this month: still asked, so that "a raise" can be taken
  // back as "it was wrong all along" without touching the amount again.
  const lastMonth = shiftMonth(todayISO().slice(0, 7), -1)
  const changedThisMonth =
    Array.isArray(row.past_values) &&
    row.past_values.some((e: { until?: string }) => e.until === lastMonth)
  if (next.amount === row.amount && !next.changed && !changedThisMonth) {
    return false
  }
  return (
    toISODate(new Date(row.created_at)).slice(0, 7) < todayISO().slice(0, 7)
  )
}
