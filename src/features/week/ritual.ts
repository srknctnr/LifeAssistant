import { addDays, startOfWeek } from '@/features/calendar/week-math'
import type { Dish } from '@/features/market/dishes'
import { toISODate } from '@/lib/dates'

export interface SlotSuggestion {
  key: string
  kind: 'family' | 'me' | 'movie'
  title: string
  date: string
  time: string
  /** why this, why then — shown to the user, never just implied */
  reason: string
  categoryId?: string
  movieId?: string
  activityId?: string
}

export interface MealSuggestion {
  date: string
  dish: Dish
}

interface EventLike {
  starts_on: string
  starts_at: string | null
  time_kind: string | null
  category_id: string | null
  kind: string
  movie_id?: string | null
}

interface WeekInput {
  /** any day of the week being planned */
  week: Date
  today: string
  /** HH:MM now; hours of today that have gone are not free time */
  now: string
  events: EventLike[]
  hobbies: {
    id: string
    name: string
    emoji: string | null
    weekly_target: number | null
  }[]
  /** days each hobby was done, across all time */
  entries: { category_id: string; done_on: string }[]
  activities: {
    id: string
    title: string
    time_kind: string
    done_on: string | null
  }[]
  movies: { id: string; title: string }[]
}

const WEEKEND = [5, 6]
const EVENING = '20:30'

function hourOf(time: string): number {
  return Number(time.slice(0, 2)) + Number(time.slice(3, 5)) / 60
}

/**
 * Free time worth protecting, proposed before the week fills up.
 *
 * It offers, it never books. Each offer lands where nothing else is within
 * two hours, and no day collects two of them — a planner that fills every gap
 * is the opposite of me time.
 */
export function suggestSlots(input: WeekInput): SlotSuggestion[] {
  const monday = startOfWeek(input.week)
  const days = Array.from({ length: 7 }, (_, i) =>
    toISODate(addDays(monday, i)),
  )
  const inWeek = input.events.filter((e) => days.includes(e.starts_on))
  const used = new Set<string>()

  const isFree = (date: string, time: string) =>
    (date > input.today || (date === input.today && time > input.now)) &&
    !used.has(date) &&
    !inWeek.some(
      (e) =>
        e.starts_on === date &&
        (e.starts_at === null ||
          Math.abs(hourOf(e.starts_at) - hourOf(time)) < 2.5),
    )
  const firstFree = (options: [number, string][]) =>
    options.find(([day, time]) => isFree(days[day], time))

  const out: SlotSuggestion[] = []
  const offer = (
    slot: [number, string] | undefined,
    suggestion: Omit<SlotSuggestion, 'date' | 'time'>,
  ) => {
    if (!slot) return
    used.add(days[slot[0]])
    out.push({ ...suggestion, date: days[slot[0]], time: slot[1] })
  }

  // family first: it needs two people's evening, so it gets first pick
  if (!inWeek.some((e) => e.time_kind === 'family')) {
    const idea = input.activities.find(
      (a) => a.time_kind === 'family' && !a.done_on,
    )
    offer(
      firstFree([
        [6, '11:00'],
        [5, '11:00'],
        [5, '15:00'],
        [6, '15:00'],
      ]),
      {
        key: 'family',
        kind: 'family',
        title: idea?.title ?? 'Aile vakti',
        reason: idea
          ? 'Yapılacaklar listenden'
          : 'Bu hafta aileye ayrılmış bir saat yok',
        activityId: idea?.id,
      },
    )
  }

  // A film has one evening at most (the database says so), past ones included:
  // offering it again would stop the whole week from being saved.
  const film = input.movies.find(
    (m) => !input.events.some((e) => e.movie_id === m.id),
  )
  if (film && !inWeek.some((e) => e.kind === 'movie')) {
    offer(
      firstFree([
        [4, '21:00'],
        [5, '21:00'],
      ]),
      {
        key: 'movie',
        kind: 'movie',
        title: `Film gecesi: ${film.title}`,
        reason: 'İzleme listende en yüksek puanlı film',
        movieId: film.id,
      },
    )
  }

  // the hobby furthest from its own target goes first
  const short = input.hobbies
    .map((h) => {
      const done = input.entries.filter(
        (e) => e.category_id === h.id && days.includes(e.done_on),
      ).length
      const planned = inWeek.filter(
        (e) => e.category_id === h.id && e.starts_on >= input.today,
      ).length
      return {
        ...h,
        done: done + planned,
        missing: (h.weekly_target ?? 1) - done - planned,
      }
    })
    .filter((h) => h.missing > 0)
    .sort((a, b) => b.missing - a.missing)

  const evenings: [number, string][] = [
    [1, EVENING],
    [3, EVENING],
    [0, EVENING],
    [2, EVENING],
    [5, '10:00'],
    [6, '17:00'],
  ]
  for (const hobby of short.slice(0, 2)) {
    offer(firstFree(evenings), {
      key: `hobby-${hobby.id}`,
      kind: 'me',
      title: `${hobby.emoji ? `${hobby.emoji} ` : ''}${hobby.name}`,
      reason: hobby.weekly_target
        ? `Hedefin haftada ${hobby.weekly_target}, bu hafta ${hobby.done}`
        : 'Bu hafta henüz yer ayırmadın',
      categoryId: hobby.id,
    })
  }

  if (!short.length && !inWeek.some((e) => e.time_kind === 'me')) {
    const idea = input.activities.find(
      (a) => a.time_kind === 'me' && !a.done_on,
    )
    offer(firstFree(evenings), {
      key: 'me',
      kind: 'me',
      title: idea?.title ?? 'Kendine bir saat',
      reason: idea ? 'Yapılacaklar listenden' : 'Bu akşam boş görünüyor',
      activityId: idea?.id,
    })
  }

  return out.sort((a, b) => a.date.localeCompare(b.date))
}

