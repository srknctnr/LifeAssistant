import { describe, expect, it } from 'vitest'

import { DISHES } from '@/features/market/dishes'
import { suggestMeals, suggestSlots } from '@/features/week/ritual'

const week = new Date(2027, 0, 4) // Monday
const base = {
  week,
  today: '2027-01-03',
  now: '09:00',
  events: [],
  hobbies: [],
  entries: [],
  activities: [],
  movies: [],
}
const event = (starts_on: string, starts_at: string | null, extra = {}) => ({
  starts_on,
  starts_at,
  time_kind: null,
  category_id: null,
  kind: 'general',
  ...extra,
})

describe('suggestSlots', () => {
  it('never lands on something already there', () => {
    const slots = suggestSlots({
      ...base,
      events: [event('2027-01-10', '12:00:00'), event('2027-01-05', null)],
      hobbies: [{ id: 'h', name: 'Gitar', emoji: '🎸', weekly_target: 2 }],
    })
    expect(slots.find((s) => s.kind === 'family')?.date).toBe('2027-01-09')
    expect(slots.find((s) => s.kind === 'me')?.date).toBe('2027-01-07')
  })

  it('does not offer a day that has passed, or two things on one day', () => {
    const slots = suggestSlots({
      ...base,
      today: '2027-01-08',
      hobbies: [
        { id: 'a', name: 'A', emoji: null, weekly_target: 3 },
        { id: 'b', name: 'B', emoji: null, weekly_target: 3 },
      ],
      movies: [{ id: 'f', title: 'Dune' }],
    })
    expect(slots.every((s) => s.date >= '2027-01-08')).toBe(true)
    expect(new Set(slots.map((s) => s.date)).size).toBe(slots.length)
  })

  // the database allows one evening per film, so this would fail the save
  it('never offers a film that already had its evening', () => {
    const slots = suggestSlots({
      ...base,
      events: [
        event('2027-01-01', '21:00:00', { kind: 'movie', movie_id: 'f' }),
      ],
      movies: [
        { id: 'f', title: 'Dune' },
        { id: 'g', title: 'Past Lives' },
      ],
    })
    expect(slots.find((s) => s.kind === 'movie')?.movieId).toBe('g')
  })

  it('does not offer an hour of today that has gone', () => {
    const sunday = { ...base, today: '2027-01-10' }
    const family = (now: string) =>
      suggestSlots({ ...sunday, now }).find((s) => s.kind === 'family')?.time
    expect(family('09:00')).toBe('11:00')
    expect(family('12:00')).toBe('15:00')
    expect(family('18:00')).toBeUndefined()
  })

  it('goes quiet once the week already has it', () => {
    const slots = suggestSlots({
      ...base,
      events: [
        event('2027-01-09', '11:00:00', { time_kind: 'family' }),
        event('2027-01-05', '20:30:00', { time_kind: 'me', category_id: 'h' }),
        event('2027-01-08', '21:00:00', { kind: 'movie' }),
      ],
      hobbies: [{ id: 'h', name: 'Gitar', emoji: null, weekly_target: 1 }],
      movies: [{ id: 'f', title: 'Dune' }],
    })
    expect(slots).toEqual([])
  })
})

describe('suggestMeals', () => {
  it('fills only the empty days, without repeats or last week', () => {
    const planned = [
      { planned_on: '2027-01-06', title: 'Menemen' },
      { planned_on: '2026-12-30', title: 'Kısır' },
    ]
    const meals = suggestMeals({
      week,
      today: '2027-01-03',
      planned,
      dishes: DISHES,
    })
    const titles = meals.map((m) => m.dish.title)
    expect(meals).toHaveLength(6)
    expect(new Set(titles).size).toBe(6)
    expect(titles).not.toContain('Kısır')
    expect(titles).not.toContain('Menemen')
  })

  it('keeps weeknights under 50 minutes', () => {
    const meals = suggestMeals({
      week,
      today: '2027-01-03',
      planned: [],
      dishes: DISHES,
    })
    expect(meals.slice(0, 5).every((m) => m.dish.minutes <= 50)).toBe(true)
  })

  it('swaps to something else', () => {
    const args = { week, today: '2027-01-03', planned: [], dishes: DISHES }
    const before = suggestMeals(args)[0].dish.title
    const after = suggestMeals({ ...args, shift: { '2027-01-04': 1 } })[0].dish
      .title
    expect(after).not.toBe(before)
  })
})
