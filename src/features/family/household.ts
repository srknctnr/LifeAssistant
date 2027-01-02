import { useSyncExternalStore } from 'react'

import { useAuth } from '@/features/auth/useAuth'
import { useMemberships } from '@/features/family/hooks'

const KEY = 'la-view'
/** stored for "Ben": a choice made, not a choice missing */
const ME = 'me'
const listeners = new Set<() => void>()
// the fallback keeps the choice for the visit when storage is refused
let memory: string | null = null

function read(): string | null {
  try {
    const chosen = localStorage.getItem(KEY)
    if (chosen) return chosen === ME ? null : chosen
    // before there was one switch, the market list and Para each had their own
    return (
      localStorage.getItem('la-household') ??
      localStorage.getItem('la-money-view')
    )
  } catch {
    return memory
  }
}

export function setHousehold(id: string | null) {
  memory = id
  try {
    localStorage.setItem(KEY, id ?? ME)
    // the group page opens on the group you are looking at
    if (id) localStorage.setItem('la-family', id)
  } catch {
    // private window
  }
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/**
 * Whose life the app is showing: mine, or a group's. One choice for every
 * page, kept until it is changed.
 *
 * It is also where new things go: the market list, the dinners and the ideas
 * are written to it. So it starts private. A group can be a flat, a family or
 * people you met on holiday, and guessing would show one of them your
 * shopping. An id you are no longer a member of counts as private rather than
 * as an empty shared list.
 */
export function useHousehold() {
  const { session } = useAuth()
  const memberships = useMemberships()
  const stored = useSyncExternalStore(subscribe, read, () => null)
  const rows = memberships.data ?? []
  const groups = rows
    .filter((m) => m.user_id === session?.user.id && m.families)
    .map((m) => ({
      id: m.family_id,
      name: m.families!.name,
      size: rows.filter((other) => other.family_id === m.family_id).length,
    }))
  const current = groups.find((g) => g.id === stored) ?? null
  // Until the groups are known the stored choice stands. Falling back to
  // private here put items on a list the family never sees; if you have left
  // the group meanwhile, the database refuses the write and says so.
  const familyId = memberships.isSuccess ? (current?.id ?? null) : stored
  return {
    familyId,
    name: current?.name ?? (familyId ? 'Grubun' : null),
    // a group of one would be the same page twice
    groups: groups.filter((g) => g.size > 1 || g.id === stored),
  }
}