/**
 * A dinner for every day of the week that has none.
 *
 * Nothing eaten in the last two weeks comes back while something else is
 * left, and weeknights only get dishes that fit after work. `shift` is the
 * swap button: the same week asked again with a shift gives other answers, so
 * "değiştir" never hands back the dish it was asked to replace.
 */
export function suggestMeals(input: {
  week: Date
  today: string
  /** HH:MM; late in the evening today's dinner is no longer a plan */
  now?: string
  planned: { planned_on: string; title: string }[]
  dishes: Dish[]
  shift?: Record<string, number>
}): MealSuggestion[] {
  const monday = startOfWeek(input.week)
  const fold = (t: string) => t.trim().toLocaleLowerCase('tr')
  const recentFrom = toISODate(addDays(monday, -14))
  const recent = new Set(
    input.planned
      .filter((m) => m.planned_on >= recentFrom)
      .map((m) => fold(m.title)),
  )
  const taken = new Set<string>()
  // a different week starts at a different place in the book
  const weekNumber = Math.floor(monday.getTime() / (7 * 86_400_000))

  const out: MealSuggestion[] = []
  for (let i = 0; i < 7; i++) {
    const date = toISODate(addDays(monday, i))
    if (date < input.today) continue
    if (date === input.today && (input.now ?? '') >= '21:00') continue
    if (input.planned.some((m) => m.planned_on === date)) continue

    const limit = WEEKEND.includes(i) ? 120 : 50
    const fits = input.dishes.filter((x) => x.minutes <= limit)
    const pool = fits.filter((x) => !recent.has(fold(x.title)))
    const list = (pool.length ? pool : fits).filter(
      (x) => !taken.has(fold(x.title)),
    )
    const choices = list.length ? list : fits
    if (!choices.length) continue
    const start = (weekNumber * 5 + i * 3) % choices.length
    const dish = choices[(start + (input.shift?.[date] ?? 0)) % choices.length]
    taken.add(fold(dish.title))
    out.push({ date, dish })
  }
  return out
}
