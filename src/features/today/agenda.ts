import type { Tone } from '@/components/styles'
import type { GoogleEvent } from '@/features/google/api'
import { buildTimeline, type TimelineEntry } from '@/features/today/brief'

interface EventRow {
  id: string
  title: string
  kind: string
  time_kind?: string | null
  starts_on: string
  starts_at: string | null
  note?: string | null
  who?: string
}

export interface AgendaSources {
  events: EventRow[]
  meals: {
    id: string
    title: string
    planned_on: string
    minutes: number | null
  }[]
  google: GoogleEvent[]
  trips: {
    id: string
    title: string
    cover_emoji: string | null
    starts_on: string
    ends_on: string
  }[]
}

export function toneOf(event: {
  kind: string
  time_kind?: string | null
  who?: string
}): Tone {
  // amber says "yours"; somebody else's own time is not
  if (event.who && event.time_kind === 'me') return 'plain'
  if (event.time_kind === 'family' || event.time_kind === 'me') {
    return event.time_kind
  }
  return event.kind === 'movie' ? 'film' : 'plain'
}

/**
 * Everything on one day, from every module. Today, the week and the home
 * screen widgets all read a day through this, so they cannot disagree about
 * what is on it. Our own copies in Google are dropped by id: otherwise every
 * plan would show up twice the moment the calendar is connected.
 */
export function agendaFor(
  date: string,
  { events, meals, google, trips }: AgendaSources,
): TimelineEntry[] {
  const own = new Set(events.map((e) => `la${e.id.replaceAll('-', '')}`))
  return buildTimeline([
    ...trips
      .filter((t) => t.starts_on <= date && date <= t.ends_on)
      .map((t) => ({
        key: `trip-${t.id}`,
        id: t.id,
        kind: 'trip' as const,
        time: null,
        title: `${t.cover_emoji ?? '✈️'} ${t.title}`,
        tone: 'plain' as const,
      })),
    ...events
      .filter((e) => e.starts_on === date)
      .map((e) => ({
        key: `event-${e.id}`,
        id: e.id,
        kind: 'event' as const,
        time: e.starts_at?.slice(0, 5) ?? null,
        title: e.title,
        tone: toneOf(e),
        detail: e.note ?? undefined,
        who: e.who,
      })),
    ...google
      .filter((g) => g.date === date && !own.has(g.id))
      .map((g) => ({
        key: `google-${g.id}-${g.date}`,
        id: g.id,
        kind: 'google' as const,
        time: g.time,
        title: g.title,
        tone: 'google' as const,
      })),
    ...meals
      .filter((m) => m.planned_on === date)
      .map((m) => ({
        key: `meal-${m.id}`,
        id: m.id,
        kind: 'meal' as const,
        time: null,
        title: m.title,
        tone: 'plain' as const,
        detail: m.minutes ? `${m.minutes} dk` : undefined,
      })),
  ])
}
