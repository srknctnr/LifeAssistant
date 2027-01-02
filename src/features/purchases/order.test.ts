import { describe, expect, it } from 'vitest'

import { byOrder, mergeOrder, moved, orderOf } from '@/features/purchases/order'

describe('order of importance', () => {
  it('puts a product without a place at the end, in the order it came', () => {
    expect(byOrder(['new', 'b', 'a', 'newer'], ['a', 'b'], (x) => x)).toEqual([
      'a',
      'b',
      'new',
      'newer',
    ])
  })

  it('leaves products I cannot see where they were', () => {
    expect(mergeOrder(['a', 'hidden', 'b', 'c'], ['c', 'a', 'b'])).toEqual([
      'c',
      'hidden',
      'a',
      'b',
    ])
    expect(mergeOrder(['hidden'], ['b', 'a'])).toEqual(['hidden', 'b', 'a'])
  })

  it('moves one product and stops at the ends', () => {
    expect(moved(['a', 'b', 'c'], 'c', 0)).toEqual(['c', 'a', 'b'])
    expect(moved(['a', 'b', 'c'], 'a', -1)).toEqual(['a', 'b', 'c'])
    expect(moved(['a', 'b', 'c'], 'a', 9)).toEqual(['b', 'c', 'a'])
  })

  it('borrows the other list until this one is sorted', () => {
    const mine = { user_id: 'u', family_id: null, item_ids: ['a'] }
    const home = { user_id: null, family_id: 'f', item_ids: ['b'] }
    expect(orderOf([mine, home], 'f')).toEqual(['b'])
    expect(orderOf([mine, home], null)).toEqual(['a'])
    expect(orderOf([home], null)).toEqual(['b'])
    expect(orderOf([mine], 'f')).toEqual(['a'])
    expect(orderOf([], null)).toEqual([])
  })
})
