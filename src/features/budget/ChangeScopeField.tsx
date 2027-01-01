import type { ChangeScope } from '@/features/budget/change-scope'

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
      <legend className="mb-1.5 text-sm font-medium text-ink-700 dark:text-ink-300">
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
            className="mt-1 accent-brand-600"
            checked={value === option.value}
            onChange={() => onChange(option.value)}
          />
          <span>
            <span className="block text-sm font-semibold">{option.label}</span>
            <span className="block text-xs text-ink-500">{option.hint}</span>
          </span>
        </label>
      ))}
    </fieldset>
  )
}
