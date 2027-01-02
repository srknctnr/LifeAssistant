import { useEffect, useRef } from 'react'

import { addDays } from '@/features/calendar/week-math'
import { useScopedMoney } from '@/features/family/scope'
import { useShoppingItems } from '@/features/market/hooks'
import { useSaved } from '@/features/purchases/useSaved'
import { useAgenda } from '@/features/today/useAgenda'
import { buildSnapshot } from '@/features/widget/snapshot'
import { useGoals } from '@/features/wishlist/hooks'
import { toISODate, todayISO } from '@/lib/dates'
import { tellApp } from '@/lib/native-app'

/** keeps the phone's widgets in step with what the app knows; draws nothing */
export function WidgetSync() {
  const agenda = useAgenda(todayISO(), toISODate(addDays(new Date(), 7)))
  // the phone shows the same view the app was left in
  const money = useScopedMoney()
  const shopping = useShoppingItems()
  const goals = useGoals()
  const { contributions, savedFor } = useSaved()
  const sent = useRef('')

  // all or nothing: half-loaded data would put a wrong number on the home
  // screen and leave it there until the app is next opened
  const ready =
    agenda.events.isSuccess &&
    agenda.meals.isSuccess &&
    !agenda.theirs.isPending &&
    !agenda.theirs.error &&
    !money.isPending &&
    !money.error &&
    [shopping, goals, contributions].every((q) => q.isSuccess)
  const snapshot = ready
    ? JSON.stringify(
        buildSnapshot({
          now: new Date(),
          agenda: agenda.sources,
          money: {
            incomes: money.incomes,
            expenses: money.expenses,
            transactions: money.transactions,
          },
          shopping: shopping.data ?? [],
          purchases: (goals.data ?? [])
            .filter((g) => g.status === 'active')
            .map((g) => ({
              id: g.wishlist_item_id,
              name: g.wishlist_items?.name ?? 'Hedefin',
              target: g.target_amount,
              saved: savedFor(g.wishlist_item_id),
              monthly: g.monthly_amount,
              currency: g.currency,
            })),
        }),
      )
    : ''

  useEffect(() => {
    if (!snapshot || snapshot === sent.current) return
    sent.current = snapshot
    tellApp({ type: 'snapshot', data: JSON.parse(snapshot) })
  }, [snapshot])

  return null
}
