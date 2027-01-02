import { useState } from 'react'

import { Button } from '@/components/Button'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import { newMonthly, paidNow, useReplan } from '@/features/purchases/useReplan'
import { useSaveForFamily } from '@/features/purchases/hooks'
import { useSaved } from '@/features/purchases/useSaved'
import type { GoalWithWish, SavingsContribution } from '@/features/wishlist/api'
import { useAddContribution } from '@/features/wishlist/hooks'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney, parseAmountInput } from '@/lib/money'

const round = (n: number) => Math.round(n * 100) / 100

/**
 * Money put aside for one product, with or without a plan.
 *
 * With a plan nobody is asked which kind of money it is. It pays this month's
 * share first; anything above that is extra, and lowers what the months ahead
 * have to bring. For somebody else's product the same holds for their plan.
 */
export function SavingForm({
  item,
  goal,
  theirs,
  onDone,
}: {
  item: { id: string; price: number; currency: string }
  /** the plan it counts towards, when there is a running one */
  goal?: GoalWithWish | null
  /** set when the product is somebody else's, with what it has so far */
  theirs?: { who: string; rows: SavingsContribution[] }
  onDone: () => void
}) {
  const { session } = useAuth()
  const { contributions, savedFor } = useSaved()
  const add = useAddContribution()
  const give = useSaveForFamily()
  const replan = useReplan()

  // as it was when the sheet opened: once the money is written these would
  // count it a second time
  const [saved] = useState(() =>
    theirs
      ? round(theirs.rows.reduce((sum, c) => sum + c.amount, 0))
      : savedFor(item.id),
  )
  const [paid] = useState(() =>
    goal ? paidNow(theirs?.rows ?? contributions.data ?? [], goal) : 0,
  )
  const left = round(item.price - saved)
  const share = goal
    ? Math.max(0, Math.min(left, round(goal.monthly_amount - paid)))
    : 0
  const [amount, setAmount] = useState(share && !theirs ? String(share) : '')
  const [note, setNote] = useState('')
  const [written, setWritten] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const value = parseAmountInput(amount)
  const after = round(left - (value ?? 0))
  const extra = value !== null && goal && value > share
  const next = !goal
    ? null
    : after <= 0
      ? 0
      : extra
        ? newMonthly({
            goal,
            saved: round(saved + value),
            paidThisMonth: round(paid + value),
          })
        : null
  // being behind is not a reason for a payment to raise the plan
  const monthly =
    next !== null && next < (goal?.monthly_amount ?? 0) ? next : null
  const money = (n: number) => formatMoney(n, item.currency)

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!session) return
        if (!value) {
          setError('Geçerli bir tutar gir.')
          return
        }
        setSaving(true)
        setError(null)
        try {
          if (theirs) {
            await give.mutateAsync({
              wishId: item.id,
              amount: value,
              contributedOn: todayISO(),
              note: note.trim() || null,
              monthly: goal ? monthly : null,
            })
            onDone()
            return
          }
          // a second try after a half-way failure must not save it twice
          if (!written) {
            await add.mutateAsync({
              user_id: session.user.id,
              wishlist_item_id: item.id,
              amount: value,
              contributed_on: todayISO(),
              note: note.trim() || null,
            })
            setWritten(true)
          }
          if (goal) await replan(goal, monthly)
          onDone()
        } catch (failure) {
          setError(saveErrorMessage(failure))
        } finally {
          setSaving(false)
        }
      }}
    >
      <p className="text-sm text-ink-500 tabular-nums">
        {saved > 0 && `${money(saved)} birikti, `}
        {money(Math.max(0, left))} kaldı
      </p>
      <TextField
        label="Tutar"
        required
        autoFocus
        inputMode="decimal"
        placeholder="0,00"
        disabled={written}
        value={amount}
        onChange={(e) => setAmount(e.target.value)}
      />
      <TextField
        label="Not (isteğe bağlı)"
        placeholder="Prim, doğum günü parası…"
        disabled={written}
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {value !== null && (
        <p
          aria-live="polite"
          className="rounded-2xl bg-brand-100 p-4 text-sm font-medium text-pretty text-brand-900 dark:bg-brand-500/15 dark:text-brand-100"
        >
          {after <= 0
            ? 'Bununla parası tamam, alabilirsin.'
            : !goal
              ? `Geriye ${money(after)} kalır.`
              : monthly !== null
                ? `Geriye ${money(after)} kalır. Ayda ${money(goal.monthly_amount)} yerine ${money(monthly)} yeter.`
                : value < share
                  ? `Bu ayın payından ${money(round(share - value))} kalır.`
                  : `Bu ayın payı tamam. Geriye ${money(after)} kalır.`}
        </p>
      )}
      {theirs ? (
        <p className="text-sm text-pretty text-ink-500">
          Ürün {theirs.who} adına kayıtlı, eklediğini görür. Senin bütçende
          gider olarak görünmez.
        </p>
      ) : !goal ? (
        <p className="text-sm text-pretty text-ink-500">
          Bütçende gider olarak görünmez, bugün harcayabileceğinden düşmez.
        </p>
      ) : null}
      {error && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {written && 'Para eklendi ama plan güncellenemedi. '}
          {error}
        </p>
      )}
      <Button type="submit" className="w-full" isLoading={saving}>
        {written ? 'Planı güncelle' : 'Ekle'}
      </Button>
    </form>
  )
}
