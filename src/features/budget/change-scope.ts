import { todayISO, toISODate } from '@/lib/dates'

export type ChangeScope = 'from-now' | 'always'

/**
 * Only a change to a running line that already has a past needs the question.
 * A new line, a dated one-off and a rename all have one possible answer.
 */
export function needsScope(
  row: { created_at: string; amount: number } | undefined,
  next: { amount: number | null; changed?: boolean },
): boolean {
  if (!row || next.amount === null) return false
  if (next.amount === row.amount && !next.changed) return false
  return (
    toISODate(new Date(row.created_at)).slice(0, 7) < todayISO().slice(0, 7)
  )
}
