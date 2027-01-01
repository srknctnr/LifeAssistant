import { describe, expect, it, vi } from 'vitest'

import { fromGoogle, googleId, toGoogle } from './google-events.ts'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

const ID = '0f8fad5b-d9cb-469f-a165-70867728950e'
const plan = {
  id: ID,
  title: 'Film gecesi',
  starts_on: '2027-01-31',
  starts_at: '23:00:00',
  note: null,
}

describe('google events', () => {
  it('agrees with the app on the id of a copy', async () => {
    const { googleIdOf } = await import('@/features/google/mirror')
    expect(googleId(ID)).toBe(googleIdOf(ID))
    // Google allows a-v and 0-9 only
    expect(googleId(ID)).toMatch(/^[a-v0-9]{5,1024}$/)
  })

  it('ends a late film on the next day, in the next month', () => {
    expect(toGoogle(plan, 'Europe/Istanbul')).toMatchObject({
      start: { dateTime: '2027-01-31T23:00:00', timeZone: 'Europe/Istanbul' },
      end: { dateTime: '2027-02-01T01:00:00' },
    })
  })

  it('gives an all-day plan an exclusive end', () => {
    expect(toGoogle({ ...plan, starts_at: null }, 'UTC')).toMatchObject({
      start: { date: '2027-01-31' },
      end: { date: '2027-02-01' },
    })
  })

  it('spreads long events over their days and drops our own copies', () => {
    const days = fromGoogle(
      [
        { id: googleId(ID), summary: 'Bizim', start: { date: '2027-01-02' } },
        { id: 'x', status: 'cancelled', start: { date: '2027-01-02' } },
        {
          id: 'tatil',
          summary: 'Tatil',
          start: { date: '2026-12-30' },
          end: { date: '2027-01-03' },
        },
        {
          id: 'dis',
          summary: 'Dişçi',
          start: { dateTime: '2027-01-04T09:30:00+03:00' },
        },
        { id: 'out', start: { dateTime: '2027-01-12T09:30:00+03:00' } },
      ],
      '2027-01-01',
      '2027-01-07',
    )
    expect(days.map((d) => `${d.date} ${d.time ?? '-'} ${d.title}`)).toEqual([
      '2027-01-01 - Tatil',
      '2027-01-02 - Tatil',
      '2027-01-04 09:30 Dişçi',
    ])
  })
})
