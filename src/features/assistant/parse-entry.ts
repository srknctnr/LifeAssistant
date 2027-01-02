import { clockNow } from '@/lib/dates'
import { MAX_MONTHS } from '@/features/budget/installments'
import { findDate, findTime } from '@/features/assistant/tr-date'
import { foldTrIndexed, parseTrAmountToMinor, trWord } from '@/lib/turkish'
import { fromMinor } from '@/features/expenses/split-math'

/** what the sentence could reasonably be turned into, best first */
export type EntryAction = 'movie-night' | 'event' | 'spend' | 'plan-expense'

export interface EntryDraft {
  /** the words left after the date, time and amount were lifted out */
  title: string
  dateISO: string | null
  /** HH:MM, only when one was actually written down */
  time: string | null
  /** major units, the way every row in this app stores money */
  amount: number | null
  category: string | null
  /** how many months it is paid over, when the sentence says so */
  installments: number | null
  /** the date is today or earlier, so money attached to it has been spent */
  past: boolean
  actions: EntryAction[]
  /** the exact words each field came from, so the UI can show its work */
  matched: {
    field: 'date' | 'time' | 'amount' | 'category' | 'installments'
    text: string
  }[]
}

// Keyword → one of DEFAULT_CATEGORIES. Folded on both sides, longest first so
// "akşam yemeği" is not decided by "yemek" alone. A test pins every value here
// to the budget page's own list: a category this parser invents would be a
// category the picker has never heard of.
const CATEGORY_WORDS: [string, string][] = [
  ['market', 'Market'],
  ['bakkal', 'Market'],
  ['manav', 'Market'],
  ['kasap', 'Market'],
  ['migros', 'Market'],
  ['carrefour', 'Market'],
  ['a101', 'Market'],
  ['bim', 'Market'],
  ['sok market', 'Market'],
  ['alisveris', 'Market'],
  ['restoran', 'Yemek'],
  ['lokanta', 'Yemek'],
  ['kahvalti', 'Yemek'],
  ['yemek', 'Yemek'],
  ['kahve', 'Yemek'],
  ['kafe', 'Yemek'],
  ['cafe', 'Yemek'],
  ['pizza', 'Yemek'],
  ['burger', 'Yemek'],
  ['benzin', 'Ulaşım'],
  ['akaryakit', 'Ulaşım'],
  ['mazot', 'Ulaşım'],
  ['taksi', 'Ulaşım'],
  ['otobus', 'Ulaşım'],
  ['metro', 'Ulaşım'],
  ['dolmus', 'Ulaşım'],
  ['ulasim', 'Ulaşım'],
  ['otopark', 'Ulaşım'],
  ['kira', 'Konut'],
  ['aidat', 'Konut'],
  ['konut', 'Konut'],
  ['fatura', 'Faturalar'],
  ['elektrik', 'Faturalar'],
  ['dogalgaz', 'Faturalar'],
  ['su faturasi', 'Faturalar'],
  ['internet', 'Faturalar'],
  ['abonelik', 'Abonelik'],
  ['netflix', 'Abonelik'],
  ['spotify', 'Abonelik'],
  ['eczane', 'Sağlık'],
  ['doktor', 'Sağlık'],
  ['hastane', 'Sağlık'],
  ['ilac', 'Sağlık'],
  ['dis hekimi', 'Sağlık'],
  ['saglik', 'Sağlık'],
  ['giyim', 'Giyim'],
  ['kiyafet', 'Giyim'],
  ['ayakkabi', 'Giyim'],
  ['sinema', 'Eğlence'],
  ['tiyatro', 'Eğlence'],
  ['konser', 'Eğlence'],
  ['film', 'Eğlence'],
  ['mac', 'Eğlence'],
  ['eglence', 'Eğlence'],
  ['kurs', 'Eğitim'],
  ['okul', 'Eğitim'],
  ['kitap', 'Eğitim'],
  ['egitim', 'Eğitim'],
  ['ders', 'Eğitim'],
  ['kuafor', 'Kişisel Bakım'],
  ['berber', 'Kişisel Bakım'],
  ['kozmetik', 'Kişisel Bakım'],
  ['hediye', 'Hediye'],
  ['dogum gunu', 'Hediye'],
  ['tatil', 'Tatil'],
  ['otel', 'Tatil'],
  ['seyahat', 'Tatil'],
  ['gezi', 'Tatil'],
]

