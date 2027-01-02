import { useState, type FormEvent } from 'react'

import { Button } from '@/components/Button'
import { Segmented } from '@/components/Segmented'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import type { Transaction } from '@/features/budget/api'
import { CategoryPicker } from '@/features/budget/CategoryPicker'
import {
  useCreateExpenseItem,
  useCreateTransaction,
  useUpdateTransaction,
} from '@/features/budget/hooks'
import { InstallmentFields } from '@/features/budget/InstallmentFields'
import { useInstallmentPlan } from '@/features/budget/useInstallmentPlan'
import { RowAudienceFields } from '@/features/budget/RowAudienceFields'
import {
  useRowAudience,
  type BudgetOwner,
} from '@/features/budget/useRowAudience'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { parseAmountInput } from '@/lib/money'

interface TransactionFormProps {
  transaction?: Transaction
  // Which day a NEW spend lands on. The budget page passes the month you are
  // looking at, so adding from a past month does not save the row into today
  // and leave it invisible on the screen you added it from. The layout's FAB
  // deliberately does not pass it: it always means "right now".
  defaultSpentOn?: string
  /** set by the group's budget: whose line a new one can be */
  owners?: BudgetOwner[]
  onDone: () => void
}

export function TransactionForm({
  transaction,
  defaultSpentOn,
  owners,
  onDone,
}: TransactionFormProps) {
  const { session } = useAuth()
  const createTransaction = useCreateTransaction()
  const updateTransaction = useUpdateTransaction()
  const createExpense = useCreateExpenseItem()
  const [spread, setSpread] = useState(false)
  const plan = useInstallmentPlan()
  const [amount, setAmount] = useState(
    transaction ? String(transaction.amount) : '',
  )
  const [category, setCategory] = useState(transaction?.category ?? '')
  const [note, setNote] = useState(transaction?.note ?? '')
  const [spentOn, setSpentOn] = useState(
    transaction?.spent_on ?? defaultSpentOn ?? todayISO(),
  )
  const audience = useRowAudience(transaction, owners)
  const [error, setError] = useState<string | null>(null)

  const isPending =
    createTransaction.isPending ||
    updateTransaction.isPending ||
    createExpense.isPending

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    if (!session) return
    // Paid over months is not a spend of today: it becomes a line of the
    // budget that owes each month its own part.
    if (spread) {
      if (plan.problem) {
        setError(plan.problem)
        return
      }
      try {
        await createExpense.mutateAsync({
          user_id: audience.ownerId ?? session.user.id,
          name: note.trim(),
          category: category.trim() || null,
          ...plan.values(),
          ...audience.visibility(),
        })
        onDone()
      } catch (saveError) {
        setError(saveErrorMessage(saveError))
      }
      return
    }

    const parsedAmount = parseAmountInput(amount)
    if (!parsedAmount) {
      setError('Geçerli bir tutar gir (örn. 350 veya 349,90).')
      return
    }

    const values = {
      amount: parsedAmount,
      category: category.trim() || null,
      note: note.trim() || null,
      spent_on: spentOn,
      ...audience.visibility(),
    }

    try {
      if (transaction) {
        await updateTransaction.mutateAsync({
          id: transaction.id,
          patch: values,
        })
      } else {
        await createTransaction.mutateAsync({
          user_id: audience.ownerId ?? session.user.id,
          ...values,
        })
      }
      onDone()
    } catch (saveError) {
      setError(saveErrorMessage(saveError))
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {!transaction && (
        <Segmented<'now' | 'spread'>
          options={[
            { value: 'now', label: 'Tek seferde' },
            { value: 'spread', label: 'Taksitle' },
          ]}
          value={spread ? 'spread' : 'now'}
          onChange={(next) => {
            // the amount already typed is the same money, either way
            if (next === 'spread' && !plan.total) plan.setTotal(amount)
            if (next === 'now' && !amount) setAmount(plan.total)
            setSpread(next === 'spread')
          }}
        />
      )}
      {spread ? (
        <>
          <TextField
            label="Ne aldın?"
            required
            placeholder="Telefon"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <InstallmentFields plan={plan} />
          <CategoryPicker value={category} onChange={setCategory} />
          <p className="text-sm text-pretty text-ink-500">
            Para’da, giderlerin arasında her ay kendi taksitiyle görünür.
          </p>
        </>
      ) : (
        <>
          <TextField
            label="Tutar (₺)"
            required
            autoFocus
            inputMode="decimal"
            placeholder="0,00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <CategoryPicker value={category} onChange={setCategory} />
          <TextField
            label="Not (isteğe bağlı)"
            placeholder="Öğle yemeği"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <TextField
            label="Tarih"
            type="date"
            required
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
          />
        </>
      )}
      <RowAudienceFields audience={audience} ownerLabel="Kim harcadı?" />

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <Button type="submit" isLoading={isPending} className="w-full">
        Kaydet
      </Button>
    </form>
  )
}
