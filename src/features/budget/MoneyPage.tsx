import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { AnimatedNumber } from '@/components/AnimatedNumber'
import { EmptyState } from '@/components/EmptyState'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Section } from '@/components/Section'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass, pillAccent } from '@/components/styles'
import { PageTitle } from '@/components/ui'
import type { ExpenseItem, Income, Transaction } from '@/features/budget/api'
import { CategoryBreakdown } from '@/features/budget/CategoryBreakdown'
import { ExpenseForm } from '@/features/budget/ExpenseForm'
import {
  useDeleteTransaction,
  useEndBudgetLine,
  useExpenseItems,
  useIncomes,
  useTransactions,
} from '@/features/budget/hooks'
import { IncomeForm } from '@/features/budget/IncomeForm'
import {
  asOf,
  existedIn,
  incomeStillToCome,
  monthlyEquivalent,
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  monthSpendTotal,
  PERIOD_LABELS,
} from '@/features/budget/money'
import { MonthlyTrend } from '@/features/budget/MonthlyTrend'
import { PaceCard } from '@/features/budget/PaceCard'
import { SplitBar } from '@/features/budget/SplitBar'
import { TransactionForm } from '@/features/budget/TransactionForm'
import { MonthReportCard } from '@/features/dashboard/MonthReportCard'
import { shiftMonth } from '@/features/purchases/plan'
import { formatDate, todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney } from '@/lib/money'

const monthName = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
})
const onlyMonth = new Intl.DateTimeFormat('tr-TR', { month: 'long' })

// Where a spend added while browsing another month should land by default
function lastDayOf(anchor: Date): string {
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0)
  return `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, '0')}-${String(end.getDate()).padStart(2, '0')}`
}

type Open =
  | { kind: 'income'; row?: Income }
  | { kind: 'expense'; row?: ExpenseItem }
  | { kind: 'spend'; row?: Transaction }
  | null

