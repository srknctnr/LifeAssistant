import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { AnimatedNumber } from '@/components/AnimatedNumber'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCreateTransaction,
  useDeleteTransaction,
  useExpenseItems,
  useIncomes,
  useTransactions,
} from '@/features/budget/hooks'
import {
  incomeStillToCome,
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  paceReport,
} from '@/features/budget/money'
import { usualAmounts } from '@/features/budget/usual-amounts'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney } from '@/lib/money'

export function MoneyToday({ onOther }: { onOther: () => void }) {
  const { session } = useAuth()
  const incomes = useIncomes()
  const expenses = useExpenseItems()
  const transactions = useTransactions()
  const create = useCreateTransaction()
  const remove = useDeleteTransaction()
  const [last, setLast] = useState<{ id: string; amount: number } | null>(null)

  const shell =
    'bg-ink-900 dark:bg-ink-800 mt-5 rounded-[1.75rem] p-5 text-white'

  if (incomes.isError || expenses.isError || transactions.isError) {
    return (
      <div className={shell}>
        <p className="font-semibold">Bütçen yüklenemedi</p>
        <button
          onClick={() => {
            void incomes.refetch()
            void expenses.refetch()
            void transactions.refetch()
          }}
          className="mt-3 min-h-11 rounded-full bg-white/15 px-4 text-sm font-semibold"
        >
          Tekrar dene
        </button>
      </div>
    )
  }
  if (incomes.isPending || expenses.isPending || transactions.isPending) {
    return <div className={`${shell} h-44 animate-pulse`} />
  }

  const report = paceReport({
    monthlyIncome: monthlyIncomeTotal(incomes.data),
    plannedExpense: monthlyExpenseTotal(expenses.data),
    transactions: transactions.data,
  })

  if (!incomes.data.length) {
    return (
      <Link to="/money" className={`${shell} block`}>
        <p className="font-display text-xl font-bold">
          Bugün ne harcayabileceğini söyleyeyim
        </p>
        <p className="mt-1 text-sm text-ink-200">
          Gelirini ve her ay çıkan giderlerini bir kez gir, yeter.
        </p>
      </Link>
    )
  }

  async function spend(amount: number) {
    if (!session) return
    try {
      const row = await create.mutateAsync({
        user_id: session.user.id,
        amount,
        spent_on: todayISO(),
      })
      setLast({ id: row.id, amount })
    } catch {
      // printed below
    }
  }

  const over = report.todayLeft < 0
  const coming = incomeStillToCome(incomes.data)
  const failure = create.error ?? remove.error
  return (
    <section aria-label="Bugünün parası" className={shell}>
      <Link to="/money" className="block">
        <p className="text-sm text-ink-200">
          {over ? 'Bugünün payını aştın' : 'Bugün rahatça harcayabilirsin'}
        </p>
        <AnimatedNumber
          className={`mt-0.5 block font-display text-[2.75rem] leading-none font-bold tracking-tight tabular-nums ${over ? 'text-amber-300' : ''}`}
          value={Math.abs(report.todayLeft)}
          format={(v) => formatMoney(Math.floor(v))}
        />
        <p className="mt-2 text-sm text-ink-200">
          {report.tomorrowRate === null
            ? 'Ayın son günü, kalan senin.'
            : `Yarından sonra günde ${formatMoney(Math.floor(report.tomorrowRate))}`}
        </p>
        {coming && (
          <p className="mt-1 text-sm text-amber-200">
            {formatMoney(coming.amount)} henüz yatmadı, ayın {coming.day}. günü
            gelecek.
          </p>
        )}
      </Link>
      <div className="mt-4 flex flex-wrap gap-2">
        {last ? (
          <>
            <p role="status" className="flex min-h-11 items-center text-sm">
              {formatMoney(last.amount)} yazıldı
            </p>
            <button
              disabled={remove.isPending}
              onClick={() =>
                remove.mutate(last.id, { onSuccess: () => setLast(null) })
              }
              className="flex min-h-11 items-center gap-1.5 rounded-full bg-white/15 px-4 text-sm font-semibold"
            >
              <Undo2 size={15} /> Geri al
            </button>
            <button
              onClick={() => setLast(null)}
              className="min-h-11 rounded-full px-3 text-sm font-semibold"
            >
              Tamam
            </button>
          </>
        ) : (
          <>
            {usualAmounts(transactions.data).map((amount) => (
              <button
                key={amount}
                disabled={create.isPending}
                onClick={() => void spend(amount)}
                aria-label={`${formatMoney(amount)} harcama yaz`}
                className="min-h-11 rounded-full bg-white/15 px-3 text-sm font-semibold tabular-nums disabled:opacity-50"
              >
                −{formatMoney(amount)}
              </button>
            ))}
            <button
              onClick={onOther}
              className="min-h-11 rounded-full bg-white px-3.5 text-sm font-semibold text-ink-900"
            >
              Başka
            </button>
          </>
        )}
      </div>
      {failure && (
        <p role="alert" className="mt-3 text-sm text-amber-300">
          {saveErrorMessage(failure)}
        </p>
      )}
    </section>
  )
}
