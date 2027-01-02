import { Trash2 } from 'lucide-react'

import { askDelete } from '@/components/confirm'
import { newMonthly, paidNow, useReplan } from '@/features/purchases/useReplan'
import { useSaved } from '@/features/purchases/useSaved'
import type { GoalWithWish, SavingsContribution } from '@/features/wishlist/api'
import { useDeleteContribution } from '@/features/wishlist/hooks'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

/** Every amount put aside for a product, newest first. */
export function SavingsHistory({
  wishId,
  currency,
  goal,
}: {
  wishId: string
  currency: string
  goal?: GoalWithWish | null
}) {
  const { contributions, savedFor } = useSaved()
  const remove = useDeleteContribution()
  const replan = useReplan()
  const rows = (contributions.data ?? []).filter(
    (c) => c.wishlist_item_id === wishId,
  )
  if (!rows.length) return null

  const live = goal?.status === 'active' || goal?.status === 'paused'

  function ask(row: SavingsContribution) {
    // taking money out raises the plan again, the way putting it in lowered it
    const next =
      goal && live
        ? newMonthly({
            goal,
            saved: savedFor(wishId) - row.amount,
            paidThisMonth: paidNow(
              rows.filter((r) => r.id !== row.id),
              goal,
            ),
          })
        : null
    const raised =
      goal && next !== null && next > goal.monthly_amount ? next : null
    // back below the price: the line that ended has to come back
    const reopened =
      goal &&
      live &&
      raised === null &&
      savedFor(wishId) >= goal.target_amount &&
      savedFor(wishId) - row.amount < goal.target_amount
        ? goal.monthly_amount
        : null
    let gone = false
    void askDelete({
      title: `${formatMoney(row.amount, currency)} birikim silinsin mi?`,
      detail: raised
        ? `Biriken tutardan düşer. Aynı aya yetişmek için ayda ${formatMoney(goal!.monthly_amount, currency)} yerine ${formatMoney(raised, currency)} gerekir.`
        : 'Biriken tutardan düşer.',
      run: async () => {
        // on a second try the row is gone already and only the plan is left
        if (!gone) await remove.mutateAsync(row.id)
        gone = true
        if (goal) await replan(goal, raised ?? reopened)
      },
    })
  }

  return (
    <ul className="divide-y divide-ink-100 dark:divide-ink-800">
      {rows.map((row) => (
        <li key={row.id} className="flex min-h-13 items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="font-medium tabular-nums">
              {formatMoney(row.amount, currency)}
            </p>
            <p className="truncate text-[13px] text-ink-500">
              {formatDate(row.contributed_on)}
              {row.note && ` · ${row.note}`}
            </p>
          </div>
          <button
            aria-label={`${formatMoney(row.amount, currency)} birikimi sil`}
            onClick={() => ask(row)}
            className="-mr-2 flex h-11 w-11 items-center justify-center text-ink-400"
          >
            <Trash2 size={16} />
          </button>
        </li>
      ))}
    </ul>
  )
}