export function MoneyPage() {
  const incomes = useIncomes()
  const expenses = useExpenseItems()
  const transactions = useTransactions()
  const resume = useEndBudgetLine()
  const [open, setOpen] = useState<Open>(null)
  const [showAll, setShowAll] = useState(false)

  // One anchor for the whole page. The arrows above and the strip below both
  // move it; neither keeps a month of its own, so they cannot disagree.
  const currentKey = todayISO().slice(0, 7)
  const [month, setMonth] = useState(currentKey)
  const status =
    month === currentKey ? 'current' : month < currentKey ? 'past' : 'future'
  const anchor = new Date(
    Number(month.slice(0, 4)),
    Number(month.slice(5, 7)) - 1,
    1,
  )
  const close = () => setOpen(null)

  const queries = [incomes, expenses, transactions]
  const failed = queries.find((q) => q.isError)
  const isLoading = queries.some((q) => q.isPending)

  const income = monthlyIncomeTotal(incomes.data ?? [], anchor)
  const planned = monthlyExpenseTotal(expenses.data ?? [], anchor)
  const aside = monthlyExpenseTotal(
    (expenses.data ?? []).filter((e) => e.source === 'savings_goal'),
    anchor,
  )
  const spent = monthSpendTotal(transactions.data ?? [], anchor)
  const remaining = income - planned - spent
  const pending =
    status === 'current' ? incomeStillToCome(incomes.data ?? []) : null

  // the lines that were true in this month, saying what they said then
  const incomeRows = (incomes.data ?? []).filter((i) => {
    const { income_date } = asOf(i, month)
    return income_date ? income_date.startsWith(month) : existedIn(i, month)
  })
  const expenseRows = (expenses.data ?? []).filter((e) => {
    const then = asOf(e, month)
    return then.period === 'once'
      ? then.expense_date?.startsWith(month)
      : existedIn(e, month)
  })
  // one tap ends a line, so one tap has to bring it back
  const endedNow = (row: { ended_on: string | null }) =>
    status === 'current' && row.ended_on?.slice(0, 7) === month
  const ended = [
    ...(incomes.data ?? [])
      .filter(endedNow)
      .map((row) => ({ table: 'incomes' as const, row })),
    ...(expenses.data ?? [])
      .filter((row) => endedNow(row) && row.source === 'manual')
      .map((row) => ({ table: 'expense_items' as const, row })),
  ]
  const spends = (transactions.data ?? []).filter((t) =>
    t.spent_on.startsWith(month),
  )
  // A past month is a record. Editing from there would change today's row
  // while showing last year's number.
  const editable = status !== 'past'
  // A one-off lives in this month and nowhere else, so this is the only
  // place its amount can be put right.
  const isOneOff = (date: string | null) => date?.startsWith(month) ?? false

  return (
    <PageTransition>
      <PageTitle
        action={
          <div className="flex items-center">
            <button
              onClick={() => setMonth(shiftMonth(month, -1))}
              aria-label="Önceki ay"
              className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-white dark:hover:bg-ink-900"
            >
              <ChevronLeft size={20} />
            </button>
            <button
              onClick={() => setMonth(currentKey)}
              className="min-h-11 text-sm font-semibold"
            >
              {monthName.format(anchor)}
            </button>
            <button
              onClick={() => setMonth(shiftMonth(month, 1))}
              aria-label="Sonraki ay"
              className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-white dark:hover:bg-ink-900"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        }
      >
        Para
      </PageTitle>

      {failed ? (
        <div className="mt-5">
          <LoadFailure
            what="Bütçe"
            error={failed.error}
            onRetry={() => queries.forEach((q) => void q.refetch())}
          />
        </div>
      ) : isLoading ? (
        <div className="mt-5">
          <SkeletonRows count={4} />
        </div>
      ) : (
        <>
          <section className={`${cardClass} mt-5`}>
            <p className="text-sm text-ink-500">
              {status === 'current'
                ? 'Ay sonuna kadar elinde kalan'
                : status === 'past'
                  ? 'Ay sonunda kalan'
                  : 'Bu ayın planından kalan'}
            </p>
            <AnimatedNumber
              className={`mt-1 block font-display text-4xl font-bold tracking-tight tabular-nums ${
                remaining < 0 ? 'text-red-600 dark:text-red-400' : ''
              }`}
              value={remaining}
              format={(v) => formatMoney(Math.round(v))}
            />
            <SplitBar
              parts={[
                [
                  'Düzenli gider',
                  planned - aside,
                  'bg-ink-800 dark:bg-ink-200',
                ],
                ['Büyük alımlara', aside, 'bg-brand-500'],
                ['Harcanan', spent, 'bg-amber-600'],
                ['Kalan', Math.max(0, remaining), 'bg-ink-200 dark:bg-ink-700'],
              ]}
            />
            {pending && (
              <p className="mt-4 text-sm text-amber-800 dark:text-amber-300">
                Bunun {formatMoney(pending.amount)} kadarı henüz hesabında
                değil, ayın {pending.day}. günü yatacak.
              </p>
            )}
            {status === 'past' && income > 0 && (
              <p className="mt-4 text-sm text-ink-500">
                {remaining >= 0
                  ? 'Bütçenin içinde kaldın.'
                  : `Bütçeyi ${formatMoney(-remaining)} aştın.`}
              </p>
            )}
          </section>

          {status === 'current' && <MonthReportCard />}
          {status === 'current' && (
            <PaceCard
              monthlyIncome={income}
              plannedExpense={planned}
              transactions={transactions.data ?? []}
            />
          )}

          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
            <Ledger
              title="Gelir"
              total={income}
              empty="Maaşını ve diğer gelirlerini ekle; gerisini ben hesaplarım."
              onAdd={editable ? () => setOpen({ kind: 'income' }) : undefined}
            >
              {incomeRows.map((row) => {
                const then = asOf(row, month)
                return (
                  <Row
                    key={row.id}
                    name={row.name}
                    meta={
                      then.income_date
                        ? `Tek seferlik, ${formatDate(then.income_date)}`
                        : `Her ayın ${row.salary_day}. günü`
                    }
                    amount={formatMoney(then.amount, row.currency)}
                    onClick={
                      editable || isOneOff(row.income_date)
                        ? () => setOpen({ kind: 'income', row })
                        : undefined
                    }
                  />
                )
              })}
            </Ledger>

            <Ledger
              title="Gider"
              total={planned}
              empty="Kira, aidat, faturalar, abonelikler… Her ay çıkanları ekle."
              onAdd={editable ? () => setOpen({ kind: 'expense' }) : undefined}
            >
              {expenseRows.map((row) => {
                const then = asOf(row, month)
                const goal = row.source === 'savings_goal'
                const meta = [
                  goal
                    ? 'Büyük alıma ayrılıyor'
                    : then.period === 'once' && then.expense_date
                      ? `Tek seferlik, ${formatDate(then.expense_date)}`
                      : then.period === 'monthly'
                        ? 'Aylık'
                        : `${PERIOD_LABELS[then.period]}, ayda ${formatMoney(Math.round(monthlyEquivalent(then.amount, then.period)))}`,
                  row.category,
                  then.is_active ? null : 'duraklatıldı',
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <Row
                    key={row.id}
                    name={row.name}
                    meta={meta}
                    amount={formatMoney(then.amount, row.currency)}
                    dim={!then.is_active}
                    to={goal ? '/lists?tab=buyuk' : undefined}
                    onClick={
                      (editable || isOneOff(row.expense_date)) && !goal
                        ? () => setOpen({ kind: 'expense', row })
                        : undefined
                    }
                  />
                )
              })}
            </Ledger>
          </div>
          {!editable && (
            <p className="mt-3 px-1 text-sm text-ink-500">
              Geçmiş ay, o günkü tutarlarla duruyor. Her ay tekrar eden bir
              tutar baştan beri yanlışsa içinde bulunduğun aydan
              düzeltebilirsin.
            </p>
          )}

          {ended.length > 0 && (
            <Section title="Bu ay bitenler">
              <ul className="divide-y divide-ink-100 rounded-3xl bg-white px-5 dark:divide-ink-800 dark:bg-ink-900">
                {ended.map(({ table, row }) => (
                  <li
                    key={row.id}
                    className="flex min-h-14 items-center justify-between gap-3"
                  >
                    <span className="truncate text-ink-500">{row.name}</span>
                    <button
                      onClick={() =>
                        resume.mutate({ table, id: row.id, ended: false })
                      }
                      disabled={resume.isPending}
                      className={pillAccent}
                    >
                      Geri al
                    </button>
                  </li>
                ))}
              </ul>
              {resume.error && (
                <p
                  role="alert"
                  className="mt-2 px-1 text-sm text-red-600 dark:text-red-400"
                >
                  {saveErrorMessage(resume.error)}
                </p>
              )}
            </Section>
          )}

          <Ledger
            title={`Harcamalar, ${onlyMonth.format(anchor)}`}
            total={spent}
            empty={
              status === 'current'
                ? 'Bu ay henüz harcama girmedin.'
                : 'Bu ayda kayıtlı harcama yok.'
            }
            onAdd={() => setOpen({ kind: 'spend' })}
          >
            {(showAll ? spends : spends.slice(0, 6)).map((row) => (
              <Row
                key={row.id}
                name={row.note || row.category || 'Harcama'}
                meta={[formatDate(row.spent_on), row.note ? row.category : null]
                  .filter(Boolean)
                  .join(' · ')}
                amount={formatMoney(row.amount, row.currency)}
                onClick={() => setOpen({ kind: 'spend', row })}
              />
            ))}
          </Ledger>
          {spends.length > 6 && (
            <button
              onClick={() => setShowAll((v) => !v)}
              className={`${pillAccent} mt-3 w-full`}
            >
              {showAll ? 'Daha az göster' : `Tümünü göster (${spends.length})`}
            </button>
          )}

          <CategoryBreakdown
            isCurrentMonth={status === 'current'}
            transactions={transactions.data ?? []}
            expenses={expenses.data ?? []}
            month={anchor}
          />

          <MonthlyTrend
            incomes={incomes.data ?? []}
            expenses={expenses.data ?? []}
            transactions={transactions.data ?? []}
            currentKey={currentKey}
            value={month}
            onChange={setMonth}
          />
        </>
      )}

      <Sheet
        open={open?.kind === 'income'}
        onClose={close}
        title={open?.row ? 'Geliri düzenle' : 'Gelir ekle'}
      >
        {open?.kind === 'income' && (
          <IncomeForm income={open.row} onDone={close} />
        )}
      </Sheet>
      <Sheet
        open={open?.kind === 'expense'}
        onClose={close}
        title={open?.row ? 'Gideri düzenle' : 'Gider ekle'}
      >
        {open?.kind === 'expense' && (
          <ExpenseForm item={open.row} onDone={close} />
        )}
      </Sheet>
      <Sheet
        open={open?.kind === 'spend'}
        onClose={close}
        title={open?.row ? 'Harcamayı düzenle' : 'Harcama gir'}
      >
        {open?.kind === 'spend' && (
          <>
            <TransactionForm
              transaction={open.row}
              defaultSpentOn={
                status === 'current' ? undefined : lastDayOf(anchor)
              }
              onDone={close}
            />
            {open.row && <DeleteSpend id={open.row.id} onDone={close} />}
          </>
        )}
      </Sheet>
    </PageTransition>
  )
}

function DeleteSpend({ id, onDone }: { id: string; onDone: () => void }) {
  const remove = useDeleteTransaction()
  return (
    <button
      disabled={remove.isPending}
      onClick={() => remove.mutate(id, { onSuccess: onDone })}
      className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-red-600 dark:text-red-400"
    >
      {remove.isError ? 'Silinemedi, tekrar dene' : 'Harcamayı sil'}
    </button>
  )
}

function Ledger({
  title,
  total,
  empty,
  onAdd,
  children,
}: {
  title: string
  total: number
  empty: string
  onAdd?: () => void
  children: React.ReactNode[]
}) {
  return (
    <Section
      title={title}
      aside={
        <span className="flex items-center gap-2">
          <span className="font-semibold tabular-nums">
            {formatMoney(Math.round(total))}
          </span>
          {onAdd && (
            <button
              onClick={onAdd}
              aria-label={`${title} ekle`}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
            >
              <Plus size={19} strokeWidth={2.4} />
            </button>
          )}
        </span>
      }
    >
      {children.length === 0 ? (
        <EmptyState text={empty} />
      ) : (
        <ul className="divide-y divide-ink-100 rounded-3xl bg-white px-5 dark:divide-ink-800 dark:bg-ink-900">
          <AnimatePresence initial={false}>{children}</AnimatePresence>
        </ul>
      )}
    </Section>
  )
}

function Row({
  name,
  meta,
  amount,
  dim,
  to,
  onClick,
}: {
  name: string
  meta: string
  amount: string
  dim?: boolean
  to?: string
  onClick?: () => void
}) {
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{name}</span>
        <span className="block truncate text-[13px] text-ink-500">{meta}</span>
      </span>
      <span className="font-semibold tabular-nums">{amount}</span>
    </>
  )
  const className = 'flex min-h-14 w-full items-center gap-3 py-2.5 text-left'
  return (
    <motion.li layout exit={{ opacity: 0 }} className={dim ? 'opacity-55' : ''}>
      {to ? (
        <Link to={to} className={className}>
          {body}
        </Link>
      ) : onClick ? (
        <button onClick={onClick} className={className}>
          {body}
        </button>
      ) : (
        <div className={className}>{body}</div>
      )}
    </motion.li>
  )
}
