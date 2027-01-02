import { Link2, Minus, Plane, Plus } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { AnimatedNumber } from '@/components/AnimatedNumber'
import { Button } from '@/components/Button'
import { LoadFailure } from '@/components/LoadFailure'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass, pillAccent, pillPrimary } from '@/components/styles'
import {
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  monthSpendTotal,
} from '@/features/budget/money'
import { SplitBar } from '@/features/budget/SplitBar'
import {
  useScopedMoney,
  useTheirContributions,
  useTheirGoals,
  useTheirWishes,
} from '@/features/family/scope'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { AddByLink } from '@/features/purchases/AddByLink'
import {
  monthKeyOf,
  monthlyFor,
  monthsTo,
  purchaseBalance,
  shiftMonth,
  targetDateOf,
} from '@/features/purchases/plan'
import { useSaved } from '@/features/purchases/useSaved'
import type { GoalWithWish, WishlistItem } from '@/features/wishlist/api'
import {
  useConvertWishlistItem,
  useGoals,
  useUpdateGoalPlan,
  useWishlistItems,
} from '@/features/wishlist/hooks'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney } from '@/lib/money'

const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long' })
const monthYear = new Intl.DateTimeFormat('tr-TR', {
  month: 'short',
  year: 'numeric',
})
const DEFAULT_MONTHS = 6

function labelOf(key: string): string {
  const date = new Date(`${key}-15T12:00:00`)
  return key.slice(0, 4) === String(new Date().getFullYear())
    ? monthName.format(date)
    : monthYear.format(date)
}

interface Purchase {
  wish: WishlistItem
  goal: GoalWithWish | null
  price: number
  saved: number
  month: string
  monthly: number
  /** counted in this month's "ayırman gereken" */
  counts: boolean
}

