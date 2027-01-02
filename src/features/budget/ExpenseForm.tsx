import { useRef, useState, type FormEvent } from 'react'

import { Button } from '@/components/Button'
import { Segmented } from '@/components/Segmented'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import type { ExpenseItem } from '@/features/budget/api'
import { CategoryPicker } from '@/features/budget/CategoryPicker'
import {
  useCreateExpenseItem,
  useDeleteExpenseItem,
  useUpdateExpenseItem,
} from '@/features/budget/hooks'
import { InstallmentFields } from '@/features/budget/InstallmentFields'
import { installmentsOf } from '@/features/budget/installments'
import { useInstallmentPlan } from '@/features/budget/useInstallmentPlan'
import { PERIOD_LABELS, type ExpensePeriod } from '@/features/budget/money'
import { needsScope, type ChangeScope } from '@/features/budget/change-scope'
import { ChangeScopeField } from '@/features/budget/ChangeScopeField'
import { EndLineActions } from '@/features/budget/EndLineActions'
import { RowAudienceFields } from '@/features/budget/RowAudienceFields'
import {
  useRowAudience,
  type BudgetOwner,
} from '@/features/budget/useRowAudience'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { parseAmountInput } from '@/lib/money'

type RecurringPeriod = Exclude<ExpensePeriod, 'once'>
type Kind = 'repeat' | 'plan' | 'once'

const recurringOptions = (['weekly', 'monthly', 'yearly'] as const).map(
  (value) => ({ value, label: PERIOD_LABELS[value] }),
)

interface ExpenseFormProps {
  item?: ExpenseItem
  /** set by the group's budget: whose line a new one can be */
  owners?: BudgetOwner[]
  /** a purchase being paid in instalments: its name and price are known */
  purchase?: { name: string; total: number }
  /** what the purchase still needs once its line is written */
  afterSave?: () => Promise<unknown>
  onDone: () => void
}

export function ExpenseForm({
  item,
  owners,
  purchase,
  afterSave,
  onDone,
}: ExpenseFormProps) {
  const { session } = useAuth()
  const createExpenseItem = useCreateExpenseItem()
  const updateExpenseItem = useUpdateExpenseItem()
  const removeRow = useDeleteExpenseItem()
  const [name, setName] = useState(item?.name ?? purchase?.name ?? '')
  const [amount, setAmount] = useState(
    item && !installmentsOf(item) ? String(item.amount).replace('.', ',') : '',
  )
  const [kind, setKind] = useState<Kind>(
    purchase || (item && installmentsOf(item))
      ? 'plan'
      : item?.period === 'once'
        ? 'once'
        : 'repeat',
  )
  const plan = useInstallmentPlan(item, { total: purchase?.total })
  // The line is written before afterSave. If that second step fails, sending
  // the form again must finish it and not write the purchase twice.
  const written = useRef<string | null>(null)
  const [period, setPeriod] = useState<RecurringPeriod>(
    item && item.period !== 'once' ? item.period : 'monthly',
  )
  const [expenseDate, setExpenseDate] = useState(
    item?.expense_date ?? todayISO(),
  )
  const [category, setCategory] = useState(item?.category ?? '')
  const audience = useRowAudience(item, owners)
  const [scope, setScope] = useState<ChangeScope>('from-now')
  const [error, setError] = useState<string | null>(null)

  const isPending = createExpenseItem.isPending || updateExpenseItem.isPending

  const asksScope =
    kind === 'repeat' &&
    item?.period !== 'once' &&
    needsScope(item, {
      amount: parseAmountInput(amount),
      changed: period !== item?.period,
    })

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    const parsedAmount = parseAmountInput(amount)
    if (kind === 'plan') {
      if (plan.problem) {
        setError(plan.problem)
        return
      }
    } else if (!parsedAmount) {
      setError('Geçerli bir tutar gir (örn. 4500 veya 4500,50).')
      return
    }
    if (kind === 'once' && !expenseDate) {
      setError('Harcamanın tarihini seç.')
      return
    }
    if (!session) return

    const values = {
      name: name.trim(),
      ...(kind === 'plan'
        ? plan.values()
        : {
            amount: parsedAmount!,
            period: (kind === 'once' ? 'once' : period) as ExpensePeriod,
            expense_date: kind === 'once' ? expenseDate : null,
            installments: null,
          }),
      category: category.trim() || null,
      ...audience.visibility(),
    }

    try {
      if (item) {
        await updateExpenseItem.mutateAsync({
          id: item.id,
          patch: {
            ...values,
            ...(asksScope && scope === 'always'
              ? { corrected_at: new Date().toISOString() }
              : {}),
          },
        })
      } else if (written.current) {
        await updateExpenseItem.mutateAsync({
          id: written.current,
          patch: values,
        })
      } else {
        const row = await createExpenseItem.mutateAsync({
          user_id: audience.ownerId ?? session.user.id,
          ...values,
        })
        written.current = row.id
      }
      await afterSave?.()
      onDone()
    } catch (saveError) {
      setError(saveErrorMessage(saveError))
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {!purchase && (
        <Segmented<Kind>
          options={[
            { value: 'repeat', label: 'Düzenli' },
            { value: 'plan', label: 'Taksit, borç' },
            { value: 'once', label: 'Tek sefer' },
          ]}
          value={kind}
          onChange={(next) => {
            if (next === 'plan' && !item && !plan.total) plan.setTotal(amount)
            setKind(next)
          }}
        />
      )}
      <TextField
        label="Ad"
        required
        placeholder={
          kind === 'plan'
            ? 'Telefon, kredi, borç'
            : kind === 'once'
              ? 'Ayakkabı'
              : 'Kira'
        }
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      {kind === 'plan' ? (
        <InstallmentFields plan={plan} />
      ) : (
        <TextField
          label="Tutar (₺)"
          required
          inputMode="decimal"
          placeholder="0,00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      )}
      {kind === 'once' && (
        <TextField
          label="Tarih"
          type="date"
          required
          value={expenseDate}
          onChange={(e) => setExpenseDate(e.target.value)}
        />
      )}
      {kind === 'repeat' && (
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-ink-700 dark:text-ink-300">
            Periyot
          </span>
          <Segmented<RecurringPeriod>
            options={recurringOptions}
            value={period}
            onChange={setPeriod}
          />
        </div>
      )}
      <CategoryPicker value={category} onChange={setCategory} />
      {asksScope && <ChangeScopeField value={scope} onChange={setScope} />}
      <RowAudienceFields audience={audience} ownerLabel="Kimin bütçesinden?" />

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <Button type="submit" isLoading={isPending} className="w-full">
        Kaydet
      </Button>

      {item && (
        <EndLineActions
          table="expense_items"
          row={item}
          recurring={item.period !== 'once'}
          detail={
            installmentsOf(item)
              ? 'Bütün taksitleriyle birlikte, geçmiş aylardan da silinir.'
              : undefined
          }
          onDelete={() => removeRow.mutateAsync(item.id)}
          onDone={onDone}
        />
      )}
    </form>
  )
}
