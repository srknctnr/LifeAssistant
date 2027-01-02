import {
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  paceReport,
} from '@/features/budget/money'
import { addDays } from '@/features/calendar/week-math'
import { buildShoppingList } from '@/features/market/shopping'
import { agendaFor, type AgendaSources } from '@/features/today/agenda'
import { named } from '@/features/today/brief'
import { toISODate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

export interface WidgetDay {
  date: string
  money: string | null
  label: string
  over: boolean
  items: { time: string; title: string }[]
}

export interface WidgetSnapshot {
  version: 1
  days: WidgetDay[]
  market: { open: number; names: string[] }
  purchase: {
    name: string
    percent: number
    saved: string
    line: string
    path: string
  } | null
}

const DAYS = 8

type MoneyInput = {
  incomes: Parameters<typeof monthlyIncomeTotal>[0]
  expenses: Parameters<typeof monthlyExpenseTotal>[0]
  transactions: Parameters<typeof paceReport>[0]['transactions']
}

export interface WidgetPurchase {
  id: string
  name: string
  target: number
  saved: number
  monthly: number
  currency: string
}

/**
 * Everything the home screen will need for the coming week, worked out now.
 *
 * A widget redraws itself while the app is shut, with no session and no
 * network. So it is handed finished sentences for each of the next days and
 * only has to pick today's. Future days assume nothing else is spent, which
 * is what "günde şu kadar" means anyway; opening the app corrects them.
 */
export function buildSnapshot(input: {
  now: Date
  agenda: AgendaSources
  money: MoneyInput
  shopping: Parameters<typeof buildShoppingList>[0]
  purchases: WidgetPurchase[]
}): WidgetSnapshot {
  const { now, agenda, money, purchases } = input
  const today = toISODate(now)

  const days = Array.from({ length: DAYS }, (_, i): WidgetDay => {
    const day = addDays(now, i)
    const date = toISODate(day)
    const income = monthlyIncomeTotal(money.incomes, day)
    const left = paceReport({
      monthlyIncome: income,
      plannedExpense: monthlyExpenseTotal(money.expenses, day),
      transactions: money.transactions,
      today: day,
    }).todayLeft
    return {
      date,
      money: income > 0 ? formatMoney(Math.floor(Math.abs(left))) : null,
      label: left < 0 ? 'Bugünün payını aştın' : 'Bugün harcayabilirsin',
      over: income > 0 && left < 0,
      items: agendaFor(date, agenda).map((e) => ({
        time: e.time ?? (e.kind === 'meal' ? 'Akşam' : 'Gün'),
        title: named(e),
      })),
    }
  })

  const list = buildShoppingList(input.shopping, agenda.meals, today)
  const names = list.groups
    .flatMap((g) => g.lines)
    .filter((l) => !l.done)
    .map((l) => l.name)

  // the one you are closest to having
  const nearest = [...purchases]
    .filter((p) => p.target > 0)
    .sort((a, b) => b.saved / b.target - a.saved / a.target)[0]

  return {
    version: 1,
    days,
    market: { open: list.open, names: names.slice(0, 8) },
    purchase: nearest
      ? {
          name: nearest.name,
          percent: Math.min(
            100,
            Math.floor((nearest.saved / nearest.target) * 100),
          ),
          saved: `${formatMoney(nearest.saved, nearest.currency)} / ${formatMoney(nearest.target, nearest.currency)}`,
          line:
            nearest.saved >= nearest.target
              ? 'Parası hazır'
              : `Ayda ${formatMoney(nearest.monthly, nearest.currency)}`,
          path: `/lists/urun/${nearest.id}`,
        }
      : null,
  }
}
