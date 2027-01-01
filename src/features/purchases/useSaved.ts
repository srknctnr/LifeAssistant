import { useContributions } from '@/features/wishlist/hooks'

/** how much has been put aside per goal */
export function useSaved() {
  const contributions = useContributions()
  const saved = new Map<string, number>()
  for (const c of contributions.data ?? []) {
    saved.set(c.savings_goal_id, (saved.get(c.savings_goal_id) ?? 0) + c.amount)
  }
  return { contributions, savedFor: (goalId: string) => saved.get(goalId) ?? 0 }
}
