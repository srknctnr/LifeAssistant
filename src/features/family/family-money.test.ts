import { describe, expect, it } from 'vitest'

import type { ExpenseItem, Income, Transaction } from '@/features/budget/api'
import {
  monthlyExpenseTotal,
  monthlyIncomeTotal,
  monthSpendTotal,
  paceReport,
} from '@/features/budget/money'
import {
  combineFamilyMoney,
  moduleMembers,
  type ModuleMember,
} from './family-money'

const member = (over: Partial<ModuleMember>): ModuleMember => ({
  userId: 'u2',
  name: 'Ece',
  isSelf: false,
  level: 'full',
  canEdit: false,
  ...over,
})
const me = member({ userId: 'u1', name: 'Deniz', isSelf: true, canEdit: true })
const base = {
  currency: 'TRY',
  is_family_visible: false,
  created_at: '2026-10-01T00:00:00Z',
  updated_at: '2026-10-01T00:00:00Z',
}
const line = { past_values: [], ended_on: null, corrected_at: null }
const income = (id: string, amount: number, over = {}): Income => ({
  ...base,
  ...line,
  id,
  user_id: 'u',
  name: id,
  amount,
  salary_day: 1,
  income_date: null,
  auto_renew: true,
  ...over,
})
const expense = (id: string, amount: number, over = {}): ExpenseItem => ({
  ...base,
  ...line,
  id,
  user_id: 'u',
  name: id,
  amount,
  period: 'monthly',
  expense_date: null,
  installments: null,
  category: null,
  source: 'manual',
  is_active: true,
  ...over,
})
const spend = (id: string, spent_on: string, over = {}): Transaction => ({
  ...base,
  id,
  user_id: 'u',
  amount: 100,
  spent_on,
  category: null,
  note: null,
  shared_expense_id: null,
  ...over,
})
const january = new Date(2027, 0, 15)

describe('combineFamilyMoney', () => {
  it('adds two people up and says whose each line is', () => {
    const money = combineFamilyMoney(
      [
        { member: me, incomes: [income('a', 50000)] },
        { member: member({}), incomes: [income('b', 30000)] },
      ],
      '2027-01',
    )
    expect(monthlyIncomeTotal(money.incomes, january)).toBe(80000)
    expect(
      money.incomes.map((i) => [i.ownerName, i.ownerIsSelf, i.canEdit]),
    ).toEqual([
      ['Deniz', true, true],
      ['Ece', false, false],
    ])
  })

  it('lets me change their lines only once they opened theirs', () => {
    const rows = {
      expenses: [
        expense('kira', 1),
        expense('h', 2, { source: 'savings_goal' }),
      ],
      transactions: [
        spend('t', '2027-01-03'),
        spend('pay', '2027-01-02', { shared_expense_id: 'x' }),
      ],
    }
    const edit = (canEdit: boolean) => {
      const m = combineFamilyMoney(
        [{ member: member({ canEdit }), ...rows }],
        '2027-01',
      )
      return [...m.expenses, ...m.transactions].map((r) => r.canEdit)
    }
    expect(edit(false)).toEqual([false, false, false, false])
    // the goal's line and the mirrored share stay with their owner
    expect(edit(true)).toEqual([true, false, true, false])
  })

  it('leaves my unmarked rows out when I share row by row', () => {
    const money = combineFamilyMoney(
      [
        {
          member: { ...me, level: 'ask' },
          incomes: [
            income('gizli', 1),
            income('açık', 2, { is_family_visible: true }),
          ],
        },
      ],
      '2027-01',
    )
    expect(money.incomes.map((i) => i.id)).toEqual(['açık'])
  })

  it('counts a totals-only member this month and in no other', () => {
    const money = combineFamilyMoney(
      [
        {
          member: member({ level: 'summary' }),
          summary: { income: 40000, planned: 15000, spent: 900 },
        },
      ],
      '2027-01',
    )
    const december = new Date(2026, 11, 15)
    const totals = (d: Date) => [
      monthlyIncomeTotal(money.incomes, d),
      monthlyExpenseTotal(money.expenses, d),
      monthSpendTotal(money.transactions, d),
    ]
    expect(totals(january)).toEqual([40000, 15000, 900])
    expect(totals(december)).toEqual([0, 0, 0])
    expect(
      paceReport({
        monthlyIncome: 40000,
        plannedExpense: 15000,
        transactions: money.transactions,
        today: january,
      }).spentToday,
    ).toBe(0)
  })
})

describe('moduleMembers', () => {
  it('gives edit rights only on a fully open budget', () => {
    const row = (user_id: string) =>
      ({ user_id, profiles: { display_name: user_id } }) as never
    const share = (user_id: string, level: string, can_edit: boolean) =>
      ({ user_id, module: 'budget', level, can_edit }) as never
    const members = moduleMembers(
      [row('me'), row('joint'), row('view'), row('stale'), row('none')],
      [
        share('me', 'ask', false),
        share('joint', 'full', true),
        share('view', 'full', false),
        share('stale', 'ask', true),
      ],
      'budget',
      'me',
    )
    expect(members.map((m) => [m.userId, m.canEdit])).toEqual([
      ['me', true],
      ['joint', true],
      ['view', false],
      ['stale', false],
    ])
  })
})
