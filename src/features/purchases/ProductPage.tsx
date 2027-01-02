import { ArrowLeft, ExternalLink, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass, pillAccent, pillPrimary } from '@/components/styles'
import { TextField } from '@/components/TextField'
import { PageTitle } from '@/components/ui'
import { ExpenseForm } from '@/features/budget/ExpenseForm'
import { priceFailureText } from '@/features/purchases/api'
import {
  useAddPrice,
  useCheckPrice,
  usePricePoints,
} from '@/features/purchases/hooks'
import { monthFor, monthlyAfter, priceTrend } from '@/features/purchases/plan'
import { PriceChart } from '@/features/purchases/PriceChart'
import { SavingForm } from '@/features/purchases/SavingForm'
import { SavingsHistory } from '@/features/purchases/SavingsHistory'
import { paidNow } from '@/features/purchases/useReplan'
import { useSaved } from '@/features/purchases/useSaved'
import type { GoalWithWish, WishlistItem } from '@/features/wishlist/api'
import { ConvertForm } from '@/features/wishlist/ConvertForm'
import { GoalManageActions } from '@/features/wishlist/GoalManageActions'
import { GoalPaceLine } from '@/features/wishlist/GoalPaceLine'
import {
  useCompleteGoal,
  useContributions,
  useDeleteWishlistItem,
  useGoals,
  useUpdateGoalPlan,
  useUpdateWishlistItem,
  useWishlistItems,
} from '@/features/wishlist/hooks'
import { WishForm } from '@/features/wishlist/WishForm'
import { formatDate } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney, parseAmountInput } from '@/lib/money'

const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
})

type Panel = 'spread' | 'price' | 'save' | 'convert' | 'manage' | 'edit' | null

export function ProductPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const wishes = useWishlistItems()
  const goals = useGoals()
  const contributions = useContributions()
  const wish = wishes.data?.find((w) => w.id === id)
  const goal = goals.data?.find((g) => g.wishlist_item_id === id) ?? null

  return (
    <PageTransition>
      <button
        onClick={() => navigate('/lists?tab=buyuk')}
        className="-ml-2 flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-ink-500"
      >
        <ArrowLeft size={17} /> Büyük alımlar
      </button>
      {/* the plan is worked out from what is saved: no figures without it */}
      {wishes.isError || goals.isError || contributions.isError ? (
        <LoadFailure
          what="Ürün"
          error={wishes.error ?? goals.error ?? contributions.error}
          onRetry={() => {
            void wishes.refetch()
            void goals.refetch()
            void contributions.refetch()
          }}
        />
      ) : wishes.isPending || goals.isPending || contributions.isPending ? (
        <SkeletonRows count={3} />
      ) : wish ? (
        <Product wish={wish} goal={goal} />
      ) : (
        <p className="py-10 text-center text-ink-500">
          Bu ürün listende yok, silinmiş olabilir.
        </p>
      )}
    </PageTransition>
  )
}

