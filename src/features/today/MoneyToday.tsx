import { Undo2 } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { AnimatedNumber } from '@/components/AnimatedNumber'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCreateTransaction,
  useDeleteTransaction,
} from '@/features/budget/hooks'
import {
  incomeStillToCome,
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  paceReport,
} from '@/features/budget/money'
import { usualAmounts } from '@/features/budget/usual-amounts'
import { useMyShareMode } from '@/features/family/hooks'
import type { useScopedMoney } from '@/features/family/scope'
import { resolveFamilyVisibility } from '@/features/family/share-utils'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney } from '@/lib/money'

export function MoneyToday({
  money,
  onOther,
}: {
  money: ReturnType<typeof useScopedMoney>
  onOther: () => void
}) {
  const { session } = useAuth()
  const { group, incomes, expenses, transactions } = money
  const shareMode = useMyShareMode('budget')
  const create = useCreateTransaction()
  const remove = useDeleteTransaction()
  const [last, setLast] = useState<{ id: string; amount: number } | null>(null)

  const shell =
    'bg-ink-900 dark:bg-ink-800 mt-5 rounded-[1.75rem] p-5 text-white'

  if (money.error) {
    return (
      <div className={shell}>
        <p className="font-semibold">
          {group ? 'Aile bütçesi yüklenemedi' : 'Bütçen yüklenemedi'}
        </p>
        <button
          onClick={money.retry}
          className="mt-3 min-h-11 rounded-full bg-white/15 px-4 text-sm font-semibold"
        >
          Tekrar dene
        </button>
      </div>
    )
  }
  if (money.isPending) {
    return <div className={`${shell} h-44 animate-pulse`} />
  }

  const report = paceReport({
    monthlyIncome: monthlyIncomeTotal(incomes),
    plannedExpense: monthlyExpenseTotal(expenses),
    transactions,
  })

  if (group && !money.members.length) {
    return (
      <Link to="/money" className={`${shell} block`}>
        <p className="font-display text-xl font-bold">
          Aile bütçesi henüz açık değil
        </p>
        <p className="mt-1 text-sm text-ink-200">
          Para’dan kendininkini açarsan birlikte ne harcayabileceğinizi burada
          söylerim.
        </p>
      </Link>
    )
  }
  if (!incomes.length) {
    return (
      <Link to="/money" className={`${shell} block`}>
        <p className="font-display text-xl font-bold">
          {group
            ? 'Bugün birlikte ne harcayabileceğinizi söyleyeyim'
            : 'Bugün ne harcayabileceğini söyleyeyim'}
        </p>
        <p className="mt-1 text-sm text-ink-200">
          {group
            ? 'Geliri ve her ay çıkan giderleri bir kez girin, yeter.'
            : 'Gelirini ve her ay çıkan giderlerini bir kez gir, yeter.'}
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
        // written from the family's number, so the number has to see it
        is_family_visible: resolveFamilyVisibility(shareMode, group !== null),
      })
      setLast({ id: row.id, amount })
    } catch {
      // printed below
    }
  }

  const over = report.todayLeft < 0
  const coming = incomeStillToCome(incomes)
  const failure = create.error ?? remove.error
  return (
    <section aria-label="Bugünün parası" className={shell}>
      <Link to="/money" className="block">
        <p className="text-sm text-ink-200">
          {group
            ? over
              ? 'Bugünün payını birlikte aştınız'
              : 'Bugün birlikte harcayabilirsiniz'
            : over
              ? 'Bugünün payını aştın'
              : 'Bugün rahatça harcayabilirsin'}
        </p>
        <AnimatedNumber
          className={`mt-0.5 block font-display text-[2.75rem] leading-none font-bold tracking-tight tabular-nums ${over ? 'text-amber-300' : ''}`}
          value={Math.abs(report.todayLeft)}
          format={(v) => formatMoney(Math.floor(v))}
        />
        <p className="mt-2 text-sm text-ink-200">
          {report.tomorrowRate === null
            ? group
              ? 'Ayın son günü, kalan sizin.'
              : 'Ayın son günü, kalan senin.'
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
            {usualAmounts(
              // my habits, whoever's budget is showing
              transactions.filter((t) => t.ownerIsSelf ?? true),
            ).map((amount) => (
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
