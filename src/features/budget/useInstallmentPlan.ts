import { useState } from 'react'

import {
  fillPlan,
  installmentsOf,
  isEvenPlan,
  MAX_MONTHS,
  paymentDate,
} from '@/features/budget/installments'
import { todayISO } from '@/lib/dates'
import { parseAmountInput } from '@/lib/money'

export type PlanMode = 'even' | 'varied'

const text = (amount: number) => String(amount).replace('.', ',')

// A month can owe nothing (a payment holiday), which is not a valid price
// anywhere else, so "0" is read here and not in parseAmountInput.
function readMonth(raw: string): number | null | undefined {
  if (!raw.trim()) return null
  if (/^0+([.,]0{1,2})?$/.test(raw.trim())) return 0
  return parseAmountInput(raw) ?? undefined
}

/**
 * What the instalment fields hold, and the plan they add up to.
 *
 * Only what was typed is kept. Months left blank are worked out on every
 * read, so changing the total or the count never leaves a stale share behind.
 */
export function useInstallmentPlan(
  row?: {
    amount: number
    expense_date: string | null
    installments?: unknown
  },
  start?: { total?: number },
) {
  const before = row ? installmentsOf(row) : null
  const [total, setTotal] = useState(
    // a monthly line's amount is one month's, not the price of anything
    row?.expense_date
      ? text(row.amount)
      : start?.total
        ? text(start.total)
        : '',
  )
  const [count, setCount] = useState(before ? String(before.length) : '')
  const [first, setFirst] = useState(row?.expense_date ?? todayISO())
  const [mode, setMode] = useState<PlanMode>(
    before && !isEvenPlan(row!.amount, before) ? 'varied' : 'even',
  )
  const [typed, setTyped] = useState<string[]>(() => {
    if (!before) return []
    // An even plan opens with its past months held: making one coming month
    // different should move the other coming months, not the ones paid.
    const even = isEvenPlan(row!.amount, before)
    const month = todayISO().slice(0, 7)
    return before.map((amount, i) =>
      even && paymentDate(row!.expense_date!, i).slice(0, 7) >= month
        ? ''
        : text(amount),
    )
  })

  const price = parseAmountInput(total)
  const months = /^\d{1,3}$/.test(count.trim()) ? Number(count) : 0
  const validCount = months >= 2 && months <= MAX_MONTHS
  const own = typed.map(readMonth)
  const plan =
    price && validCount
      ? fillPlan(
          price,
          months,
          mode === 'even' ? [] : own.map((a) => a ?? null),
        )
      : null
  const unreadable =
    mode === 'varied' &&
    own.slice(0, months).findIndex((a) => a === undefined) + 1
  const sum = plan && price ? price - plan.gap : 0

  const problem = !price
    ? 'Toplam tutarı yaz (örn. 24.000).'
    : !validCount
      ? `Kaç ay ödeneceğini yaz (2 ile ${MAX_MONTHS} arası).`
      : !first
        ? 'İlk ödemenin gününü seç.'
        : unreadable
          ? `${unreadable}. ayın tutarını anlayamadım.`
          : plan!.gap !== 0
            ? 'Ayların toplamı, toplam tutarı tutmuyor.'
            : null

  return {
    total,
    setTotal,
    count,
    setCount,
    first,
    setFirst,
    mode,
    setMode,
    typed,
    setMonth: (index: number, value: string) =>
      setTyped((all) =>
        Array.from(
          { length: Math.max(all.length, index + 1) },
          (_, i) => (i === index ? value : all[i]) ?? '',
        ),
      ),
    plan,
    /** what the months add up to, for when that is not the total */
    sum: Math.round(sum * 100) / 100,
    /** the payments already behind us would be recalculated by an even split */
    rewritesPast:
      mode === 'even' &&
      !!before &&
      !!plan &&
      row!.expense_date!.slice(0, 7) < todayISO().slice(0, 7) &&
      before.some((a, i) => a !== plan.amounts[i]),
    problem,
    /** the columns to write, once there is no problem left */
    values: () => ({
      amount: price!,
      period: 'once' as const,
      expense_date: first,
      installments: plan!.amounts,
    }),
  }
}

export type InstallmentPlan = ReturnType<typeof useInstallmentPlan>