export function BigPurchasesView() {
  const wishes = useWishlistItems()
  const goals = useGoals()
  const money = useScopedMoney()
  const theirWishes = useTheirWishes()
  const theirGoals = useTheirGoals()
  const theirContributions = useTheirContributions()
  const { contributions, savedFor } = useSaved()
  const convert = useConvertWishlistItem()
  const replan = useUpdateGoalPlan()

  // months being tried out. Nothing is written while you turn the dial: the
  // point is to see what moving something does to everything else.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [addOpen, setAddOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const queries = [wishes, goals, contributions]
  const theirQueries = [theirWishes, theirGoals, theirContributions]
  const failure = queries.find((q) => q.isError)?.error ?? money.error
  if (failure) {
    return (
      <div className="mt-5">
        <LoadFailure
          what="Büyük alımlar"
          error={failure}
          onRetry={() => {
            money.retry()
            queries.forEach((q) => void q.refetch())
          }}
        />
      </div>
    )
  }
  if (
    money.isPending ||
    [...queries, ...theirQueries].some((q) => q.isPending)
  ) {
    return (
      <div className="mt-5">
        <SkeletonRows count={4} />
      </div>
    )
  }

  const now = new Date()
  const current = monthKeyOf(now)
  const openGoals = (goals.data ?? []).filter(
    (g) => g.status === 'active' || g.status === 'paused',
  )
  // bought straight away on instalments leaves no goal behind
  const bought = (wishes.data ?? []).flatMap((wish) => {
    const goal = goals.data?.find(
      (g) => g.wishlist_item_id === wish.id && g.status === 'completed',
    )
    return goal || wish.status === 'completed' ? [{ wish, goal }] : []
  })
  const purchases: Purchase[] = (wishes.data ?? [])
    .filter((w) => w.status === 'active' || w.status === 'converted')
    .flatMap((wish): Purchase[] => {
      const goal = openGoals.find((g) => g.wishlist_item_id === wish.id) ?? null
      if (wish.status === 'converted' && !goal) return []
      const price = goal?.target_amount ?? wish.estimated_amount
      const saved = goal ? savedFor(goal.id) : 0
      const own = wish.target_date?.slice(0, 7)
      const draft = drafts[wish.id]
      const month =
        draft ??
        (own && own > current
          ? own
          : shiftMonth(current, goal ? 1 : DEFAULT_MONTHS))
      return [
        {
          wish,
          goal,
          price,
          saved,
          month,
          monthly:
            goal && !draft
              ? goal.monthly_amount
              : monthlyFor(price, saved, month, now),
          counts: goal?.status === 'active' || draft !== undefined,
        },
      ]
    })

  // Somebody else's plan, read only. Without its goals it would say "not
  // started" about something they are paying into.
  const theirError = theirQueries.find((q) => q.error)?.error
  const theirs = theirError
    ? []
    : theirWishes.rows
        .filter((w) => w.status === 'active' || w.status === 'converted')
        .map((wish) => {
          const goal = theirGoals.rows.find(
            (g) =>
              g.wishlist_item_id === wish.id &&
              (g.status === 'active' || g.status === 'paused'),
          )
          return {
            wish,
            goal,
            price: goal?.target_amount ?? wish.estimated_amount,
            saved: theirContributions.rows
              .filter((c) => c.savings_goal_id === goal?.id)
              .reduce((sum, c) => sum + c.amount, 0),
          }
        })
        .filter((t) => t.wish.status === 'active' || t.goal)
  const theirAside = theirs.filter(
    (t) =>
      t.goal?.status === 'active' &&
      t.goal.currency === 'TRY' &&
      t.saved < t.price,
  )
  // Setting their saving against an income we were not shown would call a
  // sound plan impossible.
  const unknownIncome =
    money.group &&
    [...new Set([money.userId, ...theirAside.map((t) => t.wish.user_id)])].some(
      (id) => money.members.find((m) => m.userId === id)?.level !== 'full',
    )

  const recurring = money.expenses.filter((e) => e.source !== 'savings_goal')
  const balance = purchaseBalance({
    income: monthlyIncomeTotal(money.incomes, now),
    regular: monthlyExpenseTotal(recurring, now),
    aside:
      purchases
        .filter((p) => p.counts && p.wish.currency === 'TRY')
        .reduce((sum, p) => sum + (p.saved >= p.price ? 0 : p.monthly), 0) +
      theirAside.reduce((sum, t) => sum + t.goal!.monthly_amount, 0),
    pastSpends: [1, 2, 3].map((back) =>
      monthSpendTotal(
        money.transactions,
        new Date(now.getFullYear(), now.getMonth() - back, 1),
      ),
    ),
  })
  const changed = purchases.filter((p) => drafts[p.wish.id])

  async function save() {
    setSaving(true)
    setError(null)
    try {
      for (const p of changed) {
        const targetDate = targetDateOf(p.month)
        if (p.goal) {
          await replan.mutateAsync({
            goal: p.goal,
            targetAmount: p.price,
            monthlyAmount: p.monthly,
            targetDate,
          })
        } else {
          await convert.mutateAsync({
            wishlistItemId: p.wish.id,
            monthlyAmount: p.monthly,
            targetDate,
          })
        }
        // dropped as it lands, so a retry sends only what is left
        setDrafts(({ [p.wish.id]: _saved, ...rest }) => rest)
      }
    } catch (failure) {
      setError(saveErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  const biggest = [...purchases]
    .filter((p) => p.counts)
    .sort((a, b) => b.monthly - a.monthly)[0]

  return (
    <div className="mt-5">
      <section className={cardClass}>
        <p className="text-sm text-ink-500">
          {money.group
            ? 'Bu ay birlikte ayırmanız gereken'
            : 'Bu ay ayırman gereken'}
        </p>
        <AnimatedNumber
          className="mt-1 block font-display text-4xl font-bold tracking-tight tabular-nums"
          value={balance.aside}
          format={(v) => formatMoney(Math.round(v))}
        />
        {balance.verdict !== 'no-income' && !unknownIncome && (
          <SplitBar
            parts={[
              ['Düzenli gider', balance.regular, 'bg-ink-800 dark:bg-ink-200'],
              ['Büyük alımlara', balance.aside, 'bg-brand-500'],
              [
                'Günlük hayata',
                Math.max(0, balance.free),
                'bg-ink-200 dark:bg-ink-700',
              ],
            ]}
          />
        )}
        <p
          className={`mt-4 text-sm text-pretty ${
            !unknownIncome &&
            (balance.verdict === 'over' || balance.verdict === 'tight')
              ? 'font-medium text-amber-800 dark:text-amber-300'
              : 'text-ink-500'
          }`}
        >
          {unknownIncome ? (
            'Herkesin bütçesi açık olmadığı için bunun size uyup uymadığını söyleyemem.'
          ) : balance.verdict === 'no-income' ? (
            <>
              Gelirini girersen bunun sana uyup uymadığını söyleyebilirim.{' '}
              <Link
                to="/money"
                className="font-semibold text-brand-700 dark:text-brand-300"
              >
                Geliri ekle
              </Link>
            </>
          ) : balance.verdict === 'over' ? (
            `Bu plan ${money.group ? 'gelirinizi' : 'gelirini'} ayda ${formatMoney(Math.round(-balance.free))} aşıyor. ${biggest ? `${biggest.wish.name} ürününü ileri bir aya al.` : ''}`
          ) : balance.verdict === 'tight' ? (
            `Günlük hayata ${formatMoney(Math.round(balance.free))} kalıyor; son aylarda ortalama ${formatMoney(balance.usual!)} ${money.group ? 'harcadınız' : 'harcadın'}. Dar gelebilir.`
          ) : (
            `Günlük hayata ${formatMoney(Math.round(balance.free))} kalıyor${balance.usual ? `, ortalama ${money.group ? 'harcamanız' : 'harcaman'} ${formatMoney(balance.usual)}` : ''}.`
          )}
        </p>
      </section>

      <div className="mt-4 flex flex-wrap gap-2">
        <button onClick={() => setAddOpen(true)} className={pillPrimary}>
          <Link2 size={16} /> Ürün ekle
        </button>
        <Link to="/trips" className={pillAccent}>
          <Plane size={16} /> Geziler
        </Link>
      </div>

      <TheirsProblem
        error={theirError}
        retry={() => theirQueries.forEach((q) => q.retry())}
      />

      {purchases.length + theirs.length === 0 ? (
        <p className="px-2 py-10 text-center text-sm text-ink-500">
          Almak istediğin büyük bir şeyi ekle. Hangi ay alacağını seç, ayda ne
          ayırman gerektiğini söyleyeyim.
        </p>
      ) : (
        <ul className="mt-4 space-y-2.5">
          {purchases.map((p) => (
            <PurchaseCard
              key={p.wish.id}
              purchase={p}
              onShift={(by) => {
                const next = shiftMonth(p.month, by)
                if (monthsTo(next, now) < 1) return
                setDrafts((d) => ({ ...d, [p.wish.id]: next }))
              }}
              canGoEarlier={monthsTo(p.month, now) > 1}
            />
          ))}
          {theirs.map(({ wish, goal, price, saved }) => (
            <li key={wish.id} className={cardClass}>
              <p className="flex items-baseline justify-between gap-3">
                <span className="truncate font-display text-lg font-semibold">
                  {wish.name}
                </span>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatMoney(price, wish.currency)}
                </span>
              </p>
              {goal && (
                <div className="mt-2.5 h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                  <div
                    className="h-full rounded-full bg-sky-500"
                    style={{
                      width: `${Math.min(100, (saved / price) * 100)}%`,
                    }}
                  />
                </div>
              )}
              <p className="mt-2 text-sm text-ink-500 tabular-nums">
                {[
                  wish.who,
                  !goal
                    ? 'henüz planda değil'
                    : saved >= price
                      ? 'parası hazır'
                      : goal.status === 'paused'
                        ? 'duraklatıldı'
                        : `ayda ${formatMoney(goal.monthly_amount, goal.currency)}`,
                  wish.target_date && labelOf(wish.target_date.slice(0, 7)),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </li>
          ))}
        </ul>
      )}

      {(changed.length > 0 || error) && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] mt-4 rounded-[1.75rem] bg-white p-3 shadow-lg md:bottom-6 dark:bg-ink-800"
        >
          {error && (
            <p
              role="alert"
              className="px-2 pb-2 text-sm text-red-600 dark:text-red-400"
            >
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              className="rounded-full"
              disabled={saving}
              onClick={() => {
                setDrafts({})
                setError(null)
              }}
            >
              Vazgeç
            </Button>
            <Button
              className="flex-1 rounded-full"
              isLoading={saving}
              disabled={!changed.length}
              onClick={() => void save()}
            >
              Planı kaydet
            </Button>
          </div>
        </motion.div>
      )}

      {bought.length > 0 && (
        <details className="mt-6">
          <summary className="flex min-h-11 cursor-pointer items-center px-2 font-semibold text-ink-500">
            Alınanlar, {bought.length}
          </summary>
          <ul className="divide-y divide-ink-100 rounded-3xl bg-white px-5 dark:divide-ink-800 dark:bg-ink-900">
            {bought.map(({ wish, goal }) => (
              <li key={wish.id}>
                <Link
                  to={`/lists/urun/${wish.id}`}
                  className="flex min-h-14 items-center justify-between gap-3"
                >
                  <span className="truncate font-medium">{wish.name}</span>
                  <span className="text-ink-500 tabular-nums">
                    {formatMoney(
                      goal?.target_amount ?? wish.estimated_amount,
                      wish.currency,
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </details>
      )}

      <SharingNote module="wishlist" />

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Ürün ekle">
        <AddByLink onDone={() => setAddOpen(false)} />
      </Sheet>
    </div>
  )
}

function PurchaseCard({
  purchase,
  onShift,
  canGoEarlier,
}: {
  purchase: Purchase
  onShift: (by: number) => void
  canGoEarlier: boolean
}) {
  const { wish, goal, price, saved, month, monthly, counts } = purchase
  const ready = saved >= price
  const paused = goal?.status === 'paused'
  return (
    <motion.li
      layout="position"
      className={`${cardClass} ${paused ? 'opacity-60' : ''}`}
    >
      <Link
        to={`/lists/urun/${wish.id}`}
        className="flex items-baseline justify-between gap-3"
      >
        <span className="truncate font-display text-lg font-semibold">
          {wish.name}
        </span>
        <span className="shrink-0 font-semibold tabular-nums">
          {formatMoney(price, wish.currency)}
        </span>
      </Link>
      {goal && (
        <div className="mt-2.5">
          <div className="h-2 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
            <motion.div
              className="h-full rounded-full bg-brand-500"
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (saved / price) * 100)}%` }}
            />
          </div>
          <p className="mt-1.5 text-[13px] text-ink-500 tabular-nums">
            {formatMoney(saved, wish.currency)} birikti
          </p>
        </div>
      )}
      {ready ? (
        <Link
          to={`/lists/urun/${wish.id}`}
          className="mt-2 flex min-h-11 items-center font-semibold text-brand-700 dark:text-brand-300"
        >
          Parası hazır, alabilirsin
        </Link>
      ) : paused ? (
        <p className="mt-2 text-sm text-ink-500">Duraklatıldı</p>
      ) : (
        <div className="mt-3 flex items-center gap-1">
          <button
            onClick={() => onShift(-1)}
            disabled={!canGoEarlier}
            aria-label={`${wish.name}, bir ay erken`}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ink-100 disabled:opacity-35 dark:bg-ink-800"
          >
            <Minus size={17} />
          </button>
          <span className="w-24 text-center text-sm font-semibold capitalize">
            {labelOf(month)}
          </span>
          <button
            onClick={() => onShift(1)}
            aria-label={`${wish.name}, bir ay geç`}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-ink-100 dark:bg-ink-800"
          >
            <Plus size={17} />
          </button>
          <span className="ml-auto text-right">
            <span className="block font-semibold tabular-nums">
              {formatMoney(monthly, wish.currency)}
            </span>
            <span className="block text-[13px] text-ink-500">
              {counts ? 'ayda' : 'ayda, henüz planda değil'}
            </span>
          </span>
        </div>
      )}
      {!goal && !counts && (
        <button
          onClick={() => onShift(0)}
          className={`${pillAccent} mt-3 w-full`}
        >
          Plana al
        </button>
      )}
    </motion.li>
  )
}
