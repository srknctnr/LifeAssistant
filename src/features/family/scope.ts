import { useQueries } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/useAuth'
import type { BudgetOwner } from '@/features/budget/useRowAudience'
import type { ExpenseItem, Income, Transaction } from '@/features/budget/api'
import {
  useExpenseItems,
  useIncomes,
  useTransactions,
} from '@/features/budget/hooks'
import {
  listMemberCategories,
  listMemberContributions,
  listMemberEntries,
  listMemberEvents,
  listMemberGoals,
  listMemberMovies,
  listMemberWishes,
  type Family,
  type FamilyMembership,
  type FamilyModule,
  type ModuleShare,
} from '@/features/family/api'
import {
  moduleMembers,
  type ModuleMember,
  type Owned,
} from '@/features/family/family-money'
import { useMemberships, useShares } from '@/features/family/hooks'
import { useHousehold } from '@/features/family/household'
import { useFamilyMoney } from '@/features/family/space-data'

export interface ScopeGroup {
  family: Family
  members: FamilyMembership[]
  /** this module's share rows only */
  shares: ModuleShare[]
}

/** The group the whole app is showing, as one module sees it. */
export function useScope(module: FamilyModule) {
  const { session } = useAuth()
  const memberships = useMemberships()
  const shares = useShares()
  const { familyId } = useHousehold()

  const userId = session?.user.id
  const rows = (memberships.data ?? []).filter((m) => m.family_id === familyId)
  const family = rows.find((m) => m.families)?.families
  const group: ScopeGroup | null =
    family && rows.length > 1
      ? {
          family,
          members: rows,
          shares: (shares.data ?? []).filter(
            (s) => s.family_id === familyId && s.module === module,
          ),
        }
      : null
  const members = group
    ? moduleMembers(group.members, group.shares, module, userId)
    : []

  return {
    userId,
    group,
    members,
    others: members.filter((m) => !m.isSelf && m.level !== 'summary'),
    /** a group was chosen and is not known yet; showing mine would be wrong */
    settling: familyId !== null && (memberships.isPending || shares.isPending),
    failed: familyId !== null ? (memberships.error ?? shares.error) : null,
    retry: () => {
      void memberships.refetch()
      void shares.refetch()
    },
  }
}

/** A row somebody else owns: shown, never edited from here. */
export type Theirs<T> = T & { who: string }

/**
 * What the others in the group opened to me. Empty in my own view.
 *
 * Their rows are kept apart from mine on purpose. My lists feed reminders,
 * the calendar copy in Google and every edit form, and none of those may act
 * on a row that is not mine.
 */
function useTheirRows<T>(
  module: FamilyModule,
  key: string,
  list: (ownerId: string) => Promise<T[]>,
) {
  const scope = useScope(module)
  const queries = useQueries({
    queries: scope.others.map((m) => ({
      queryKey: [key, m.userId],
      queryFn: () => list(m.userId),
      // they write from another phone
      refetchOnWindowFocus: true,
    })),
  })
  return {
    rows: scope.others.flatMap((m: ModuleMember, i): Theirs<T>[] =>
      (queries[i].data ?? []).map((row) => ({ ...row, who: m.name })),
    ),
    isPending: scope.settling || queries.some((q) => q.isPending),
    error: scope.failed ?? queries.find((q) => q.isError)?.error ?? null,
    retry: () => {
      if (scope.failed) scope.retry()
      queries.forEach((q) => void q.refetch())
    },
  }
}

// the keys are the ones the group page reads, so a write refreshes both
export const useTheirEvents = () =>
  useTheirRows('calendar', 'member-events', listMemberEvents)
export const useTheirHobbies = () =>
  useTheirRows('calendar', 'member-categories', listMemberCategories)
export const useTheirEntries = () =>
  useTheirRows('calendar', 'member-entries', listMemberEntries)
export const useTheirMovies = () =>
  useTheirRows('movies', 'member-movies', listMemberMovies)
export const useTheirWishes = () =>
  useTheirRows('wishlist', 'member-wishes', listMemberWishes)
export const useTheirGoals = () =>
  useTheirRows('wishlist', 'member-goals', listMemberGoals)
export const useTheirContributions = () =>
  useTheirRows('wishlist', 'member-contributions', listMemberContributions)

/** A row without an owner is mine: my own budget has no reason to say so. */
export type Line<T> = T & Partial<Owned>

/**
 * The budget every page reads: mine or the group's, whichever is showing.
 *
 * One source for Para, Bugün, Büyük alımlar and the widget. Each asking for
 * itself is how two of them would show two different amounts left.
 */
export function useScopedMoney() {
  const incomes = useIncomes()
  const expenses = useExpenseItems()
  const transactions = useTransactions()
  const scope = useScope('budget')
  const { group, members } = scope
  const family = useFamilyMoney(members)
  const mine = [incomes, expenses, transactions]

  // Mine counts only if the group sees my rows; a line I add to a budget I
  // have not opened would not appear on the page I added it from.
  const owners: BudgetOwner[] | undefined = group
    ? members.filter((m) => m.canEdit && m.level !== 'summary')
    : undefined

  return {
    userId: scope.userId,
    group,
    members,
    owners,
    incomes: (group ? family.incomes : (incomes.data ?? [])) as Line<Income>[],
    expenses: (group
      ? family.expenses
      : (expenses.data ?? [])) as Line<ExpenseItem>[],
    transactions: (group
      ? family.transactions
      : (transactions.data ?? [])) as Line<Transaction>[],
    isPending:
      scope.settling ||
      (group ? family.isPending : mine.some((q) => q.isPending)),
    error:
      scope.failed ??
      (group ? family.error : (mine.find((q) => q.isError)?.error ?? null)),
    retry: () => {
      if (scope.failed) scope.retry()
      else if (group) family.retry()
      else mine.forEach((q) => void q.refetch())
    },
  }
}
