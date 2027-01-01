const dateFormatter = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

export function formatDate(isoDate: string | Date): string {
  const date = typeof isoDate === 'string' ? new Date(isoDate) : isoDate
  return dateFormatter.format(date)
}

export function toISODate(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

export function todayISO(): string {
  return toISODate(new Date())
}

// Postgres `time` comes back as '19:30:00'; every display site wants '19:30'.
// Plain string slice — parsing a time through Date invites timezone bugs.
export function formatClock(time: string): string {
  return time.slice(0, 5)
}

/** HH:MM on the user's own clock */
export function clockNow(now = new Date()): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
}