// Only these put a film night on the calendar rather than a plain event.
const MOVIE_WORDS = ['sinema', 'film', 'vizyon']

// Words that mean "this already happened", which decides whether money is a
// spend or a plan even when no date was written.
const PAST_WORDS = [
  'harcadim',
  'verdim',
  'odedim',
  'aldim',
  'gittim',
  'yaptim',
  'tuttu',
  'attim',
  'cektim',
]

// Words that say the money has NOT been spent yet. Without these, "sinemaya
// 600 TL bütçem var" has no date, so it reads as now, so it becomes a spend —
// and the budget records six hundred lira for a film nobody has seen.
const INTENT_WORDS = [
  'butce',
  'butcem',
  'ayirdim',
  'ayiracagim',
  'lazim',
  'planliyorum',
  'dusunuyorum',
  'alacagim',
  'gidecegiz',
  'gidecegim',
  'gidiyoruz',
]

// Money talk that carries no information once the amount has been lifted out.
// Stripped from the title so "600 TL bütçem var" does not leave "bütçem var".
const FILLER = [
  'butcem var',
  'butce',
  'butcem',
  'harcadim',
  'verdim',
  'odedim',
  'tuttu',
  'attim',
  'cektim',
  'kadar',
]

const CURRENCY = '(?:tl|try|lira|₺)'

// "6 taksit", "6 ay taksitle", "12 ay vadeli", "6 ayda ödeyeceğim". Not
// "3. taksiti ödedim": that is one payment of a plan that already exists.
const INSTALLMENTS =
  /\b(\d{1,3})\s*(?:(?:aylik|ay)\s+)?(?:taksit\w*|vade\w*)|\b(\d{1,3})\s*(?:ayda|ay boyunca)\s+(?:ode\w*|bitecek)|\b(\d{1,3})\s*ay\s+(?:ode\w*)/
// "ayda 1000 lira, 6 taksit": the amount is one month's
const PER_MONTH = /\b(?:ayda|aylik|ayligi|her ay)\s*$/

/** says the money has already left, whatever else the clause talks about */
export function saysPast(text: string): boolean {
  const { text: folded } = foldTrIndexed(text)
  return PAST_WORDS.some((w) => trWord(w).test(folded))
}

interface Span {
  from: number
  to: number
}

/**
 * Turns a Turkish sentence into a draft the user confirms.
 *
 * This is the whole of the "AI assistant" in Faz 4, and it is deliberately not
 * a model. CLAUDE.md's own rule is that the Claude API stays unwired for now,
 * and there is no server to hide a key behind — the app is a static bundle
 * talking straight to Supabase. A model here would mean shipping a key to the
 * browser.
 *
 * Doing it with rules buys three things a model would not: it works offline,
 * it costs nothing per sentence, and — most of all — it can show its work.
 * Every field carries the words it came from, so the user can see what was
 * read rather than trusting that it was read correctly.
 *
 * It never writes anything. It proposes, and the caller confirms.
 *
 * Returns null when nothing usable was found, rather than inventing a record
 * out of a sentence it did not understand.
 */
