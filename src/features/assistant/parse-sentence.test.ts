import { describe, expect, it } from 'vitest'

import {
  EXAMPLE_SENTENCE,
  parseSentence,
} from '@/features/assistant/parse-sentence'

const now = new Date(2027, 0, 4) // Monday
const read = (s: string) =>
  parseSentence(s, now).map((d) => `${d.kind}:${d.title}`)

describe('parseSentence', () => {
  it('splits the example into calendar, budget and market', () => {
    const drafts = parseSentence(EXAMPLE_SENTENCE, now)
    expect(drafts.map((d) => d.kind)).toEqual(['event', 'plan-expense', 'shop'])
    expect(drafts[0]).toMatchObject({ date: '2027-01-09', time: null })
    expect(drafts[1].amount).toBe(600)
    expect(drafts[2].title).toBe('Süt')
  })

  it.each([
    ['süt, ekmek, yumurta bitti', ['shop:Süt', 'shop:Ekmek', 'shop:Yumurta']],
    ['süt ve ekmek bitti', ['shop:Süt', 'shop:Ekmek']],
    ['deterjan lazım', ['shop:Deterjan']],
    ['ampul al', ['shop:Ampul']],
  ])('%s', (sentence, expected) => expect(read(sentence)).toEqual(expected))

  it('does not go shopping for things that merely ended', () => {
    expect(read('toplantı bitti')).toEqual([])
    expect(read('işim bitti')).toEqual([])
    expect(read('saç kestirmem lazım')).toEqual([])
  })

  it('reads a receipt as money, not as a shopping list', () => {
    expect(parseSentence('markette süt aldım 50 lira', now)).toMatchObject([
      { kind: 'spend', amount: 50 },
    ])
  })

  it('keeps two spends apart', () => {
    expect(
      parseSentence('markete 300 lira verdim, kahveye 90 lira', now).map(
        (d) => d.amount,
      ),
    ).toEqual([300, 90])
  })

  it('splits "ve" only between different jobs', () => {
    const drafts = parseSentence('yarın 19:00 doktor ve süt bitti', now)
    expect(drafts.map((d) => d.kind)).toEqual(['event', 'shop'])
    expect(
      parseSentence('yarın 19:00 Ayşe ve Ali ile yemek', now),
    ).toHaveLength(1)
  })

  it.each([
    ['öğle yemeği 250 lira ve taksi 180 lira', [250, 180]],
    ['öğle yemeği 250 lira taksi 180 lira verdim', [250, 180]],
    ['250 lira yemek 180 lira taksi', [250, 180]],
  ])('loses no amount in "%s"', (sentence, amounts) => {
    const drafts = parseSentence(sentence, now)
    expect(drafts.map((d) => d.amount)).toEqual(amounts)
    expect(drafts.every((d) => d.kind === 'spend')).toBe(true)
    expect(drafts[1].title.toLocaleLowerCase('tr')).toContain('taksi')
  })

  // on a Saturday "cumartesi" is today, and the play has not been seen yet
  it('plans the example on the day itself, too', () => {
    const saturday = new Date(2027, 0, 9, 12)
    expect(
      parseSentence(EXAMPLE_SENTENCE, saturday).map((d) => d.kind),
    ).toEqual(['event', 'plan-expense', 'shop'])
    expect(
      parseSentence('bugün 20:00 sinema 300 lira', saturday).map((d) => d.kind),
    ).toEqual(['movie-night', 'plan-expense'])
    expect(
      parseSentence('bugün sinemaya 300 lira verdim', saturday)[0].kind,
    ).toBe('spend')
  })

  it('carries the day to the second amount', () => {
    expect(
      parseSentence(
        'Yarın 500 lira elektrik faturası, 300 lira su faturası',
        now,
      ),
    ).toMatchObject([
      { kind: 'plan-expense', amount: 500, date: '2027-01-05' },
      { kind: 'plan-expense', amount: 300, date: '2027-01-05' },
    ])
  })

  it.each([
    'Yarın doktordan randevu al',
    "Yarın 15:00 Ayşe'yi al",
    'Yarın sinemaya bilet al',
  ])('keeps "%s" on its day', (sentence) => {
    const drafts = parseSentence(sentence, now)
    expect(drafts.map((d) => d.kind)).not.toContain('shop')
    expect(drafts[0].date).toBe('2027-01-05')
  })

  it('still buys known goods tomorrow, and not a holiday that ended', () => {
    expect(read('yarın süt al')).toEqual(['shop:Süt'])
    expect(read('tatil bitti')).not.toContain('shop:Tatil')
  })

  it('hears whose time it is', () => {
    expect(parseSentence('pazar 11:00 çocuklarla park', now)[0].timeKind).toBe(
      'family',
    )
  })
})