function Product({
  wish,
  goal,
}: {
  wish: WishlistItem
  goal: GoalWithWish | null
}) {
  const navigate = useNavigate()
  const prices = usePricePoints()
  const check = useCheckPrice()
  const addPrice = useAddPrice()
  const replan = useUpdateGoalPlan()
  const remove = useDeleteWishlistItem()
  const complete = useCompleteGoal()
  const update = useUpdateWishlistItem()
  const { contributions, savedFor } = useSaved()
  const [panel, setPanel] = useState<Panel>(null)
  const close = () => setPanel(null)

  const points = (prices.data ?? []).filter(
    (p) => p.wishlist_item_id === wish.id && p.currency === wish.currency,
  )
  const trend = priceTrend(points)
  const planned = goal?.target_amount ?? wish.estimated_amount
  const price = trend?.current ?? planned
  const saved = savedFor(wish.id)
  const live = goal?.status === 'active' || goal?.status === 'paused'
  const toPay = Math.round((price - saved) * 100) / 100
  // the budget is kept in lira and nothing here converts
  const canSpread = wish.currency === 'TRY' && toPay > 0
  const arrival = goal
    ? monthFor(planned, saved, goal.monthly_amount, new Date())
    : null
  const failure = check.data?.reason ?? wish.price_check_error
  // the plan was made for a price that is no longer the price
  const stale = live && goal.status === 'active' && trend && price !== planned

  const atNewPrice =
    goal && wish.target_date
      ? monthlyAfter({
          price,
          saved,
          paidThisMonth: paidNow(contributions.data ?? [], goal),
          monthly: goal.monthly_amount,
          key: wish.target_date.slice(0, 7),
          today: new Date(),
        })
      : 0

  function followPrice() {
    if (!goal || !wish.target_date) return
    replan.mutate({
      goal,
      targetAmount: price,
      monthlyAmount: Math.max(1, atNewPrice),
      targetDate: wish.target_date,
    })
  }

  return (
    <>
      <PageTitle
        sub={
          wish.product_url && (
            <a
              href={wish.product_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-8 items-center gap-1 font-medium text-brand-700 dark:text-brand-300"
            >
              {hostOf(wish.product_url)} <ExternalLink size={14} />
            </a>
          )
        }
      >
        {wish.name}
      </PageTitle>

      <section className={`${cardClass} mt-5`}>
        <div className="flex items-baseline gap-3">
          <p className="font-display text-4xl font-bold tracking-tight tabular-nums">
            {formatMoney(price, wish.currency)}
          </p>
          {trend?.previous != null && (
            <p className="text-ink-500 tabular-nums line-through">
              {formatMoney(trend.previous, wish.currency)}
            </p>
          )}
        </div>
        {trend && trend.change !== 0 && (
          <p
            className={`mt-1 text-sm font-medium ${trend.change < 0 ? 'text-brand-700 dark:text-brand-300' : 'text-amber-800 dark:text-amber-300'}`}
          >
            {formatMoney(Math.abs(trend.change), wish.currency)}{' '}
            {trend.change < 0 ? 'ucuzladı' : 'zamlandı'}
            {trend.isLowest && ', gördüğüm en düşük fiyat'}
          </p>
        )}
        <PriceChart points={points} currency={wish.currency} />
        {points.length > 1 && (
          <details className="mt-2 text-sm text-ink-500">
            <summary className="flex min-h-11 cursor-pointer items-center font-medium">
              Tüm fiyatlar
            </summary>
            <ul>
              {[...points].reverse().map((p) => (
                <li
                  key={p.id}
                  className="flex justify-between py-1.5 tabular-nums"
                >
                  <span>
                    {formatDate(p.seen_at)}
                    {p.source === 'manual' && ', sen yazdın'}
                  </span>
                  <span>{formatMoney(p.price, p.currency)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}
        {wish.price_checked_at && !check.isPending && (
          <p className="mt-3 text-[13px] text-ink-500">
            Son bakış: {formatDate(wish.price_checked_at)}
          </p>
        )}
        {(failure || check.isError || prices.isError || addPrice.isError) && (
          <p className="mt-2 text-sm text-amber-800 dark:text-amber-300">
            {check.isError
              ? check.error.message
              : prices.isError
                ? 'Fiyat geçmişi yüklenemedi.'
                : addPrice.isError
                  ? saveErrorMessage(addPrice.error)
                  : priceFailureText(failure)}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {wish.product_url && (
            <button
              disabled={check.isPending}
              onClick={() => check.mutate(wish.id)}
              className={pillAccent}
            >
              <RefreshCw
                size={15}
                className={check.isPending ? 'animate-spin' : ''}
              />
              Şimdi bak
            </button>
          )}
          <button onClick={() => setPanel('price')} className={pillAccent}>
            Fiyatı elle yaz
          </button>
        </div>
      </section>

      {stale && (
        <section className="mt-3 rounded-3xl bg-brand-100 p-5 dark:bg-brand-500/15">
          <p className="font-medium text-brand-900 dark:text-brand-100">
            Planın {formatMoney(planned, wish.currency)} üzerinden. Yeni fiyata
            göre{' '}
            {wish.target_date
              ? `ayda ${formatMoney(atNewPrice, wish.currency)} yeter.`
              : 'planı güncelleyebilirsin.'}
          </p>
          <button
            onClick={() =>
              wish.target_date ? followPrice() : setPanel('manage')
            }
            disabled={replan.isPending}
            className="mt-1 min-h-11 font-semibold text-brand-700 dark:text-brand-300"
          >
            Planı yeni fiyata çek
          </button>
          {replan.isError && (
            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
              {saveErrorMessage(replan.error)}
            </p>
          )}
        </section>
      )}

      <section className={`${cardClass} mt-3`}>
        {live ? (
          <>
            <p className="font-display text-xl font-semibold text-pretty">
              {saved >= planned
                ? 'Parası hazır, alabilirsin.'
                : goal.status === 'paused'
                  ? 'Birikim duraklatıldı.'
                  : arrival
                    ? `Ayda ${formatMoney(goal.monthly_amount, goal.currency)} ayırırsan ${monthName.format(new Date(`${arrival}-15T12:00:00`))} ayında senin.`
                    : 'Aylık tutarı belirle, ne zaman alacağını söyleyeyim.'}
            </p>
            <div className="mt-4 h-3 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
              <div
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${Math.min(100, (saved / planned) * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-ink-500 tabular-nums">
              {formatMoney(saved, goal.currency)} /{' '}
              {formatMoney(planned, goal.currency)}
            </p>
            <GoalPaceLine goal={goal} saved={saved} className="mt-1" />
            <div className="mt-4 flex flex-wrap gap-2">
              {saved < planned && (
                <button
                  onClick={() => setPanel('save')}
                  className={pillPrimary}
                >
                  Birikim ekle
                </button>
              )}
              <button onClick={() => setPanel('manage')} className={pillAccent}>
                {saved >= planned ? 'Aldım, tamamla' : 'Planı yönet'}
              </button>
              {canSpread && saved < planned && (
                <button
                  onClick={() => setPanel('spread')}
                  className={pillAccent}
                >
                  Taksitle aldım
                </button>
              )}
            </div>
          </>
        ) : goal?.status === 'completed' ? (
          <>
            <p className="font-display text-xl font-semibold">Tamamlandı.</p>
            <button
              onClick={() => setPanel('manage')}
              className={`${pillAccent} mt-4`}
            >
              Geçmişini gör
            </button>
          </>
        ) : wish.status === 'completed' ? (
          <p className="font-display text-xl font-semibold text-pretty">
            {saved >= wish.estimated_amount
              ? 'Alındı.'
              : 'Alındı. Taksitleri Para’da, giderlerin arasında.'}
          </p>
        ) : (
          <>
            <p className="font-display text-xl font-semibold text-pretty">
              {saved >= price
                ? 'Parası hazır, alabilirsin.'
                : saved > 0
                  ? `${formatMoney(saved, wish.currency)} birikti, ${formatMoney(toPay, wish.currency)} kaldı.`
                  : 'Bunun için henüz para ayırmıyorsun.'}
            </p>
            {saved > 0 && (
              <div className="mt-4 h-3 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
                <div
                  className="h-full rounded-full bg-brand-500"
                  style={{ width: `${Math.min(100, (saved / price) * 100)}%` }}
                />
              </div>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              {saved >= price ? (
                <button
                  disabled={update.isPending}
                  onClick={() =>
                    update.mutate({
                      id: wish.id,
                      patch: { status: 'completed' },
                    })
                  }
                  className={pillPrimary}
                >
                  Aldım
                </button>
              ) : (
                <>
                  <button
                    onClick={() => setPanel('save')}
                    className={pillPrimary}
                  >
                    Birikim ekle
                  </button>
                  <button
                    onClick={() => setPanel('convert')}
                    className={pillAccent}
                  >
                    Plana al
                  </button>
                </>
              )}
              {canSpread && (
                <button
                  onClick={() => setPanel('spread')}
                  className={pillAccent}
                >
                  Taksitle aldım
                </button>
              )}
              <button onClick={() => setPanel('edit')} className={pillAccent}>
                Düzenle
              </button>
              <button
                disabled={remove.isPending}
                onClick={async () => {
                  const gone = await askDelete({
                    title: `${wish.name} silinsin mi?`,
                    detail:
                      saved > 0
                        ? `Biriken ${formatMoney(saved, wish.currency)} kaydı ve fiyat geçmişi de silinir.`
                        : 'Fiyat geçmişi de silinir.',
                    run: () => remove.mutateAsync(wish.id),
                  })
                  if (gone) navigate('/lists?tab=buyuk')
                }}
                className="min-h-11 rounded-full px-4 text-sm font-semibold text-red-600 dark:text-red-400"
              >
                Sil
              </button>
            </div>
            {update.isError && (
              <p
                role="alert"
                className="mt-2 text-sm text-red-600 dark:text-red-400"
              >
                {saveErrorMessage(update.error)}
              </p>
            )}
          </>
        )}
      </section>

      {!goal && saved > 0 && (
        <section className={`${cardClass} mt-3`}>
          <h2 className="font-semibold">Birikimler</h2>
          <SavingsHistory wishId={wish.id} currency={wish.currency} />
        </section>
      )}

      {live && (
        <button
          onClick={() => setPanel('edit')}
          className="mt-3 min-h-11 px-2 text-sm font-medium text-ink-500"
        >
          Adını ya da linkini değiştir
        </button>
      )}

      <Sheet open={panel === 'price'} onClose={close} title="Bugünkü fiyat">
        <PriceForm wish={wish} isGoal={Boolean(live)} onDone={close} />
      </Sheet>
      <Sheet open={panel === 'spread'} onClose={close} title="Taksitle aldım">
        {saved > 0 && (
          <p className="mb-4 text-sm text-pretty text-ink-500">
            Biriktirdiğin {formatMoney(saved, wish.currency)} düşüldü. Peşin
            vermediysen toplam tutarı değiştir.
          </p>
        )}
        <ExpenseForm
          purchase={{ name: wish.name, total: toPay }}
          // bought: nothing is set aside for it any more
          afterSave={() =>
            goal && live
              ? complete.mutateAsync(goal)
              : update.mutateAsync({
                  id: wish.id,
                  patch: { status: 'completed' },
                })
          }
          onDone={close}
        />
      </Sheet>
      <Sheet open={panel === 'save'} onClose={close} title="Birikim ekle">
        <SavingForm
          item={{
            id: wish.id,
            price: live ? planned : price,
            currency: wish.currency,
          }}
          goal={live ? goal : null}
          onDone={close}
        />
      </Sheet>
      <Sheet open={panel === 'convert'} onClose={close} title="Plana al">
        <ConvertForm item={wish} saved={saved} onDone={close} />
      </Sheet>
      <Sheet open={panel === 'manage'} onClose={close} title="Planı yönet">
        {goal && <GoalManageActions goal={goal} saved={saved} onDone={close} />}
      </Sheet>
      <Sheet open={panel === 'edit'} onClose={close} title="Ürünü düzenle">
        {live ? (
          <NameAndLinkForm wish={wish} onDone={close} />
        ) : (
          <WishForm
            item={wish}
            onDone={(edited) => {
              // this page shows the last price seen, so a corrected one has
              // to be among them
              if (edited && edited.estimated_amount !== price) {
                addPrice.mutate({
                  itemId: wish.id,
                  price: edited.estimated_amount,
                  currency: wish.currency,
                })
              }
              close()
            }}
          />
        )}
      </Sheet>
    </>
  )
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Ürün sayfası'
  }
}

function PriceForm({
  wish,
  isGoal,
  onDone,
}: {
  wish: WishlistItem
  isGoal: boolean
  onDone: () => void
}) {
  const add = useAddPrice()
  const update = useUpdateWishlistItem()
  const [value, setValue] = useState('')
  const price = parseAmountInput(value)
  const failure = add.error ?? update.error
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!price) return
        try {
          await add.mutateAsync({
            itemId: wish.id,
            price,
            currency: wish.currency,
          })
          // A plan keeps the number it was made with until the user says so;
          // a plain wish has no plan to protect and simply costs this now.
          if (!isGoal) {
            await update.mutateAsync({
              id: wish.id,
              patch: { estimated_amount: price },
            })
          }
          onDone()
        } catch {
          // printed below
        }
      }}
    >
      <TextField
        label="Fiyat"
        inputMode="decimal"
        autoFocus
        placeholder="0,00"
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      {failure && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(failure)}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        disabled={!price}
        isLoading={add.isPending || update.isPending}
      >
        Kaydet
      </Button>
    </form>
  )
}

// price and date belong to the plan once there is one; WishForm would change
// them here and leave the goal and the budget line behind
function NameAndLinkForm({
  wish,
  onDone,
}: {
  wish: WishlistItem
  onDone: () => void
}) {
  const update = useUpdateWishlistItem()
  const [name, setName] = useState(wish.name)
  const [url, setUrl] = useState(wish.product_url ?? '')
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        update.mutate(
          {
            id: wish.id,
            patch: {
              name: name.trim(),
              product_url: url.trim() || null,
              price_check_error: null,
            },
          },
          { onSuccess: () => onDone() },
        )
      }}
    >
      <TextField
        label="Ad"
        required
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <TextField
        label="Ürün linki"
        type="url"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      {update.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(update.error)}
        </p>
      )}
      <Button type="submit" className="w-full" isLoading={update.isPending}>
        Kaydet
      </Button>
    </form>
  )
}
