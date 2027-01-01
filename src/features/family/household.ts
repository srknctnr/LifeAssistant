import { useSyncExternalStore } from 'react'

import { useAuth } from '@/features/auth/useAuth'
import { useMemberships } from '@/features/family/hooks'

const KEY = 'la-household'
const listeners = new Set<() => void>()
// the fallback keeps the choice for the visit when storage is refused
let memory: string | null = null

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return memory
  }
}

export function setHousehold(id: string | null) {
  memory = id
  try {
    if (id) localStorage.setItem(KEY, id)
    else localStorage.removeItem(KEY)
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
 * Who shares the market list, the dinners and the to-do ideas.
 *
 * Starts private. A group can be a flat, a family or people you met on
 * holiday, and guessing would show one of them your shopping; the page names
 * the choice and lets you change it. An id you are no longer a member of
 * counts as private rather than as an empty shared list.
 */
export function useHousehold() {
  const { session } = useAuth()
  const memberships = useMemberships()
  const stored = useSyncExternalStore(subscribe, read, () => null)
  const groups = (memberships.data ?? [])
    .filter((m) => m.user_id === session?.user.id && m.families)
    .map((m) => ({ id: m.family_id, name: m.families!.name }))
  const current = groups.find((g) => g.id === stored) ?? null
  return {
    familyId: current?.id ?? null,
    name: current?.name ?? null,
    groups,
    // until the groups are in, "private" is a guess and not an answer
    ready: !stored || memberships.isSuccess || memberships.isError,
  }
}
