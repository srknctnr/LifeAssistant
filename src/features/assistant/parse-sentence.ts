import {
  parseEntry,
  saysPast,
  type EntryAction,
} from '@/features/assistant/parse-entry'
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
  installments: number | null
  timeKind: 'family' | 'me' | null
}

// "it ran out" / "buy it". Past tense "aldım" is deliberately missing: that is
// a receipt, and it belongs to the budget.
const SHOP_TRIGGER =
  /\b(bitti|bitmis|bitiyor|kalmadi|kalmamis|azaldi|alinacak|alalim|alayim|almaliyim|almaliyiz|listeye ekle|listesine ekle|al)\b/
const WEAK_TRIGGER = /\b(lazim|gerek|eksik)\b/
const SHOP_NOISE =
  /\b(bitti|bitmis|bitiyor|kalmadi|kalmamis|azaldi|alinacak|alalim|alayim|almaliyim|almaliyiz|almam|almamiz|al|listeye|listesine|market|markete|marketten|ekle|lazim|gerek|eksik|evde|da|de|bir de|bugun|yarin)\b/g

// Things you "al" that no shop shelf has, and things that end without running
// out. An unknown word beside one of these is not a product.
const NOT_GOODS =
  /\b(?:(?:randevu|bilet|rezervasyon|izin|haber|karar|tatil|sezon|sinav|hafta|film|dizi|toplanti|ders|okul)\w*|ay|yil|is|isim|isler|para|param|mac|maci)\b/

const MONEY =
  /₺\s*\d(?:[\d.,]|\s(?=\d))*|\d(?:[\d.,]|\s(?=\d))*\s*(?:tl|try|lira|₺)\w*/g

const FAMILY =
  /\b(ailece|aile|cocuk\w*|esim\w*|annem\w*|babam\w*|kizim\w*|oglum\w*|hep birlikte)\b/
const MINE = /\b(me time|kendime|kendi kendime|tek basima)\b/

function hasMoney(text: string): boolean {
  return /\d\s*(tl|try|lira|₺)|₺\s*\d/.test(text)
}

/** the words of a clause that name things to buy, or null if it is not one */
function shopNames(
  clause: string,
  listMode: boolean,
  today: Date,
): string[] | null {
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
  // and to come without an appointment: "yarın 15:00 Ayşe'yi al" is a plan
  const ok = names.filter(
    (n) => known(n) || (strong && n.split(' ').length <= 2 && !/['’]/.test(n)),
  )
  if (!ok.length) return null
  if (!ok.some(known)) {
    const when = parseEntry(clause, today)
    if (NOT_GOODS.test(text) || when?.dateISO || when?.time) return null
  }
  return ok.map((n) => n.charAt(0).toLocaleUpperCase('tr') + n.slice(1))
}

/**
 * "öğle yemeği 250 lira taksi 180 lira" is two spends. Where the cut goes
 * follows from how the clause ends: on an amount, the words came before their
 * amounts; on words, after them.
 */
function splitByMoney(clause: string): string[] {
  const text = foldTr(clause)
  const amounts = [...text.matchAll(MONEY)]
  if (amounts.length < 2 || text.length !== clause.length) return [clause]
  const last = amounts[amounts.length - 1]
  const tail = text
    .slice(last.index + last[0].length)
    .replace(/\b(verdim|harcadim|odedim|tuttu|da|de)\b|[\s.!?]/g, '')
  const cuts = tail
    ? amounts.slice(1).map((m) => m.index)
    : amounts.slice(0, -1).map((m) => m.index + m[0].length)
  const out: string[] = []
  let from = 0
  for (const cut of [...cuts, clause.length]) {
    out.push(
      clause
        .slice(from, cut)
        .replace(/^\s*ve\s+|\s+ve\s*$/gi, '')
        .trim(),
    )
    from = cut
  }
  return out.filter(Boolean)
}

function clausesOf(source: string, today: Date): string[] {
  const rough = source
    .split(/[;\n]|,(?!\d)|[.!?](?=\s|$)/)
    .map((c) => c.trim())
    .filter(Boolean)
  const out: string[] = []
  for (const clause of rough) {
    // "ve" joins two jobs only when one of them is shopping and the other is
    // not. "Ayşe ve Ali ile yemek" and "süt ve ekmek bitti" stay whole.
    const parts = clause.split(/\s+ve\s+/i)
    const at = parts.findIndex((p) => shopNames(p, false, today) !== null)
    const head = parts.slice(0, at).join(' ve ')
    if (at > 0 && parseEntry(head)) {
      out.push(...splitByMoney(head), parts.slice(at).join(' ve '))
    } else {
      out.push(...splitByMoney(clause))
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
  const clauses = clausesOf(source, today)
  const listMode = clauses.some((c) => shopNames(c, false, today) !== null)

  const drafts: SentenceDraft[] = []
  const shopping: string[] = []
  const entries: string[] = []
  let current = ''
  for (const clause of clauses) {
    const names = shopNames(clause, listMode, today)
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
        // "Yarın 500 lira elektrik, 300 lira su": the day was said once and
        // means both, unless the second part says it is already done
        const day = before?.matched.find((m) => m.field === 'date')?.text
        current =
          day && !own?.dateISO && !saysPast(clause)
            ? `${day} ${clause}`
            : clause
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
        installments: entry.installments,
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
      installments: null,
      timeKind: null,
    })
  }
  return drafts
}

// kept next to the parser so the example on screen is one the tests run
export const EXAMPLE_SENTENCE =
  'Cumartesi tiyatroya gidiyoruz, 600 lira, süt de bitti'
