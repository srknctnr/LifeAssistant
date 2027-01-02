import { MAX_MONTHS } from '@/features/budget/installments'
import type { SentenceDraft } from '@/features/assistant/parse-sentence'

export interface SayCard extends SentenceDraft {
  key: string
  /** the basket: several products, one card */
  products: string[]
}

/** drafts as the page shows them; everything to buy shares one card */
export function toCards(drafts: SentenceDraft[]): SayCard[] {
  const cards: SayCard[] = drafts
    .filter((d) => d.kind !== 'shop')
    .map((d, i) => ({ ...d, key: `${d.kind}-${i}`, products: [] }))
  const products = drafts.filter((d) => d.kind === 'shop').map((d) => d.title)
  if (products.length) {
    cards.push({
      kind: 'shop',
      title: products.join(', '),
      date: null,
      time: null,
      amount: null,
      category: null,
      installments: null,
      timeKind: null,
      key: 'shop',
      products,
    })
  }
  return cards
}

/** money that leaves over several months instead of once */
export function isSpread(card: SayCard): boolean {
  return (
    (card.kind === 'spend' || card.kind === 'plan-expense') &&
    card.installments !== null
  )
}

/** the one thing that keeps a card from being saved, in words, or null */
export function missingIn(card: SayCard): string | null {
  if (card.kind === 'shop') {
    return card.title.trim() ? null : 'Ne alınacağını yaz.'
  }
  if ((card.kind === 'spend' || card.kind === 'plan-expense') && !card.amount) {
    return 'Tutarı yaz.'
  }
  if (
    isSpread(card) &&
    (card.installments! < 2 || card.installments! > MAX_MONTHS)
  ) {
    return `Taksit sayısı 2 ile ${MAX_MONTHS} arası olmalı.`
  }
  if ((card.kind !== 'spend' || isSpread(card)) && !card.title.trim())
    return 'Bir ad yaz.'
  return null
}

export function addLabel(count: number): string {
  if (count === 1) return 'Ekle'
  if (count === 2) return 'İkisini de ekle'
  if (count === 3) return 'Üçünü de ekle'
  return `${count} kaydı ekle`
}
