import { describe, expect, it, vi } from 'vitest'

import { googleIdOf } from '@/features/google/mirror'
import { agendaFor } from '@/features/today/agenda'

vi.mock('@/lib/supabase', () => ({ supabase: {} }))

describe('agendaFor', () => {
  it('shows a mirrored event once and keeps foreign ones', () => {
    const id = '5d3c7e0a-1111-4222-8333-abcdefabcdef'
    const day = agendaFor('2027-01-08', {
      events: [
        {
          id,
          title: 'Dune',
          kind: 'movie',
          starts_on: '2027-01-08',
          starts_at: '21:00:00',
        },
      ],
      google: [
        {
          id: googleIdOf(id),
          title: 'Dune',
          date: '2027-01-08',
          time: '21:00',
        },
        { id: 'x1', title: 'Toplantı', date: '2027-01-08', time: '10:00' },
      ],
      meals: [
        { id: 'm', title: 'Menemen', planned_on: '2027-01-08', minutes: 20 },
      ],
      trips: [
        {
          id: 't',
          title: 'Roma',
          cover_emoji: null,
          starts_on: '2027-01-07',
          ends_on: '2027-01-09',
        },
      ],
    })
    expect(day.map((e) => e.title)).toEqual([
      '✈️ Roma',
      'Toplantı',
      'Menemen',
      'Dune',
    ])
  })

  it('names the owner of a plan that is not mine, and never calls it mine', () => {
    const [entry] = agendaFor('2027-01-08', {
      events: [
        {
          id: 'e',
          title: 'Pilates',
          kind: 'general',
          time_kind: 'me',
          starts_on: '2027-01-08',
          starts_at: '18:00:00',
          who: 'Gözde',
        },
      ],
      google: [],
      meals: [],
      trips: [],
    })
    expect([entry.who, entry.tone]).toEqual(['Gözde', 'plain'])
  })
})
