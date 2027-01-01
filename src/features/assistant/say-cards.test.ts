import { describe, expect, it } from 'vitest'

import {
  EXAMPLE_SENTENCE,
  parseSentence,
} from '@/features/assistant/parse-sentence'
import { missingIn, toCards } from '@/features/assistant/say-cards'

describe('toCards', () => {
  it('turns the example into a plan, a cost and a basket', () => {
    const cards = toCards(
      parseSentence(EXAMPLE_SENTENCE, new Date(2026, 9, 14)),
    )
    expect(cards.map((c) => c.kind)).toEqual(['event', 'plan-expense', 'shop'])
    expect(cards.every((c) => missingIn(c) === null)).toBe(true)
  })

  it('puts everything to buy on one card', () => {
    const cards = toCards(parseSentence('süt ve ekmek bitti'))
    expect(cards).toHaveLength(1)
    expect(cards[0].products).toEqual(['Süt', 'Ekmek'])
  })

  it('will not save money without an amount', () => {
    const [card] = toCards(parseSentence('süt bitti'))
    expect(missingIn({ ...card, kind: 'spend', amount: null })).not.toBeNull()
  })
})