export function parseEntry(
  input: string,
  today = new Date(),
): EntryDraft | null {
  const source = input.trim()
  if (!source) return null

  const { text, at } = foldTrIndexed(source)
  const spans: Span[] = []
  const matched: EntryDraft['matched'] = []

  // Past tense changes which year a bare "15.09" means, so it has to be
  // known before the date is read rather than after.
  const saidPast = PAST_WORDS.some((w) => trWord(w).test(text))
  const date = findDate(source, today, saidPast ? 'past' : 'future')
  if (date) {
    spans.push({ from: date.index, to: date.index + date.length })
    matched.push({ field: 'date', text: date.text })
  }

  const time = findTime(source, date)
  if (time) {
    spans.push({ from: time.index, to: time.index + time.length })
    matched.push({ field: 'time', text: time.text })
  }

  // Before money: a bare "12000 telefon aldım 6 taksit" has two numbers, and
  // this one is spoken for.
  let installments: number | null = null
  const spread = text.match(INSTALLMENTS)
  if (spread) {
    const count = Number(spread[1] ?? spread[2] ?? spread[3])
    if (count >= 2 && count <= MAX_MONTHS) {
      const from = at[spread.index!]
      const to = at[spread.index! + spread[0].length] ?? source.length
      installments = count
      spans.push({ from, to })
      matched.push({ field: 'installments', text: source.slice(from, to) })
    }
  }

  const taken = (from: number, to: number) =>
    spans.some((s) => from < s.to && s.from < to)

  // Money is read last, so the date and time have already claimed their
  // digits and cannot be spent twice.
  //
  // A space is allowed inside the number, but only between digits: "1 250 TL"
  // is one thousand two hundred fifty, and reading it as 250 loses a
  // thousand lira without a mark on screen. The lookahead stops the space
  // from also swallowing the gap before the currency word.
  const NUMBER = String.raw`\d(?:[\d.,]|\s(?=\d))*`
  let amount: number | null = null
  const moneyRe = new RegExp(
    `(?:₺\\s*(${NUMBER})|(${NUMBER})\\s*${CURRENCY})(?![\\w])`,
    'g',
  )
  for (const m of text.matchAll(moneyRe)) {
    const from = at[m.index]
    const to = at[m.index + m[0].length] ?? source.length
    if (taken(from, to)) continue
    const minor = parseTrAmountToMinor(m[1] ?? m[2])
    if (minor === null || minor <= 0) continue
    const monthly = installments && text.slice(0, m.index).match(PER_MONTH)
    amount = fromMinor(monthly ? minor * installments! : minor)
    spans.push({ from: monthly ? at[monthly.index!] : from, to })
    matched.push({ field: 'amount', text: source.slice(from, to) })
    break
  }

  // A bare number counts as money only when the sentence is already about
  // money — otherwise "3 kişiyiz" would become three lira.
  if (amount === null && (saidPast || installments)) {
    for (const m of text.matchAll(/\b[\d.,]*\d\b/g)) {
      const from = at[m.index]
      const to = at[m.index + m[0].length] ?? source.length
      if (taken(from, to)) continue
      const minor = parseTrAmountToMinor(m[0])
      if (minor === null || minor <= 0) continue
      amount = fromMinor(minor)
      spans.push({ from, to })
      matched.push({ field: 'amount', text: source.slice(from, to) })
      break
    }
  }

  // Whole words only. As a bare substring, "bim" lives inside "kalbim",
  // "maç" inside "amacım" and "kira" inside "kiraz" — each one a wrong
  // category written quietly into the budget.
  let category: string | null = null
  let categoryAt = -1
  for (const [word, name] of CATEGORY_WORDS) {
    const i = text.search(trWord(word))
    if (i > -1 && (categoryAt === -1 || i < categoryAt)) {
      category = name
      categoryAt = i
    }
  }
  if (category) matched.push({ field: 'category', text: category })

  const isMovie = MOVIE_WORDS.some((w) => trWord(w).test(text))
  // A written date decides for itself, even against "harcadım": a spend
  // cannot be filed on a day that has not happened. With no date at all, the
  // sentence is about now.
  const saidFuture = INTENT_WORDS.some((w) => trWord(w).test(text))
  // Today can still be ahead: "Cumartesi tiyatroya gidiyoruz" said on a
  // Saturday, or an hour that has not come, is a plan and not a receipt.
  const todayIso = isoOf(today)
  const stillAhead =
    !saidPast &&
    (saidFuture || (!!date && !!time && time.time > clockNow(today)))
  const past = date && date.iso !== todayIso ? date.iso < todayIso : !stillAhead

  if (!date && !time && !amount && !category && !isMovie && !installments)
    return null

  const actions = chooseActions({
    isMovie,
    amount,
    past,
    hasDate: !!date,
    hasTime: !!time,
    category,
    installments,
  })
  // Understanding a word but having nothing to offer is not understanding.
  if (!actions.length) return null

  return {
    // the line stays in the budget for months: "Telefon", not "Telefon aldım"
    title: installments
      ? buildTitle(source, spans, text, at).replace(/\s+ald[ıi][mk]$/i, '')
      : buildTitle(source, spans, text, at),
    dateISO: date?.iso ?? null,
    time: time?.time ?? null,
    amount,
    category,
    installments,
    past,
    actions,
    matched,
  }
}

