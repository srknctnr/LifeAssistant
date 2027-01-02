import { useEvents } from '@/features/calendar/hooks'
import { useTheirEvents } from '@/features/family/scope'
import { useGoogleEvents } from '@/features/google/hooks'
import { useMeals } from '@/features/market/hooks'
import type { AgendaSources } from '@/features/today/agenda'
import { useTrips } from '@/features/travel/hooks'

/**
 * The four sources a day is made of. Events and meals decide whether a day
 * can be shown at all; trips and Google only add to it, so a failure there is
 * reported (googleError) and never blanks the plan.
 */
export function useAgenda(from: string, to: string) {
  const events = useEvents()
  const theirs = useTheirEvents()
  const meals = useMeals()
  const trips = useTrips()
  const google = useGoogleEvents(from, to)

  const sources: AgendaSources = {
    events: [...(events.data ?? []), ...theirs.rows],
    meals: meals.data ?? [],
    trips: trips.data ?? [],
    google: google.data ?? [],
  }
  return {
    sources,
    /** mine only: what a tap may open for editing */
    events,
    theirs,
    meals,
    isPending: events.isPending || meals.isPending || theirs.isPending,
    error: events.error ?? meals.error,
    googleError: google.error,
    googlePending: google.isLoading,
    retry: () => {
      void events.refetch()
      void meals.refetch()
      void google.refetch()
    },
  }
}
