import { foldTr } from '@/lib/turkish'
import { formatMoney } from '@/lib/money'

export interface TimelineEntry {
  key: string
  time: string | null
  title: string
  tone: 'family' | 'me' | 'plain' | 'google' | 'film'
  detail?: string
  /** somebody else's plan, seen in the family view */
  who?: string
  kind: 'event' | 'meal' | 'google' | 'trip'
  id: string
}

/** the title, and whose it is when it is not mine */
export const named = (e: TimelineEntry) =>
  e.who ? `${e.title} (${e.who})` : e.title

const DINNER = '19:00'

/**
 * Today in the order it happens. Dinner has no clock of its own, so it sits
 * where dinner sits; all-day things lead because they are true all day.
 */
export function buildTimeline(entries: TimelineEntry[]): TimelineEntry[] {
  const at = (e: TimelineEntry) =>
    e.time ?? (e.kind === 'meal' ? DINNER : '00:00')
  return [...entries].sort(
    (a, b) =>
      at(a).localeCompare(at(b)) || a.title.localeCompare(b.title, 'tr'),
  )
}

/** one sentence: the next thing that matters, or that nothing does */
export function todayHeadline(input: {
  timeline: TimelineEntry[]
  now: string
  /** null when the shopping list could not be read */
  missing: number | null
  weekEmpty: boolean
  isWeekend: boolean
}): string {
  const { timeline, now, missing, weekEmpty, isWeekend } = input
  const next = timeline.find(
    (e) => e.kind !== 'meal' && e.time && e.time >= now,
  )
  const dinner = timeline.find((e) => e.kind === 'meal')
  const dish =
    dinner &&
    dinner.title.charAt(0).toLocaleLowerCase('tr') + dinner.title.slice(1)
  if (next) return `Sırada ${next.time}, ${named(next)}.`
  if (dinner && now < '20:00') {
    if (missing === null) return `Akşama ${dish} var.`
    return missing
      ? `Akşama ${dish} var, ${missing} malzeme eksik.`
      : `Akşama ${dish} var, malzemeler tamam.`
  }
  const allDay = timeline.find((e) => e.kind !== 'meal' && !e.time)
  if (allDay) return `Bugün ${named(allDay)}.`
  if (isWeekend && weekEmpty) return 'Yeni hafta boş. Birlikte kuralım mı?'
  return 'Bugün planın yok, akşam senin.'
}

export interface Suggestion {
  key: string
  text: string
  action: string
  to: string
}

/**
 * At most one, in order of what goes stale first. A list of suggestions is a
 * to-do list nobody asked for.
 */
export function pickSuggestion(input: {
  drops: {
    id: string
    name: string
    from: number
    to: number
    currency: string
  }[]
  behind: { id: string; name: string; monthly: number; months: number }[]
  trip: { title: string; days: number } | null
  hobby: { name: string; missing: number } | null
  /** a film night that has passed and was never rated */
  watched: { id: string; title: string } | null
  dismissed: string[]
}): Suggestion | null {
  const all: (Suggestion | null)[] = [
    input.watched && {
      key: `watched-${input.watched.id}`,
      text: `${input.watched.title} nasıldı? Puanlarsan sana göre film seçmem kolaylaşır.`,
      action: 'Puanla',
      to: '/movies',
    },
    ...input.drops.map((d) => ({
      key: `drop-${d.id}-${d.to}`,
      text: `${d.name} ${formatMoney(d.from - d.to, d.currency)} ucuzladı, şimdi ${formatMoney(d.to, d.currency)}.`,
      action: 'Bak',
      to: `/lists/urun/${d.id}`,
    })),
    input.trip && {
      key: `trip-${foldTr(input.trip.title)}-${input.trip.days <= 3 ? 'son' : 'yakin'}`,
      text:
        input.trip.days === 0
          ? `${input.trip.title} bugün başlıyor.`
          : `${input.trip.title} gezisine ${input.trip.days} gün kaldı. Bavul listene bak.`,
      action: 'Geziyi aç',
      to: '/trips',
    },
    ...input.behind.map((b) => ({
      key: `behind-${b.id}-${b.months}`,
      text: `${b.name} için ${b.months} ay geridesin. Tarihi kaydırabilir ya da aylığı artırabilirsin.`,
      action: 'Planı düzelt',
      to: `/lists/urun/${b.id}`,
    })),
    input.hobby && {
      key: `hobby-${foldTr(input.hobby.name)}-${input.hobby.missing}`,
      text: `${input.hobby.name} için bu hafta ${input.hobby.missing} kez daha yer ayırmak istemiştin.`,
      action: 'Yer ayır',
      to: '/week/plan',
    },
  ]
  return (
    all.find((s): s is Suggestion => !!s && !input.dismissed.includes(s.key)) ??
    null
  )
}
