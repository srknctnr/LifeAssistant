import { Link2, Plane } from 'lucide-react'
import { motion, Reorder } from 'motion/react'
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
import { useHousehold } from '@/features/family/household'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { AddByLink } from '@/features/purchases/AddByLink'
import { useWishOrder } from '@/features/purchases/hooks'
import { byOrder, moved } from '@/features/purchases/order'
import { PlacePicker } from '@/features/purchases/PlacePicker'
import {
  monthKeyOf,
  monthlyAfter,
  monthlyFor,
  monthsTo,
  purchaseBalance,
  shiftMonth,
  targetDateOf,
} from '@/features/purchases/plan'
import { PurchaseRow, type Purchase } from '@/features/purchases/PurchaseRow'
import { SavingForm } from '@/features/purchases/SavingForm'
import { paidNow } from '@/features/purchases/useReplan'
import { useSaved } from '@/features/purchases/useSaved'
import type { WishlistItem } from '@/features/wishlist/api'
import {
  useConvertWishlistItem,
  useGoals,
  useUpdateGoalPlan,
  useWishlistItems,
} from '@/features/wishlist/hooks'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney } from '@/lib/money'

const DEFAULT_MONTHS = 6

export function BigPurchasesView() {
  const wishes = useWishlistItems()
  const goals = useGoals()
  const money = useScopedMoney()
  const theirWishes = useTheirWishes()
  const theirGoals = useTheirGoals()
  const theirContributions = useTheirContributions()
  const { contributions, savedFor } = useSaved()
  const { familyId } = useHousehold()
  const { orders, order, error: orderError, arrange } = useWishOrder(familyId)
  const convert = useConvertWishlistItem()
  const replan = useUpdateGoalPlan()

  // months being tried out. Nothing is written while you turn the dial: the
  // point is to see what moving something does to everything else.
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [addOpen, setAddOpen] = useState(false)
  const [added, setAdded] = useState<WishlistItem | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [savingFor, setSavingFor] = useState<string | null>(null)
  // the order under the finger, until it is let go
  const [dragged, setDragged] = useState<string[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const queries = [wishes, goals, contributions, orders]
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
      const saved = savedFor(wish.id)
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
              : goal
                ? monthlyAfter({
                    price,
                    saved,
                    paidThisMonth: paidNow(contributions.data ?? [], goal),
                    monthly: goal.monthly_amount,
                    key: month,
                    today: now,
                  })
                : monthlyFor(price, saved, month, now),
          counts: goal?.status === 'active' || draft !== undefined,
        },
      ]
    })

  // Somebody else's product: sorted and saved for with ours, edited by its
  // owner. Without
  // its goal it would say "not planned" about something they are paying into.
  const theirError = theirQueries.find((q) => q.error)?.error
  const theirs: Purchase[] = theirError
    ? []
    : theirWishes.rows
        .filter((w) => w.status === 'active' || w.status === 'converted')
        .flatMap((wish): Purchase[] => {
          const found = theirGoals.rows.find(
            (g) =>
              g.wishlist_item_id === wish.id &&
              (g.status === 'active' || g.status === 'paused'),
          )
          if (wish.status === 'converted' && !found) return []
          const rows = theirContributions.rows.filter(
            (c) => c.wishlist_item_id === wish.id,
          )
          return [
            {
              wish,
              goal: found ?? null,
              price: found?.target_amount ?? wish.estimated_amount,
              saved: rows.reduce((sum, c) => sum + c.amount, 0),
              month: wish.target_date?.slice(0, 7) ?? null,
              monthly: found?.monthly_amount ?? 0,
              counts: found?.status === 'active',
              who: wish.who,
              rows,
            },
          ]
        })
  const list = byOrder(
    [...purchases, ...theirs],
    dragged ?? order,
    (p) => p.wish.id,
  )
  const ids = list.map((p) => p.wish.id)
  const toGo = list
    .filter((p) => p.wish.currency === 'TRY')
    .reduce((sum, p) => sum + Math.max(0, p.price - p.saved), 0)
  const theirAside = theirs.filter(
    (p) => p.counts && p.wish.currency === 'TRY' && p.saved < p.price,
  )
  // Setting their saving against an income we were not shown would call a
  // sound plan impossible.
  const unknownIncome =
    money.group &&
    [...new Set([money.userId, ...theirAside.map((p) => p.wish.user_id)])].some(
      (id) => money.members.find((m) => m.userId === id)?.level !== 'full',
    )

  const recurring = money.expenses.filter((e) => e.source !== 'savings_goal')
  const balance = purchaseBalance({
    income: monthlyIncomeTotal(money.incomes, now),
    regular: monthlyExpenseTotal(recurring, now),
    aside: list
      .filter((p) => p.counts && p.wish.currency === 'TRY')
      .reduce((sum, p) => sum + (p.saved >= p.price ? 0 : p.monthly), 0),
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
        const targetDate = targetDateOf(p.month!)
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

  // what can wait is what you put lowest, not what costs most
  const last = purchases
    .filter((p) => p.counts && p.saved < p.price)
    .sort((a, b) => ids.indexOf(b.wish.id) - ids.indexOf(a.wish.id))[0]
  const saveTo = list.find((p) => p.wish.id === savingFor)

  function move(id: string, to: number) {
    arrange(moved(ids, id, to))
  }
  function closeAdd() {
    setAddOpen(false)
    setAdded(null)
  }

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
            `Bu plan ${money.group ? 'gelirinizi' : 'gelirini'} ayda ${formatMoney(Math.round(-balance.free))} aşıyor. ${last ? `Sıranın en altındaki ${last.wish.name} bekleyebilir, ileri bir aya al.` : ''}`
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

      {list.length === 0 ? (
        <p className="px-2 py-10 text-center text-sm text-ink-500">
          Almak istediğin büyük bir şeyi ekle. Hangi ay alacağını seç, ayda ne
          ayırman gerektiğini söyleyeyim.
        </p>
      ) : (
        <>
          <div className="mt-7 flex items-baseline justify-between gap-3 px-2">
            <h2 className="text-lg font-semibold">Önem sırası</h2>
            <p className="text-sm text-ink-500 tabular-nums">
              Toplam {formatMoney(Math.round(toGo))} kaldı
            </p>
          </div>
          {orderError && (
            <p
              role="alert"
              className="mt-2 px-2 text-sm text-red-600 dark:text-red-400"
            >
              Sıra kaydedilemedi, eskisi duruyor. Tekrar dener misin?
            </p>
          )}
          <Reorder.Group
            as="ol"
            axis="y"
            values={ids}
            onReorder={setDragged}
            className="mt-3 space-y-2"
          >
            {list.map((p, i) => (
              <PurchaseRow
                key={p.wish.id}
                purchase={p}
                place={i + 1}
                sortable={list.length > 1}
                open={openId === p.wish.id}
                changed={drafts[p.wish.id] !== undefined}
                canGoEarlier={p.month !== null && monthsTo(p.month, now) > 1}
                onToggle={() =>
                  setOpenId((id) => (id === p.wish.id ? null : p.wish.id))
                }
                onShift={(by) => {
                  const next = shiftMonth(p.month!, by)
                  if (monthsTo(next, now) < 1) return
                  setDrafts((d) => ({ ...d, [p.wish.id]: next }))
                }}
                onSave={() => setSavingFor(p.wish.id)}
                onMove={(to) => move(p.wish.id, to)}
                onDropped={() => {
                  if (dragged) arrange(dragged)
                  setDragged(null)
                }}
              />
            ))}
          </Reorder.Group>
        </>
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

      <Sheet
        open={saveTo !== undefined}
        onClose={() => setSavingFor(null)}
        title={saveTo ? `${saveTo.wish.name} için birikim` : 'Birikim ekle'}
      >
        {saveTo && (
          <SavingForm
            item={{
              id: saveTo.wish.id,
              price: saveTo.price,
              currency: saveTo.wish.currency,
            }}
            goal={saveTo.goal}
            theirs={
              saveTo.who
                ? { who: saveTo.who, rows: saveTo.rows ?? [] }
                : undefined
            }
            onDone={() => {
              // a month being tried out was worked out from the old savings
              setDrafts(({ [saveTo.wish.id]: _old, ...rest }) => rest)
              setSavingFor(null)
            }}
          />
        )}
      </Sheet>
      <Sheet
        open={addOpen}
        onClose={closeAdd}
        title={added ? 'Kaçıncı sırada olsun?' : 'Ürün ekle'}
      >
        {added ? (
          <PlacePicker
            name={added.name}
            others={list
              .filter((p) => p.wish.id !== added.id)
              .map((p) => p.wish.name)}
            onPick={(to) => {
              move(added.id, to)
              closeAdd()
            }}
          />
        ) : (
          <AddByLink
            onDone={(wish) => {
              if (wish && list.length) setAdded(wish)
              else closeAdd()
            }}
          />
        )}
      </Sheet>
    </div>
  )
}
