import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { needsScope } from '@/features/budget/change-scope'

describe('needsScope', () => {
  beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 0, 12) }))
  afterEach(() => vi.useRealTimers())
  const row = { created_at: '2026-08-03T10:00:00Z', amount: 15000 }

  it('asks when a line with a past changes', () => {
    expect(needsScope(row, { amount: 16000 })).toBe(true)
    expect(needsScope(row, { amount: 15000 })).toBe(false)
    expect(
      needsScope({ ...row, created_at: '2027-01-02T10:00:00Z' }, { amount: 1 }),
    ).toBe(false)
  })

  // a typo fixed as "a raise" has to be reachable afterwards
  it('asks again in the month of a change, even for the same amount', () => {
    const changed = (until: string) => ({
      ...row,
      past_values: [{ until, amount: 1500 }],
    })
    expect(needsScope(changed('2026-12'), { amount: 15000 })).toBe(true)
    expect(needsScope(changed('2026-09'), { amount: 15000 })).toBe(false)
  })
})
