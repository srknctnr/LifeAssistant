import { describe, expect, it } from 'vitest'

import { buildSnapshot } from '@/features/widget/snapshot'

const line = {
  currency: 'TRY',
  created_at: '2026-01-01T00:00:00Z',
  past_values: [],
  ended_on: null,
}
const base = {
  now: new Date(2027, 0, 30, 9),
  agenda: {
    events: [],
    google: [],
    trips: [],
    meals: [
      { id: 'm', title: 'Menemen', planned_on: '2027-01-30', minutes: 20 },
      { id: 'n', title: 'Pilav', planned_on: '2027-02-01', minutes: 30 },
    ],
  },
  money: {
    incomes: [
      {
        ...line,
        amount: 31000,
        salary_day: 1,
        income_date: null,
        auto_renew: true,
      },
    ],
    expenses: [],
    transactions: [{ amount: 30000, spent_on: '2027-01-10', currency: 'TRY' }],
  },
  shopping: [
    { id: '1', name: 'Süt', name_key: 'süt', meal_id: null, done_at: null },
    { id: '2', name: 'Ekmek', name_key: 'ekmek', meal_id: null, done_at: 'x' },
  ],
  purchases: [
    {
      id: 'a',
      name: 'Bisiklet',
      target: 28000,
      saved: 2000,
      monthly: 5000,
      currency: 'TRY',
    },
    {
      id: 'b',
      name: 'Kulaklık',
      target: 12500,
      saved: 7500,
      monthly: 2500,
      currency: 'TRY',
    },
  ],
} as unknown as Parameters<typeof buildSnapshot>[0]

describe('buildSnapshot', () => {
  const snapshot = buildSnapshot(base)

  it('has each day ready, across the end of the month', () => {
    expect(snapshot.days.map((d) => d.date)).toEqual([
      '2027-01-30',
      '2027-01-31',
      '2027-02-01',
      '2027-02-02',
      '2027-02-03',
      '2027-02-04',
      '2027-02-05',
      '2027-02-06',
    ])
    // ₺1.000 for two days, then a fresh month of 31.000 over 28 days
    expect(snapshot.days[0].money).toBe('₺500')
    expect(snapshot.days[2].money).toBe('₺1.107')
    expect(snapshot.days[0].items).toEqual([
      { time: 'Akşam', title: 'Menemen' },
    ])
    expect(snapshot.days[2].items[0].title).toBe('Pilav')
  })

  it('lists what is still to buy and the purchase closest to done', () => {
    expect(snapshot.market).toEqual({ open: 1, names: ['Süt'] })
    expect(snapshot.purchase).toMatchObject({ name: 'Kulaklık', percent: 60 })
  })

  it('says nothing about money it does not know', () => {
    const blank = buildSnapshot({
      ...base,
      money: { ...base.money, incomes: [] },
    })
    expect(blank.days[0]).toMatchObject({ money: null, over: false })
  })
})
