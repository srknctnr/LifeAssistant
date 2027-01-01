import type { QueryClient } from '@tanstack/react-query'

import type { CalendarEvent } from '@/features/calendar/api'
import {
  googleClientId,
  pushGoogleEvents,
  removeGoogleEvent,
} from '@/features/google/api'
import { googleStatusKey } from '@/features/google/hooks'

/** the id our copy carries in Google; must match the edge function */
export function googleIdOf(eventId: string): string {
  return `la${eventId.replaceAll('-', '')}`
}

const problemKey = ['google-problem'] as const

function connected(client: QueryClient): boolean {
  return (
    Boolean(googleClientId) &&
    client.getQueryData<{ connected: boolean }>(googleStatusKey)?.connected ===
      true
  )
}

/**
 * The plan is saved here first; Google is a copy. So a failed copy never
 * fails the save — but it is remembered, and the calendar says so, because a
 * film night that silently stayed off your phone's calendar is the one you
 * miss.
 */
async function attempt(client: QueryClient, job: () => Promise<unknown>) {
  try {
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
  if (connected(client)) void attempt(client, () => pushGoogleEvents([event]))
}

export function unmirrorEvent(client: QueryClient, eventId: string) {
  if (connected(client)) void attempt(client, () => removeGoogleEvent(eventId))
}

export { problemKey as googleProblemKey }
