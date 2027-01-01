import { useEffect, useRef } from 'react'

import {
  useExpenseItems,
  useIncomes,
  useTransactions,
} from '@/features/budget/hooks'
import { addDays } from '@/features/calendar/week-math'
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
  const incomes = useIncomes()
  const expenses = useExpenseItems()
  const transactions = useTransactions()
  const shopping = useShoppingItems()
  const goals = useGoals()
  const { contributions, savedFor } = useSaved()
  const sent = useRef('')

  // all or nothing: half-loaded data would put a wrong number on the home
  // screen and leave it there until the app is next opened
  const ready =
    agenda.events.isSuccess &&
    agenda.meals.isSuccess &&
    [incomes, expenses, transactions, shopping, goals, contributions].every(
      (q) => q.isSuccess,
    )
  const snapshot = ready
    ? JSON.stringify(
        buildSnapshot({
          now: new Date(),
          agenda: agenda.sources,
          money: {
            incomes: incomes.data ?? [],
            expenses: expenses.data ?? [],
            transactions: transactions.data ?? [],
          },
          shopping: shopping.data ?? [],
          purchases: (goals.data ?? [])
            .filter((g) => g.status === 'active')
            .map((g) => ({
              id: g.wishlist_item_id,
              name: g.wishlist_items?.name ?? 'Hedefin',
              target: g.target_amount,
              saved: savedFor(g.id),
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
