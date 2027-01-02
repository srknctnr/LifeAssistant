import { Trash2 } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import type { GoalWithWish, SavingsContribution } from '@/features/wishlist/api'
import { GoalPlanForm } from '@/features/wishlist/GoalPlanForm'
import {
  useCompleteGoal,
  useDeleteContribution,
  useDeleteGoal,
  useSetGoalPaused,
} from '@/features/wishlist/hooks'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

export function GoalManageActions({
  goal,
  saved,
  history,
  onDone,
}: {
  goal: GoalWithWish
  saved: number
  history: SavingsContribution[]
  onDone: () => void
}) {
  const setPaused = useSetGoalPaused()
  const complete = useCompleteGoal()
  const remove = useDeleteGoal()
  const deleteContribution = useDeleteContribution()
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

      {history.length > 0 && (
        <div>
          <p className="mb-2 text-sm font-semibold tracking-tight">
            Katkı geçmişi
          </p>
          <ul className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
            <AnimatePresence initial={false}>
              {history.map((contribution) => (
                <motion.li
                  key={contribution.id}
                  layout
                  exit={{ opacity: 0, x: -16 }}
                  className="flex items-center justify-between gap-2 rounded-xl bg-ink-50 px-3.5 py-2.5 dark:bg-ink-800"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium tabular-nums">
                      {formatMoney(contribution.amount, goal.currency)}
                    </p>
                    <p className="truncate text-xs text-ink-400">
                      {formatDate(contribution.contributed_on)}
                      {contribution.note ? ` · ${contribution.note}` : ''}
                    </p>
                  </div>
                  <button
                    aria-label="Katkıyı sil"
                    disabled={deleteContribution.isPending}
                    onClick={() =>
                      void askDelete({
                        title: `${formatMoney(contribution.amount, goal.currency)} katkı silinsin mi?`,
                        detail: 'Biriken tutardan düşer.',
                        run: () =>
                          deleteContribution.mutateAsync(contribution.id),
                      })
                    }
                    className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-red-50 hover:text-red-500 disabled:opacity-60 dark:text-ink-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
                  >
                    <Trash2 size={14} />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>
      )}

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
            title: `${goal.wishlist_items?.name ?? 'Hedef'} hedefi silinsin mi?`,
            detail: `Birikim kaydın (${formatMoney(saved, goal.currency)}) silinir ve geri gelmez. Ürün listende kalır.`,
            run: () => remove.mutateAsync(goal),
          })
          if (gone) onDone()
        }}
        className="w-full rounded-xl py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        Hedefi sil — istek listesine geri döner
      </button>
      <p className="text-center text-xs text-ink-400">
        Katkı geçmişi ve bütçedeki kalemi silinir; istek yeniden
        dönüştürülebilir.
      </p>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  )
}
