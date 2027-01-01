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

const OPTIONS = [
  {
    value: 'from-now',
    label: 'Zam geldi, bu aydan itibaren',
    hint: 'Geçmiş aylar eski tutarla kalır.',
  },
  {
    value: 'always',
    label: 'Baştan beri yanlıştı',
    hint: 'Bu tutarı kullanan geçmiş aylar da düzelir.',
  },
] as const

export function ChangeScopeField({
  value,
  onChange,
}: {
  value: ChangeScope
  onChange: (value: ChangeScope) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-ink-700 dark:text-ink-300 mb-1.5 text-sm font-medium">
        Tutar neden değişti?
      </legend>
      {OPTIONS.map((option) => (
        <label
          key={option.value}
          className={`flex cursor-pointer items-start gap-3 rounded-2xl p-3.5 transition-colors ${
            value === option.value
              ? 'bg-brand-100 dark:bg-brand-500/15'
              : 'bg-ink-50 dark:bg-ink-800'
          }`}
        >
          <input
            type="radio"
            name="change-scope"
            className="accent-brand-600 mt-1"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>
            <span className="block text-sm font-semibold">{option.label}</span>
            <span className="text-ink-500 block text-xs">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
