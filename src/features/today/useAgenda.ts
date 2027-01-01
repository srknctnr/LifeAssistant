import { useEvents } from '@/features/calendar/hooks'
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
  const meals = useMeals()
  const trips = useTrips()
  const google = useGoogleEvents(from, to)

  const sources: AgendaSources = {
    events: events.data ?? [],
    meals: meals.data ?? [],
    trips: trips.data ?? [],
    google: google.data ?? [],
  }
  return {
    sources,
    events,
    meals,
    isPending: events.isPending || meals.isPending,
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
