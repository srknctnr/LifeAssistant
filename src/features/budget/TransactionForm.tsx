import { useState, type FormEvent } from 'react'

import { Button } from '@/components/Button'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import type { Transaction } from '@/features/budget/api'
import { CategoryPicker } from '@/features/budget/CategoryPicker'
import {
  useCreateTransaction,
  useUpdateTransaction,
} from '@/features/budget/hooks'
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

  const isPending = createTransaction.isPending || updateTransaction.isPending

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setError(null)

    const parsedAmount = parseAmountInput(amount)
    if (!parsedAmount) {
      setError('Geçerli bir tutar gir (örn. 350 veya 349,90).')
      return
    }
    if (!session) return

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
