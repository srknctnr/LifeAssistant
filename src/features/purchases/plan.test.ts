import { describe, expect, it } from 'vitest'

import {
  monthFor,
  monthlyAfter,
  monthlyFor,
  monthsTo,
  paidInMonth,
  priceTrend,
  purchaseBalance,
  shiftMonth,
  targetDateOf,
} from '@/features/purchases/plan'
import { goalPace, monthsUntil } from '@/features/wishlist/goal-math'

const today = new Date(2027, 0, 31)

describe('purchase plan', () => {
  it('splits what is missing over the months before the target', () => {
    expect(monthsTo('2027-04', today)).toBe(3)
    expect(monthlyFor(18000, 6000, '2027-04', today)).toBe(4000)
    expect(monthlyFor(18000, 6000, '2027-05', today)).toBe(3000)
    expect(monthlyFor(18000, 18000, '2027-04', today)).toBe(0)
    expect(monthlyFor(1000, 0, '2027-01', today)).toBe(1000)
  })

  it('agrees with the goal maths the rest of the app uses', () => {
    for (const key of ['2027-02', '2027-04', '2028-02']) {
      const date = targetDateOf(key)
      expect(monthsUntil(new Date(date), today)).toBe(monthsTo(key, today))
      const pace = goalPace({
        targetDate: date,
        monthlyAmount: monthlyFor(12000, 0, key, today),
        targetAmount: 12000,
        saved: 0,
        today,
      })
      expect(pace?.monthsBehind).toBe(0)
    }
  })

  it('crosses a year', () => {
    expect(shiftMonth('2027-01', -1)).toBe('2026-12')
    expect(monthFor(10000, 0, 1000, today)).toBe('2027-11')
  })

  it('judges the plan by what this person usually spends', () => {
    const base = { income: 100000, regular: 50000, aside: 20000 }
    expect(purchaseBalance({ ...base, pastSpends: [] }).verdict).toBe('ok')
    expect(purchaseBalance({ ...base, pastSpends: [40000, 0] })).toMatchObject({
      verdict: 'tight',
      usual: 40000,
      free: 30000,
    })
    expect(
      purchaseBalance({ ...base, aside: 60000, pastSpends: [] }).verdict,
    ).toBe('over')
  })
})

describe('priceTrend', () => {
  const p = (price: number, day: number) => ({
    price,
    seen_at: `2027-01-0${day}T00:00:00Z`,
  })
  it('compares with the last different price', () => {
    expect(priceTrend([p(100, 1), p(90, 2), p(90, 3)])).toEqual({
      current: 90,
      previous: 100,
      lowest: 90,
      change: -10,
      isLowest: true,
    })
    expect(priceTrend([p(100, 1)])).toMatchObject({
      change: 0,
      isLowest: false,
    })
    expect(priceTrend([])).toBeNull()
  })
})

describe('a running plan after money goes in', () => {
  const plan = {
    price: 12000,
    monthly: 4000,
    key: '2027-04',
    today: new Date(2027, 0, 10),
  }
  const after = (saved: number, paidThisMonth: number) =>
    monthlyAfter({ ...plan, saved, paidThisMonth })

  it('stays as it is while only this month is being paid', () => {
    expect(after(0, 0)).toBe(4000)
    expect(after(1000, 1000)).toBe(4000)
    expect(after(4000, 4000)).toBe(4000)
  })

  it('spreads what an extra amount leaves over the months to come', () => {
    // 4.000 was January's, 3.000 on top: 5.000 left for February and March
    expect(after(7000, 7000)).toBe(2500)
    expect(after(12000, 12000)).toBe(0)
  })

  it('works in the last month too', () => {
    expect(
      monthlyAfter({
        ...plan,
        key: '2027-02',
        saved: 9000,
        paidThisMonth: 500,
      }),
    ).toBe(3500)
  })

  it('does not take savings from before the plan for a payment of it', () => {
    const goal = { id: 'g', created_at: '2027-01-05T10:00:00Z' }
    const row = (amount: number, created_at: string, on = '2027-01-05') => ({
      savings_goal_id: 'g',
      amount,
      contributed_on: on,
      created_at,
    })
    expect(
      paidInMonth(
        [
          row(9000, '2027-01-04T10:00:00Z'),
          row(700, '2027-01-06T10:00:00Z'),
          row(300, '2027-02-01T10:00:00Z', '2027-02-01'),
          { ...row(50, '2027-01-06T10:00:00Z'), savings_goal_id: null },
        ],
        goal,
        plan.today,
      ),
    ).toBe(700)
  })
})
