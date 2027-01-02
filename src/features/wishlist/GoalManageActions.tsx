import { useState } from 'react'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import { SavingsHistory } from '@/features/purchases/SavingsHistory'
import type { GoalWithWish } from '@/features/wishlist/api'
import { GoalPlanForm } from '@/features/wishlist/GoalPlanForm'
import {
  useCompleteGoal,
  useDeleteGoal,
  useSetGoalPaused,
} from '@/features/wishlist/hooks'
import { formatMoney } from '@/lib/money'

export function GoalManageActions({
  goal,
  saved,
  onDone,
}: {
  goal: GoalWithWish
  saved: number
  onDone: () => void
}) {
  const setPaused = useSetGoalPaused()
  const complete = useCompleteGoal()
  const remove = useDeleteGoal()
  const [error, setError] = useState<string | null>(null)

  const isPaused = goal.status === 'paused'
  const canComplete = saved >= goal.target_amount
  const busy = setPaused.isPending || complete.isPending || remove.isPending

  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
      onDone()
    } catch {
      setError('İşlem tamamlanamadı. Tekrar dener misin?')
    }
  }

  return (
    <div className="space-y-3">
      <div className="rounded-2xl bg-ink-50 p-4 dark:bg-ink-800">
        <p className="font-medium">{goal.wishlist_items?.name ?? 'Hedef'}</p>
        <p className="mt-0.5 text-sm text-ink-500 dark:text-ink-400">
          {formatMoney(saved, goal.currency)} /{' '}
          {formatMoney(goal.target_amount, goal.currency)} birikti
        </p>
      </div>

      <SavingsHistory
        wishId={goal.wishlist_item_id}
        currency={goal.currency}
        goal={goal}
      />

      {goal.status !== 'completed' && (
        <div className="rounded-2xl border border-ink-100 p-4 dark:border-ink-800">
          <p className="mb-3 text-sm font-semibold tracking-tight">
            Planı güncelle
          </p>
          <GoalPlanForm goal={goal} saved={saved} onDone={onDone} />
        </div>
      )}

      {canComplete && !isPaused && goal.status !== 'completed' && (
        <Button
          className="w-full"
          isLoading={complete.isPending}
          disabled={busy}
          onClick={() => run(() => complete.mutateAsync(goal))}
        >
          Tamamlandı olarak işaretle 🎉
        </Button>
      )}

      {goal.status !== 'completed' && (
        <>
          <Button
            variant="ghost"
            className="w-full bg-ink-100 dark:bg-ink-800"
            isLoading={setPaused.isPending}
            disabled={busy}
            onClick={() =>
              run(() => setPaused.mutateAsync({ goal, paused: !isPaused }))
            }
          >
            {isPaused ? 'Hedefe devam et' : 'Hedefi duraklat'}
          </Button>
          <p className="text-center text-xs text-ink-400">
            Duraklatınca bütçendeki aylık tasarruf kalemi de duraklar.
          </p>
        </>
      )}

      <button
        disabled={busy}
        onClick={async () => {
          const gone = await askDelete({
            title: `${goal.wishlist_items?.name ?? 'Ürün'} plandan çıkarılsın mı?`,
            detail: `Bütçendeki aylık kalemi biter. Ürün${saved > 0 ? ` ve biriken ${formatMoney(saved, goal.currency)}` : ''} listende kalır.`,
            action: 'Plandan çıkar',
            run: () => remove.mutateAsync(goal),
          })
          if (gone) onDone()
        }}
        className="w-full rounded-xl py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        Plandan çıkar
      </button>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  )
}
