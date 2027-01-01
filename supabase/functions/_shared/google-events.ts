// Pure translation between our plans and Google's events. No Deno, no fetch:
// the app's own test run covers it.

export interface PlanEvent {
  id: string
  title: string
  starts_on: string
  starts_at: string | null
  note: string | null
}

export interface GoogleTime {
  date?: string
  dateTime?: string
}
export interface GoogleItem {
  id: string
  status?: string
  summary?: string
  start?: GoogleTime
  end?: GoogleTime
}

const DEFAULT_HOURS = 2
const OURS = /^la[0-9a-f]{32}$/

/** must match googleIdOf in src/features/google/mirror.ts */
export function googleId(eventId: string): string {
  return `la${eventId.replaceAll('-', '')}`
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** our plan as Google wants it; clock times stay wall-clock in the user's zone */
export function toGoogle(event: PlanEvent, timeZone: string) {
  const base = {
    id: googleId(event.id),
    status: 'confirmed',
    summary: event.title,
    description: event.note ?? undefined,
  }
  if (!event.starts_at) {
    // Google's end date is exclusive: one day is "until tomorrow"
    return {
      ...base,
      start: { date: event.starts_on },
      end: { date: addDays(event.starts_on, 1) },
    }
  }
  const time = event.starts_at.slice(0, 5)
  const [hour, minute] = time.split(':').map(Number)
  const endHour = hour + DEFAULT_HOURS
  const endDate = endHour >= 24 ? addDays(event.starts_on, 1) : event.starts_on
  const pad = (n: number) => String(n).padStart(2, '0')
  return {
    ...base,
    start: { dateTime: `${event.starts_on}T${time}:00`, timeZone },
    end: {
      dateTime: `${endDate}T${pad(endHour % 24)}:${pad(minute)}:00`,
      timeZone,
    },
  }
}

/**
 * Google's list as days of ours, without the copies we put there. A holiday
 * that spans a week is one event in Google and a fact about seven days here.
 */
export function fromGoogle(items: GoogleItem[], from: string, to: string) {
  const out: {
    id: string
    title: string
    date: string
    time: string | null
  }[] = []
  for (const item of items) {
    if (item.status === 'cancelled' || OURS.test(item.id)) continue
    const title = item.summary?.trim() || 'Meşgul'
    if (item.start?.dateTime) {
      const date = item.start.dateTime.slice(0, 10)
      if (date < from || date > to) continue
      out.push({
        id: item.id,
        title,
        date,
        time: item.start.dateTime.slice(11, 16),
      })
    } else if (item.start?.date) {
      const end = item.end?.date ?? addDays(item.start.date, 1)
      let day = item.start.date < from ? from : item.start.date
      for (; day < end && day <= to; day = addDays(day, 1)) {
        out.push({ id: item.id, title, date: day, time: null })
      }
    }
  }
  return out
}
