import { useState } from 'react'

import { useAuth } from '@/features/auth/useAuth'
import { useHousehold } from '@/features/family/household'
import { useMyShareMode } from '@/features/family/hooks'
import {
  resolveFamilyVisibility,
  type ShareMode,
} from '@/features/family/share-utils'

/** Someone whose budget I may add a line to. */
export interface BudgetOwner {
  userId: string
  name: string
  isSelf: boolean
}

export interface RowAudience {
  ownerId: string | undefined
  setOwnerId: (id: string) => void
  /** offered only when there is a choice to make */
  owners: BudgetOwner[]
  asksVisibility: boolean
  visible: boolean
  setVisible: (visible: boolean) => void
  /** the is_family_visible column, or nothing when it is not mine to say */
  visibility: () => { is_family_visible?: boolean }
}

/**
 * Whose line a budget form is writing, and who gets to see it.
 *
 * `owners` is passed by the group's budget. There a new line defaults to
 * being visible: added from that page and hidden from it, it would vanish the
 * moment it was saved.
 */
export function useRowAudience(
  row: { user_id: string; is_family_visible: boolean } | undefined,
  owners?: BudgetOwner[],
): RowAudience {
  const { session } = useAuth()
  const me = session?.user.id
  const mode: ShareMode = useMyShareMode('budget')
  const { familyId } = useHousehold()
  const [picked, setOwnerId] = useState<string | null>(null)
  const ownerId =
    row?.user_id ??
    picked ??
    (owners?.find((o) => o.isSelf) ?? owners?.[0])?.userId ??
    me
  const isMine = ownerId === me
  const [visible, setVisible] = useState(
    row?.is_family_visible ?? (owners !== undefined || familyId !== null),
  )

  return {
    ownerId,
    setOwnerId,
    owners: !row && owners && owners.length > 1 ? owners : [],
    asksVisibility: isMine && mode === 'ask',
    visible,
    setVisible,
    visibility: () => {
      if (isMine) {
        return {
          is_family_visible: resolveFamilyVisibility(
            mode,
            visible,
            row?.is_family_visible,
          ),
        }
      }
      // Theirs: on an existing row their choice stands. A new one is written
      // the way their own form would write it while the budget is fully open.
      return row ? {} : { is_family_visible: true }
    },
  }
}
