import { useState } from 'react'

import { useAuth } from '@/features/auth/useAuth'
import type {
  Family,
  FamilyMembership,
  ModuleShare,
} from '@/features/family/api'
import { useMemberships, useShares } from '@/features/family/hooks'

const KEY = 'la-money-view'

function read(): string | null {
  try {
    return localStorage.getItem(KEY)
  } catch {
    return null
  }
}

export interface MoneyGroup {
  family: Family
  members: FamilyMembership[]
  shares: ModuleShare[]
}

/**
 * Whose budget Para is showing: mine, or a group's.
 *
 * A group of one is not offered; it would be the same page twice. A stored
 * group you have left falls back to your own.
 */
export function useMoneyView() {
  const { session } = useAuth()
  const memberships = useMemberships()
  const shares = useShares()
  const [stored, setStored] = useState(read)

  const userId = session?.user.id
  const rows = memberships.data ?? []
  const groups: MoneyGroup[] = rows
    .filter((m) => m.user_id === userId && m.families)
    .map((m) => ({
      family: m.families!,
      members: rows.filter((other) => other.family_id === m.family_id),
      shares: (shares.data ?? []).filter(
        (s) => s.family_id === m.family_id && s.module === 'budget',
      ),
    }))
    .filter((g) => g.members.length > 1)

  function choose(id: string | null) {
    setStored(id)
    try {
      if (id) localStorage.setItem(KEY, id)
      else localStorage.removeItem(KEY)
    } catch {
      // private window: the choice lasts for the visit
    }
  }

  const settling =
    stored !== null && (memberships.isPending || shares.isPending)
  const failed =
    stored !== null && (memberships.isError || shares.isError)
      ? (memberships.error ?? shares.error)
      : null

  return {
    userId,
    groups,
    group: groups.find((g) => g.family.id === stored) ?? null,
    choose,
    /** a group was chosen and is not known yet; showing mine would be wrong */
    settling,
    failed,
    retry: () => {
      void memberships.refetch()
      void shares.refetch()
    },
  }
}
