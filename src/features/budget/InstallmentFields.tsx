import { Segmented } from '@/components/Segmented'
import { TextField } from '@/components/TextField'
import { paymentDate } from '@/features/budget/installments'
import type {
  InstallmentPlan,
  PlanMode,
} from '@/features/budget/useInstallmentPlan'
import { formatMoney } from '@/lib/money'

const USUAL_COUNTS = [3, 6, 9, 12]
const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
})
const nameOf = (iso: string) => monthName.format(new Date(`${iso}T12:00:00`))

/** total, number of months, and what each month owes */
export function InstallmentFields({
  plan: form,
  autoFocus,
}: {
  plan: InstallmentPlan
  autoFocus?: boolean
}) {
  const { plan } = form
  const last =
    plan && form.first && paymentDate(form.first, plan.amounts.length - 1)
  return (
    <>
      <TextField
        label="Toplam tutar (₺)"
        required
        autoFocus={autoFocus}
        inputMode="decimal"
        placeholder="24.000"
        value={form.total}
        onChange={(e) => form.setTotal(e.target.value)}
      />
      <div>
        <TextField
          label="Kaç ay ödenecek?"
          required
          inputMode="numeric"
          placeholder="6"
          value={form.count}
          onChange={(e) => form.setCount(e.target.value)}
        />
        <div className="mt-2 flex gap-2">
          {USUAL_COUNTS.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={form.count === String(n)}
              onClick={() => form.setCount(String(n))}
              className={`min-h-11 flex-1 rounded-full text-sm font-semibold tabular-nums transition-colors ${
                form.count === String(n)
                  ? 'bg-brand-600 text-white'
                  : 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200'
              }`}
            >
              {n} ay
            </button>
          ))}
        </div>
      </div>
      <div>
        <TextField
          label="İlk ödeme"
          type="date"
          required
          value={form.first}
          onChange={(e) => form.setFirst(e.target.value)}
        />
        <p className="mt-1.5 text-sm text-pretty text-ink-500">
          Ödemesi başlamış bir borçsa kalan tutarı ve kalan ay sayısını yazman
          yeter.
        </p>
      </div>
      <Segmented<PlanMode>
        options={[
          { value: 'even', label: 'Her ay aynı' },
          { value: 'varied', label: 'Aydan aya farklı' },
        ]}
        value={form.mode}
        onChange={form.setMode}
      />

      {plan && form.mode === 'even' && last && (
        <div className="rounded-2xl bg-ink-50 p-4 dark:bg-ink-800">
          <p className="font-display text-xl font-semibold tabular-nums">
            Ayda {formatMoney(plan.amounts[plan.amounts.length - 1])}
          </p>
          <p className="mt-0.5 text-sm text-ink-500">
            Son ödeme {nameOf(last)}.
          </p>
          {form.rewritesPast && (
            <p className="mt-2 text-sm text-pretty text-amber-800 dark:text-amber-300">
              Geçmiş ayların taksiti de değişir. Yalnız gelecek ayları
              değiştirmek istiyorsan “Aydan aya farklı”yı seç.
            </p>
          )}
        </div>
      )}

      {plan && form.mode === 'varied' && form.first && (
        <div>
          <p className="text-sm text-pretty text-ink-500">
            Bildiğin ayları yaz. Boş bıraktıkların kalanı eşit paylaşır.
          </p>
          <ul className="mt-2 divide-y divide-ink-100 dark:divide-ink-800">
            {plan.amounts.map((amount, i) => {
              const name = nameOf(paymentDate(form.first, i))
              return (
                <li
                  key={i}
                  className="flex items-center justify-between gap-3 py-1.5"
                >
                  <span className="min-w-0 truncate text-sm">
                    <span className="text-ink-400 tabular-nums">{i + 1}.</span>{' '}
                    {name}
                  </span>
                  <input
                    aria-label={`${name} taksiti`}
                    inputMode="decimal"
                    value={form.typed[i] ?? ''}
                    placeholder={String(amount).replace('.', ',')}
                    onChange={(e) => form.setMonth(i, e.target.value)}
                    className="min-h-11 w-32 rounded-xl border border-ink-200 bg-white px-3 text-right text-base tabular-nums placeholder:text-ink-400 focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none dark:border-ink-700 dark:bg-ink-800 dark:placeholder:text-ink-500 dark:focus:ring-brand-500/20"
                  />
                </li>
              )
            })}
          </ul>
          {plan.gap !== 0 && (
            <div className="mt-2 rounded-2xl bg-amber-50 p-4 dark:bg-amber-500/10">
              <p
                role="status"
                className="text-sm text-pretty text-amber-900 dark:text-amber-200"
              >
                Aylar toplam tutardan {formatMoney(Math.abs(plan.gap))}{' '}
                {plan.gap > 0 ? 'eksik' : 'fazla'}.
                {plan.gap > 0 && ' Bir ayı boşaltırsan farkı o üstlenir.'}
              </p>
              <button
                type="button"
                onClick={() =>
                  form.setTotal(String(form.sum).replace('.', ','))
                }
                className="mt-1 min-h-11 text-sm font-semibold text-amber-900 dark:text-amber-200"
              >
                Toplamı {formatMoney(form.sum)} yap
              </button>
            </div>
          )}
        </div>
      )}
    </>
  )
}
