export interface WishOrder {
  user_id: string | null
  family_id: string | null
  item_ids: string[]
}

/**
 * The order of the list on screen. A list nobody has sorted yet borrows the
 * other one: what matters most to you does not change with the switch.
 */
export function orderOf(rows: WishOrder[], familyId: string | null): string[] {
  const exact = rows.find((r) => r.family_id === familyId)
  return (exact ?? rows.find((r) => !r.family_id) ?? rows[0])?.item_ids ?? []
}

/** sorted first, then whatever has no place yet, as it came */
export function byOrder<T>(
  items: T[],
  order: string[],
  idOf: (item: T) => string,
): T[] {
  const place = new Map(order.map((id, i) => [id, i]))
  return [...items].sort(
    (a, b) =>
      (place.get(idOf(a)) ?? Infinity) - (place.get(idOf(b)) ?? Infinity) || 0,
  )
}

/**
 * Write back only the part I can see.
 *
 * The stored list can hold products that are not on my screen: bought ones,
 * and ones somebody in the group keeps to themselves. They stay exactly where
 * they are and the visible ones share out the remaining places.
 */
export function mergeOrder(stored: string[], visible: string[]): string[] {
  const seen = new Set(visible)
  const queue = [...visible]
  const merged = stored.map((id) => (seen.has(id) ? queue.shift()! : id))
  return [...merged, ...queue]
}

export function moved(ids: string[], id: string, to: number): string[] {
  const rest = ids.filter((x) => x !== id)
  rest.splice(Math.max(0, Math.min(rest.length, to)), 0, id)
  return rest
}
