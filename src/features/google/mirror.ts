import type { QueryClient } from '@tanstack/react-query'

import type { CalendarEvent } from '@/features/calendar/api'
import {
  googleClientId,
  googleStatus,
  pushGoogleEvents,
  removeGoogleEvent,
} from '@/features/google/api'
import { googleStatusKey } from '@/features/google/hooks'

/** the id our copy carries in Google; must match the edge function */
export function googleIdOf(eventId: string): string {
  return `la${eventId.replaceAll('-', '')}`
}

const problemKey = ['google-problem'] as const

// Asked, not read from the cache: on the month view or after a reload nobody
// has asked yet, and "unknown" taken for "no" loses the copy without a word.
async function connected(client: QueryClient): Promise<boolean> {
  if (!googleClientId) return false
  const status = await client.fetchQuery({
    queryKey: googleStatusKey,
    queryFn: googleStatus,
    staleTime: 5 * 60_000,
  })
  return status.connected
}

/**
 * The plan is saved here first; Google is a copy. So a failed copy never
 * fails the save — but it is remembered, and the calendar says so, because a
 * film night that silently stayed off your phone's calendar is the one you
 * miss.
 */
async function attempt(client: QueryClient, job: () => Promise<unknown>) {
  try {
    if (!(await connected(client))) return
    await job()
    client.setQueryData(problemKey, null)
  } catch (error) {
    // the reason may be that Google dropped us; ask again what we are
    void client.invalidateQueries({ queryKey: googleStatusKey })
    client.setQueryData(
      problemKey,
      error instanceof Error ? error.message : 'Google Takvim güncellenemedi.',
    )
  }
}

export function mirrorEvent(client: QueryClient, event: CalendarEvent) {
  void attempt(client, () => pushGoogleEvents([event]))
}

export function unmirrorEvent(client: QueryClient, eventId: string) {
  void attempt(client, () => removeGoogleEvent(eventId))
}

/** everything planned before the connection was made */
export function mirrorAll(client: QueryClient, events: CalendarEvent[]) {
  void attempt(client, async () => {
    // small enough for one call to finish well inside its time limit
    for (let i = 0; i < events.length; i += 50) {
      await pushGoogleEvents(events.slice(i, i + 50))
    }
  })
}

export { problemKey as googleProblemKey }
