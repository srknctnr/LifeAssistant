import { useContributions } from '@/features/wishlist/hooks'

/** how much has been put aside per product, planned or not */
export function useSaved() {
  const contributions = useContributions()
  const saved = new Map<string, number>()
  for (const c of contributions.data ?? []) {
    saved.set(
      c.wishlist_item_id,
      (saved.get(c.wishlist_item_id) ?? 0) + c.amount,
    )
  }
  return { contributions, savedFor: (wishId: string) => saved.get(wishId) ?? 0 }
}
