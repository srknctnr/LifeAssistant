import { describe, expect, it } from 'vitest'

import { aisleOf } from '@/features/market/aisles'
import { DISHES } from '@/features/market/dishes'
import { buildShoppingList } from '@/features/market/shopping'

describe('aisleOf', () => {
  it.each([
    ['Süt', 'Süt ve kahvaltılık'],
    ['Domates', 'Manav'],
    ['Domates salçası', 'Kiler'],
    ['Limon', 'Manav'],
    ['Un', 'Kiler'],
    ['Ketçap', 'Kiler'],
    ['Tuvalet kağıdı', 'Temizlik ve bakım'],
    ['Maden suyu', 'İçecek'],
    ['Ampul', 'Diğer'],
  ])('%s → %s', (name, aisle) => expect(aisleOf(name)).toBe(aisle))

  it('knows nearly everything its own cookbook asks for', () => {
    const unknown = [...new Set(DISHES.flatMap((x) => x.ingredients))].filter(
      (i) => aisleOf(i) === 'Diğer',
    )
    expect(unknown).toEqual(['Turşu'])
  })
})

describe('buildShoppingList', () => {
  const meals = [
    { id: 'm1', title: 'Menemen', planned_on: '2027-01-04' },
    { id: 'm2', title: 'Köfte', planned_on: '2027-01-06' },
    { id: 'old', title: 'Dünkü', planned_on: '2027-01-01' },
  ]
  const row = (
    id: string,
    name: string,
    meal_id: string | null,
    done = false,
  ) => ({
    id,
    name,
    name_key: name.toLowerCase(),
    meal_id,
    done_at: done ? '2027-01-03T10:00:00Z' : null,
  })

  it('makes one line of two dinners and says which', () => {
    const list = buildShoppingList(
      [row('a', 'Ekmek', 'm1', true), row('b', 'Ekmek', 'm2')],
      meals,
      '2027-01-03',
    )
    expect(list.groups).toHaveLength(1)
    expect(list.groups[0].lines[0]).toMatchObject({
      ids: ['a', 'b'],
      reasons: ['Menemen', 'Köfte'],
      done: false, // Thursday's share was added after the first was bought
    })
    expect(list.open).toBe(1)
  })

  it('drops what a past dinner never got, keeps what was typed by hand', () => {
    const list = buildShoppingList(
      [row('a', 'Roka', 'old'), row('b', 'Süt', null)],
      meals,
      '2027-01-03',
    )
    expect(list.groups.flatMap((g) => g.lines.map((l) => l.name))).toEqual([
      'Süt',
    ])
  })
})
