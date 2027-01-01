import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useHousehold } from '@/features/family/household'
import {
  createActivity,
  deleteActivity,
  listActivities,
  setActivityDone,
} from '@/features/keyif/api'

const activitiesKey = ['activities'] as const

export function useActivities() {
  const { familyId } = useHousehold()
  return useQuery({
    queryKey: activitiesKey,
    queryFn: listActivities,
    select: (rows) =>
      rows.filter((a) => a.family_id === null || a.family_id === familyId),
  })
}

function useActivityMutation<T>(mutationFn: (args: T) => Promise<void>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: activitiesKey }),
  })
}

export function useCreateActivity() {
  const { familyId } = useHousehold()
  return useActivityMutation(
    (input: { title: string; timeKind: 'family' | 'me' }) =>
      createActivity({ ...input, familyId }),
  )
}
export const useSetActivityDone = () => useActivityMutation(setActivityDone)
export const useDeleteActivity = () => useActivityMutation(deleteActivity)
