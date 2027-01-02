import { ChevronDown, GripVertical, Minus, Plus } from 'lucide-react'
import { AnimatePresence, motion, Reorder, useDragControls } from 'motion/react'
import { Link } from 'react-router-dom'

import { pillAccent, pillPrimary } from '@/components/styles'
import { SavingsHistory } from '@/features/purchases/SavingsHistory'
import type {
  GoalWithWish,
  SavingsContribution,
  WishlistItem,
} from '@/features/wishlist/api'
import { formatMoney } from '@/lib/money'

const monthName = new Intl.DateTimeFormat('tr-TR', { month: 'long' })
const monthYear = new Intl.DateTimeFormat('tr-TR', {
  month: 'short',
  year: 'numeric',
})

function labelOf(key: string): string {
  const date = new Date(`${key}-15T12:00:00`)
  return key.slice(0, 4) === String(new Date().getFullYear())
    ? monthName.format(date)
    : monthYear.format(date)
}

export interface Purchase {
  wish: WishlistItem
  goal: GoalWithWish | null
  price: number
  saved: number
  /** the month it is wanted in; null when its owner has not said */
  month: string | null
  monthly: number
  /** counted in this month's "ayırman gereken" */
  counts: boolean
  /** set when it is somebody else's: can be sorted and saved for, not edited */
  who?: string
  /** their savings, which useSaved() does not hold */
  rows?: SavingsContribution[]
}

function statusOf(p: Purchase, changed: boolean): string {
  const money = (n: number) => formatMoney(n, p.wish.currency)
  const plan =
    p.goal?.status === 'paused' && !changed
      ? 'duraklatıldı'
      : p.counts
        ? `ayda ${money(p.monthly)}`
        : 'planda değil'
  const text = [
    p.who,
    p.saved > 0 && p.saved < p.price && `${money(p.saved)} birikti`,
    p.saved >= p.price ? 'parası hazır' : plan,
    p.counts && p.saved < p.price && p.month && labelOf(p.month),
  ]
    .filter(Boolean)
    .join(' · ')
  return text.charAt(0).toLocaleUpperCase('tr-TR') + text.slice(1)
}

export function PurchaseRow({
  purchase,
  place,
  sortable,
  open,
  changed,
  canGoEarlier,
  onToggle,
  onShift,
  onSave,
  onMove,
  onDropped,
}: {
  purchase: Purchase
  /** 1 is the most important */
  place: number
  sortable: boolean
  open: boolean
  changed: boolean
  canGoEarlier: boolean
  onToggle: () => void
  onShift: (by: number) => void
  onSave: () => void
  /** to a place, counted from 0 */
  onMove: (to: number) => void
  onDropped: () => void
}) {
  const drag = useDragControls()
  const { wish, goal, price, saved, month, monthly, counts, who } = purchase
  const ready = saved >= price
  const paused = goal?.status === 'paused'
  const body = (
    <>
      <span className="flex items-baseline justify-between gap-3">
        <span className="truncate font-semibold">{wish.name}</span>
        <span className="shrink-0 font-semibold tabular-nums">
          {formatMoney(price, wish.currency)}
        </span>
      </span>
      {saved > 0 && (
        <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-ink-100 dark:bg-ink-800">
          <motion.span
            className={`block h-full rounded-full ${who ? 'bg-sky-500' : 'bg-brand-500'}`}
            initial={{ width: 0 }}
            animate={{ width: `${Math.min(100, (saved / price) * 100)}%` }}
          />
        </span>
      )}
      <span
        className={`mt-1 block text-[13px] tabular-nums ${
          ready || changed
            ? 'font-semibold text-brand-700 dark:text-brand-300'
            : 'text-ink-500'
        }`}
      >
        {statusOf(purchase, changed)}
      </span>
    </>
  )

  return (
    <Reorder.Item
      value={wish.id}
      dragListener={false}
      dragControls={drag}
      onDragEnd={onDropped}
      whileDrag={{ scale: 1.02, boxShadow: '0 12px 32px rgb(0 0 0 / 0.18)' }}
      className={`relative rounded-3xl bg-white dark:bg-ink-900 ${paused ? 'text-ink-500' : ''}`}
    >
      <div className="flex items-center pl-4">
        <span
          aria-hidden
          className="w-6 shrink-0 font-display text-lg font-bold text-ink-400 tabular-nums"
        >
          {place}
        </span>
        <button
          onClick={onToggle}
          aria-expanded={open}
          className="min-w-0 flex-1 py-3.5 text-left"
        >
          {body}
        </button>
        {sortable ? (
          <button
            // the page must not scroll away under the finger that is sorting
            className="flex h-14 w-11 shrink-0 cursor-grab touch-none items-center justify-center text-ink-400 active:cursor-grabbing"
            aria-label={`${wish.name}, ${place}. sırada. Yukarı ve aşağı oklarıyla taşı`}
            onPointerDown={(e) => drag.start(e)}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
              e.preventDefault()
              onMove(place - 1 + (e.key === 'ArrowUp' ? -1 : 1))
            }}
          >
            <GripVertical size={18} />
          </button>
        ) : (
          <ChevronDown
            size={18}
            className={`mx-3 shrink-0 text-ink-400 transition-transform ${open ? 'rotate-180' : ''}`}
          />
        )}
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4">
              {!who && !ready && !paused && month && (
                <div className="mb-3 flex items-center gap-1">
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
                    <span className="block text-[13px] text-ink-500">ayda</span>
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {!ready && (
                  <button onClick={onSave} className={pillPrimary}>
                    Birikim ekle
                  </button>
                )}
                {!who && !ready && !goal && !counts && (
                  <button onClick={() => onShift(0)} className={pillAccent}>
                    Plana al
                  </button>
                )}
                {!who && (
                  <Link
                    to={`/lists/urun/${wish.id}`}
                    className={ready ? pillPrimary : pillAccent}
                  >
                    {ready ? 'Aldıysan tamamla' : 'Ayrıntı'}
                  </Link>
                )}
                {sortable && place > 1 && (
                  <button
                    onClick={() => onMove(0)}
                    className="min-h-11 px-3 text-sm font-semibold text-brand-700 dark:text-brand-300"
                  >
                    En üste al
                  </button>
                )}
              </div>
              {who && purchase.rows && (
                <div className="mt-3">
                  <SavingsHistory
                    wishId={wish.id}
                    currency={wish.currency}
                    goal={goal}
                    theirs={purchase.rows}
                  />
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  )
}