// Things you go to, as opposed to things you pay. Rent on the 15th is not an
// appointment; a doctor at 19:30 is. Getting this wrong means either a
// calendar full of bills or a theatre outing that never makes the calendar.
const OUTING_CATEGORIES = ['Eğlence', 'Sağlık', 'Eğitim', 'Tatil']

function isoOf(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${mm}-${dd}`
}

function chooseActions(input: {
  isMovie: boolean
  amount: number | null
  past: boolean
  hasDate: boolean
  hasTime: boolean
  category: string | null
  installments: number | null
}): EntryAction[] {
  // A date beside it is the day of the first payment, not an appointment, and
  // money paid over months is a plan even when the thing is already bought.
  if (input.installments) return ['plan-expense']

  const { isMovie, amount, past, hasDate, hasTime, category } = input
  const actions: EntryAction[] = []

  // A clock time is the clearest signal there is: nobody writes an hour for a
  // rent payment. Failing that, some categories are places you go.
  const isOuting =
    isMovie ||
    hasTime ||
    (category !== null && OUTING_CATEGORIES.includes(category))
  // A written clock time with no day means today. The date field is shown
  // and prefilled, so this is a visible default rather than a guess — the
  // same one the spend form has always made.
  const dayKnown = hasDate || hasTime
  // Something is happening at a known time, and no money was mentioned —
  // then the only thing it can be is a calendar entry.
  const bareWhen = dayKnown && amount === null

  // A purchase already made does not belong on the calendar: "3 eylülde
  // eczaneden 90 TL ilaç aldım" is a receipt, not a plan. A past day with no
  // money attached still gets the offer, because a log of what happened is
  // then the only thing there is to make of the sentence.
  if (dayKnown && (bareWhen || (isOuting && !past))) {
    // never both: they would put two entries on the same day for one plan
    actions.push(isMovie ? 'movie-night' : 'event')
  }

  if (amount !== null) {
    // Money on a day that has not happened yet is a plan, not a spend. Writing
    // it as a spend would make the budget claim the user has already paid.
    actions.push(past ? 'spend' : 'plan-expense')
  }
  return actions
}

/** the sentence with every recognised span lifted out, tidied into a title */
function buildTitle(
  source: string,
  spans: Span[],
  folded: string,
  at: number[],
): string {
  // Whole words, like every other match here. As substrings these cut
  // letters out of the middle of longer words: "bütçelerimi gözden geçirdim"
  // came back as "Lerimi gözden geçirdim".
  const fillerSpans: Span[] = []
  for (const word of FILLER) {
    for (const m of folded.matchAll(trWord(word, 'g'))) {
      fillerSpans.push({
        from: at[m.index],
        to: at[m.index + m[0].length] ?? source.length,
      })
    }
  }

  const cuts = [...spans, ...fillerSpans].sort((a, b) => a.from - b.from)
  let out = ''
  let cursor = 0
  for (const cut of cuts) {
    if (cut.from > cursor) out += source.slice(cursor, cut.from)
    cursor = Math.max(cursor, cut.to)
  }
  out += source.slice(cursor)

  const cleaned = out
    .replace(/\s+/g, ' ')
    .replace(/\s*([,;])\s*/g, ' ')
    .replace(/^[\s,;.:-]+|[\s,;.:-]+$/g, '')
    .trim()

  if (!cleaned) return ''
  return cleaned.charAt(0).toLocaleUpperCase('tr') + cleaned.slice(1)
}
