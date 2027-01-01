import { parseEntry, type EntryAction } from '@/features/assistant/parse-entry'
import { aisleOf } from '@/features/market/aisles'
import { foldTr } from '@/lib/turkish'

export type DraftKind = EntryAction | 'shop'

export interface SentenceDraft {
  kind: DraftKind
  title: string
  date: string | null
  time: string | null
  amount: number | null
  category: string | null
  timeKind: 'family' | 'me' | null
}

// "it ran out" / "buy it". Past tense "aldım" is deliberately missing: that is
// a receipt, and it belongs to the budget.
const SHOP_TRIGGER =
  /\b(bitti|bitmis|bitiyor|kalmadi|kalmamis|azaldi|alinacak|alalim|alayim|almaliyim|almaliyiz|listeye ekle|listesine ekle|al)\b/
const WEAK_TRIGGER = /\b(lazim|gerek|eksik)\b/
const SHOP_NOISE =
  /\b(bitti|bitmis|bitiyor|kalmadi|kalmamis|azaldi|alinacak|alalim|alayim|almaliyim|almaliyiz|almam|almamiz|al|listeye|listesine|market|markete|marketten|ekle|lazim|gerek|eksik|evde|da|de|bir de|bugun|yarin)\b/g

const FAMILY =
  /\b(ailece|aile|cocuk\w*|esim\w*|annem\w*|babam\w*|kizim\w*|oglum\w*|hep birlikte)\b/
const MINE = /\b(me time|kendime|kendi kendime|tek basima)\b/

function hasMoney(text: string): boolean {
  return /\d\s*(tl|try|lira|₺)|₺\s*\d/.test(text)
}

/** the words of a clause that name things to buy, or null if it is not one */
function shopNames(clause: string, listMode: boolean): string[] | null {
  const text = foldTr(clause)
  if (hasMoney(text)) return null
  const known = (part: string) => aisleOf(part) !== 'Diğer'
  const strong = SHOP_TRIGGER.test(text)
  const weak = WEAK_TRIGGER.test(text)
  if (!strong && !(weak && known(clause)) && !(listMode && known(clause))) {
    return null
  }

  // strip in the folded text, cut the same ranges from the original, so the
  // item keeps its own letters ("Süt", not "sut")
  let out = clause
  if (text.length === clause.length) {
    for (const m of [...text.matchAll(SHOP_NOISE)].reverse()) {
      out = out.slice(0, m.index) + ' ' + out.slice(m.index + m[0].length)
    }
  }
  const names = out
    .split(/\s+ve\s+|\s+ile\s+|\//i)
    .map((n) =>
      n.replace(/\s+/g, ' ').replace(/^[\s.,;:!-]+|[\s.,;:!-]+$/g, ''),
    )
    .filter(Boolean)
  // "işim bitti" has the trigger and nothing to buy; an unknown word needs to
  // be short to be believed as a product
  const ok = names.filter(
    (n) => known(n) || (strong && n.split(' ').length <= 2),
  )
  if (
    !ok.length ||
    (!ok.some(known) &&
      /\b(isim|is|film|dizi|toplanti|ders|okul|para|mac)\w*\b/.test(text))
  ) {
    return null
  }
  return ok.map((n) => n.charAt(0).toLocaleUpperCase('tr') + n.slice(1))
}

function clausesOf(source: string): string[] {
  const rough = source
    .split(/[;\n]|,(?!\d)|[.!?](?=\s|$)/)
    .map((c) => c.trim())
    .filter(Boolean)
  const out: string[] = []
  for (const clause of rough) {
    // "ve" joins two jobs only when one of them is shopping and the other is
    // not. "Ayşe ve Ali ile yemek" and "süt ve ekmek bitti" stay whole.
    const parts = clause.split(/\s+ve\s+/i)
    const at = parts.findIndex((p) => shopNames(p, false) !== null)
    const head = parts.slice(0, at).join(' ve ')
    if (at > 0 && parseEntry(head)) {
      out.push(head, parts.slice(at).join(' ve '))
    } else {
      out.push(clause)
    }
  }
  return out
}

/**
 * One sentence, as many records as it talks about.
 *
 * "Cumartesi tiyatroya gidiyoruz, 600 lira, süt de bitti" is a calendar
 * entry, a planned expense and a shopping item. The grocery clauses are
 * lifted out first; what is left goes to parseEntry, which already knows
 * dates, money and tense. Clauses stay together until one brings a second
 * date or a second amount — that is where the next thing starts.
 */
export function parseSentence(
  source: string,
  today = new Date(),
): SentenceDraft[] {
  const clauses = clausesOf(source)
  const listMode = clauses.some((c) => shopNames(c, false) !== null)

  const drafts: SentenceDraft[] = []
  const shopping: string[] = []
  const entries: string[] = []
  let current = ''
  for (const clause of clauses) {
    const names = shopNames(clause, listMode)
    if (names) {
      shopping.push(...names)
      continue
    }
    if (current) {
      const before = parseEntry(current, today)
      const own = parseEntry(clause, today)
      const clashes =
        (before?.dateISO && own?.dateISO) ||
        (before?.amount != null && own?.amount != null) ||
        (before?.time && own?.time)
      if (clashes) {
        entries.push(current)
        current = clause
        continue
      }
    }
    current = current ? `${current}, ${clause}` : clause
  }
  if (current) entries.push(current)

  for (const text of entries) {
    const entry = parseEntry(text, today)
    if (!entry) continue
    const folded = foldTr(text)
    const timeKind = FAMILY.test(folded)
      ? 'family'
      : MINE.test(folded)
        ? 'me'
        : null
    for (const kind of entry.actions) {
      drafts.push({
        kind,
        title: entry.title,
        date: entry.dateISO,
        time: entry.time,
        amount: entry.amount,
        category: entry.category,
        timeKind: kind === 'event' || kind === 'movie-night' ? timeKind : null,
      })
    }
  }

  const seen = new Set<string>()
  for (const title of shopping) {
    const key = title.toLocaleLowerCase('tr')
    if (seen.has(key)) continue
    seen.add(key)
    drafts.push({
      kind: 'shop',
      title,
      date: null,
      time: null,
      amount: null,
      category: null,
      timeKind: null,
    })
  }
  return drafts
}

// kept next to the parser so the example on screen is one the tests run
export const EXAMPLE_SENTENCE =
  'Cumartesi tiyatroya gidiyoruz, 600 lira, süt de bitti'
