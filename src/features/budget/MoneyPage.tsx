import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { AnimatedNumber } from '@/components/AnimatedNumber'
import { EmptyState } from '@/components/EmptyState'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Section } from '@/components/Section'
import { Sheet } from '@/components/Sheet'
import { Segmented } from '@/components/Segmented'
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
import { installmentIn, installmentsOf } from '@/features/budget/installments'
import { IncomeForm } from '@/features/budget/IncomeForm'
import {
  asOf,
  existedIn,
  expenseAmountIn,
  incomeStillToCome,
  isExpenseIn,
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
import type { BudgetOwner } from '@/features/budget/useRowAudience'
import { MonthReportCard } from '@/features/dashboard/MonthReportCard'
import { moduleMembers, type Owned } from '@/features/family/family-money'
import { JointBudgetCard } from '@/features/family/JointBudgetCard'
import { useMoneyView } from '@/features/family/money-view'
import { jointStatus } from '@/features/family/share-utils'
import { useFamilyMoney } from '@/features/family/space-data'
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

// A row without an owner is mine: my own budget has no reason to say so.
type Line<T> = T & Partial<Owned>

export function MoneyPage() {
  const myIncomes = useIncomes()
  const myExpenses = useExpenseItems()
  const myTransactions = useTransactions()
  const view = useMoneyView()
  const { group } = view
  const members = group
    ? moduleMembers(group.members, group.shares, 'budget', view.userId)
    : []
  const family = useFamilyMoney(members)

  // One page, two sources. Everything below reads these three lists and never
  // asks which budget it is in, so the group's totals follow the same rules.
  const incomes: Line<Income>[] = group
    ? family.incomes
    : (myIncomes.data ?? [])
  const expenses: Line<ExpenseItem>[] = group
    ? family.expenses
    : (myExpenses.data ?? [])
  const transactions: Line<Transaction>[] = group
    ? family.transactions
    : (myTransactions.data ?? [])
  // Mine counts only if the group sees my rows; a line I add to a budget I
  // have not opened would not appear on the page I added it from.
  const owners: BudgetOwner[] | undefined = group
    ? members.filter((m) => m.canEdit && m.level !== 'summary')
    : undefined
  const canAdd = !owners || owners.length > 0
  const who = (row: Line<unknown>) =>
    group ? (row.ownerIsSelf ? 'Sen' : row.ownerName) : null
  const mayEdit = (row: Line<unknown>) => row.canEdit ?? true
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

  const mine = [myIncomes, myExpenses, myTransactions]
  const failure =
    view.failed ??
    (group ? family.error : (mine.find((q) => q.isError)?.error ?? null))
  const isLoading =
    view.settling || (group ? family.isPending : mine.some((q) => q.isPending))
  function retry() {
    if (view.failed) view.retry()
    else if (group) family.retry()
    else mine.forEach((q) => void q.refetch())
  }

  const income = monthlyIncomeTotal(incomes, anchor)
  const planned = monthlyExpenseTotal(expenses, anchor)
  const aside = monthlyExpenseTotal(
    expenses.filter((e) => e.source === 'savings_goal'),
    anchor,
  )
  const spent = monthSpendTotal(transactions, anchor)
  const remaining = income - planned - spent
  const pending = status === 'current' ? incomeStillToCome(incomes) : null

  // the lines that were true in this month, saying what they said then
  const incomeRows = incomes.filter((i) => {
    const { income_date } = asOf(i, month)
    return income_date ? income_date.startsWith(month) : existedIn(i, month)
  })
  const expenseRows = expenses.filter((e) => isExpenseIn(e, month))
  // what is still owed on them after this month, and until when
  const owed = expenseRows
    .map((e) => installmentIn(asOf(e, month), month))
    .filter((s) => s !== null && s.left > 0)
    .reduce(
      (sum, s) => ({
        left: sum.left + s!.left,
        last: s!.last > sum.last ? s!.last : sum.last,
      }),
      { left: 0, last: '' },
    )
  // one tap ends a line, so one tap has to bring it back
  const endedNow = (row: Line<{ ended_on: string | null }>) =>
    status === 'current' && mayEdit(row) && row.ended_on?.slice(0, 7) === month
  const ended = [
    ...incomes
      .filter(endedNow)
      .map((row) => ({ table: 'incomes' as const, row })),
    ...expenses
      .filter((row) => endedNow(row) && row.source === 'manual')
      .map((row) => ({ table: 'expense_items' as const, row })),
  ]
  const spends = transactions.filter((t) => t.spent_on.startsWith(month))
  // A past month is a record. Editing from there would change today's row
  // while showing last year's number.
  const editable = status !== 'past'
  const myBudgetOpen =
    jointStatus(group?.shares.find((s) => s.user_id === view.userId)) ===
    'joint'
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

      {view.groups.length > 0 && (
        <div className="mt-4">
          <Segmented
            options={[
              { value: 'me', label: 'Benim' },
              ...view.groups.map((g) => ({
                value: g.family.id,
                label: g.family.name,
              })),
            ]}
            value={group?.family.id ?? 'me'}
            onChange={(next) => view.choose(next === 'me' ? null : next)}
          />
        </div>
      )}

      {failure ? (
        <div className="mt-5">
          <LoadFailure what="Bütçe" error={failure} onRetry={retry} />
        </div>
      ) : isLoading ? (
        <div className="mt-5">
          <SkeletonRows count={4} />
        </div>
      ) : group && members.length === 0 ? (
        <JointBudgetCard group={group} userId={view.userId!} />
      ) : (
        <>
          <section className={`${cardClass} mt-5`}>
            <p className="text-sm text-ink-500">
              {status === 'current'
                ? group
                  ? 'Ay sonuna kadar birlikte kalan'
                  : 'Ay sonuna kadar elinde kalan'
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
                {group
                  ? `Bunun ${formatMoney(pending.amount)} kadarı henüz yatmadı, ilki ayın ${pending.day}. günü gelecek.`
                  : `Bunun ${formatMoney(pending.amount)} kadarı henüz hesabında değil, ayın ${pending.day}. günü yatacak.`}
              </p>
            )}
            {status === 'past' && income > 0 && (
              <p className="mt-4 text-sm text-ink-500">
                {remaining >= 0
                  ? group
                    ? 'Bütçenin içinde kaldınız.'
                    : 'Bütçenin içinde kaldın.'
                  : `Bütçeyi ${formatMoney(-remaining)} ${group ? 'aştınız' : 'aştın'}.`}
              </p>
            )}
          </section>

          {group && !myBudgetOpen && (
            <JointBudgetCard group={group} userId={view.userId!} />
          )}
          {status === 'current' && !group && <MonthReportCard />}
          {status === 'current' && (
            <PaceCard
              monthlyIncome={income}
              plannedExpense={planned}
              transactions={transactions}
            />
          )}

          <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-6">
            <Ledger
              title="Gelir"
              total={income}
              empty="Maaşını ve diğer gelirlerini ekle; gerisini ben hesaplarım."
              onAdd={
                editable && canAdd
                  ? () => setOpen({ kind: 'income' })
                  : undefined
              }
            >
              {incomeRows.map((row) => {
                const then = asOf(row, month)
                return (
                  <Row
                    key={row.id}
                    name={row.name}
                    meta={[
                      who(row),
                      then.income_date
                        ? `Tek seferlik, ${formatDate(then.income_date)}`
                        : `Her ayın ${row.salary_day}. günü`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    amount={formatMoney(then.amount, row.currency)}
                    onClick={
                      (editable || isOneOff(row.income_date)) && mayEdit(row)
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
              onAdd={
                editable && canAdd
                  ? () => setOpen({ kind: 'expense' })
                  : undefined
              }
            >
              {expenseRows.map((row) => {
                const then = asOf(row, month)
                const goal = row.source === 'savings_goal'
                const paying = installmentIn(then, month)
                const meta = [
                  who(row),
                  goal
                    ? 'Büyük alıma ayrılıyor'
                    : paying
                      ? `${paying.number}/${paying.count}. taksit`
                      : then.period === 'once' && then.expense_date
                        ? `Tek seferlik, ${formatDate(then.expense_date)}`
                        : then.period === 'monthly'
                          ? 'Aylık'
                          : `${PERIOD_LABELS[then.period]}, ayda ${formatMoney(Math.round(monthlyEquivalent(then.amount, then.period)))}`,
                  // the row is one line wide and what is left matters more
                  paying
                    ? paying.left > 0
                      ? `${formatMoney(paying.left, row.currency)} kalıyor`
                      : 'son taksit'
                    : row.category,
                  then.is_active ? null : 'duraklatıldı',
                ]
                  .filter(Boolean)
                  .join(' · ')
                return (
                  <Row
                    key={row.id}
                    name={row.name}
                    meta={meta}
                    amount={formatMoney(
                      expenseAmountIn(row, month),
                      row.currency,
                    )}
                    dim={!then.is_active}
                    to={
                      goal && (row.ownerIsSelf ?? true)
                        ? '/lists?tab=buyuk'
                        : undefined
                    }
                    onClick={
                      (editable ||
                        isOneOff(row.expense_date) ||
                        installmentsOf(row)) &&
                      !goal &&
                      mayEdit(row)
                        ? () => setOpen({ kind: 'expense', row })
                        : undefined
                    }
                  />
                )
              })}
            </Ledger>
          </div>
          {owed.left > 0 && (
            <p className="mt-3 px-1 text-sm text-pretty text-ink-500">
              Taksit ve borçlardan bu aydan sonra{' '}
              <span className="font-semibold text-ink-800 tabular-nums dark:text-ink-200">
                {formatMoney(owed.left)}
              </span>{' '}
              kalıyor, sonuncusu{' '}
              {monthName.format(new Date(`${owed.last}T12:00:00`))}.
            </p>
          )}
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
            onAdd={canAdd ? () => setOpen({ kind: 'spend' }) : undefined}
          >
            {(showAll ? spends : spends.slice(0, 6)).map((row) => (
              <Row
                key={row.id}
                name={row.note || row.category || 'Harcama'}
                meta={[
                  who(row),
                  formatDate(row.spent_on),
                  row.note ? row.category : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                amount={formatMoney(row.amount, row.currency)}
                onClick={
                  mayEdit(row)
                    ? () => setOpen({ kind: 'spend', row })
                    : undefined
                }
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
            transactions={transactions}
            expenses={expenses}
            month={anchor}
          />

          <MonthlyTrend
            incomes={incomes}
            expenses={expenses}
            transactions={transactions}
            currentKey={currentKey}
            value={month}
            onChange={setMonth}
          />
          {group && myBudgetOpen && (
            <JointBudgetCard group={group} userId={view.userId!} />
          )}
          {!group && view.groups.length === 0 && (
            <Link
              to="/family"
              className="mt-6 flex min-h-11 items-center justify-center text-center text-sm font-semibold text-brand-700 dark:text-brand-300"
            >
              Bütçeyi biriyle birlikte yönet
            </Link>
          )}
        </>
      )}

      <Sheet
        open={open?.kind === 'income'}
        onClose={close}
        title={open?.row ? 'Geliri düzenle' : 'Gelir ekle'}
      >
        {open?.kind === 'income' && (
          <IncomeForm income={open.row} owners={owners} onDone={close} />
        )}
      </Sheet>
      <Sheet
        open={open?.kind === 'expense'}
        onClose={close}
        title={open?.row ? 'Gideri düzenle' : 'Gider ekle'}
      >
        {open?.kind === 'expense' && (
          <ExpenseForm item={open.row} owners={owners} onDone={close} />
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
              owners={owners}
              defaultSpentOn={
                status === 'current' ? undefined : lastDayOf(anchor)
              }
              onDone={close}
            />
            {open.row && <DeleteSpend spend={open.row} onDone={close} />}
          </>
        )}
      </Sheet>
    </PageTransition>
  )
}

function DeleteSpend({
  spend,
  onDone,
}: {
  spend: Transaction
  onDone: () => void
}) {
  const remove = useDeleteTransaction()
  return (
    <button
      disabled={remove.isPending}
      onClick={async () => {
        const name = spend.note || spend.category || 'harcama'
        const gone = await askDelete({
          title: `${formatMoney(spend.amount, spend.currency)}, ${name} silinsin mi?`,
          run: () => remove.mutateAsync(spend.id),
        })
        if (gone) onDone()
      }}
      className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-red-600 dark:text-red-400"
    >
      Harcamayı sil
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
