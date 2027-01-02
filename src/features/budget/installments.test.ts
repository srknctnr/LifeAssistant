import { describe, expect, it } from 'vitest'

import {
  fillPlan,
  installmentIn,
  isEvenPlan,
  paymentDate,
} from './installments'
import {
  asOf,
  expenseAmountIn,
  isExpenseIn,
  monthlyExpenseTotal,
  monthlyFlowSeries,
} from './money'

const phone = {
  amount: 4500,
  period: 'once' as const,
  expense_date: '2026-11-30',
  is_active: true,
  created_at: '2027-01-02T09:00:00Z',
  installments: [1000, 1500, 0, 2000],
}
const day = (month: string) => new Date(`${month}-15T12:00:00`)

describe('a line paid in instalments', () => {
  it('costs each month its own amount and no month the whole price', () => {
    const cost = (m: string) => monthlyExpenseTotal([phone], day(m))
    expect(
      ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-03'].map(
        cost,
      ),
    ).toEqual([0, 1000, 1500, 0, 2000, 0])
  })

  it('reads the same in the list, the total and the month strip', () => {
    const series = monthlyFlowSeries({
      incomes: [],
      expenses: [phone],
      today: day('2027-01'),
    })
    for (const month of series) {
      const listed = isExpenseIn(phone, month.key)
        ? expenseAmountIn(phone, month.key)
        : 0
      expect(listed).toBe(month.expense)
    }
    // a month with nothing to pay is still a month of the plan
    expect(isExpenseIn(phone, '2027-01')).toBe(true)
  })

  it('says which payment it is and what is left after it', () => {
    expect(installmentIn(phone, '2026-12')).toEqual({
      number: 2,
      count: 4,
      amount: 1500,
      date: '2026-12-30',
      left: 2000,
      last: '2027-02-28',
    })
    expect(installmentIn(phone, '2027-03')).toBeNull()
  })

  it('leaves the months before it alone when a monthly line becomes a plan', () => {
    const line = {
      ...phone,
      past_values: [
        {
          until: '2026-12',
          amount: 300,
          period: 'monthly',
          expense_date: null,
          installments: null,
        },
      ],
      created_at: '2026-10-01T09:00:00Z',
    }
    expect(asOf(line, '2026-12').period).toBe('monthly')
    expect(monthlyExpenseTotal([line], day('2026-12'))).toBe(300)
    expect(monthlyExpenseTotal([line], day('2027-02'))).toBe(2000)
  })
})

describe('paymentDate', () => {
  it('crosses the year and shortens the 31st', () => {
    expect(paymentDate('2026-12-31', 1)).toBe('2027-01-31')
    expect(paymentDate('2026-12-31', 2)).toBe('2027-02-28')
    expect(paymentDate('2026-12-31', 12)).toBe('2027-12-31')
  })
})

describe('fillPlan', () => {
  it('splits to the kuruş', () => {
    const { amounts, gap } = fillPlan(1000, 3, [])
    expect(amounts).toEqual([333.34, 333.33, 333.33])
    expect(gap).toBe(0)
    expect(isEvenPlan(1000, amounts)).toBe(true)
  })

  it('lets the blank months absorb one that differs', () => {
    expect(fillPlan(12000, 4, [3000]).amounts).toEqual([3000, 3000, 3000, 3000])
    expect(fillPlan(12000, 4, [null, 6000]).amounts).toEqual([
      2000, 6000, 2000, 2000,
    ])
    // a payment-free month is an amount, not a blank
    expect(fillPlan(900, 4, [0]).amounts).toEqual([0, 300, 300, 300])
  })

  it('reports what no month can absorb instead of hiding it', () => {
    expect(fillPlan(1000, 2, [400, 500]).gap).toBe(100)
    expect(fillPlan(1000, 3, [800, 500]).gap).toBe(-300)
  })
})
