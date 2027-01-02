import type { ExpenseItem, Income, Transaction } from '@/features/budget/api'
import type {
  FamilyMembership,
  FamilyModule,
  MemberBudgetSummary,
  ModuleShare,
  ShareLevel,
} from '@/features/family/api'

export interface ModuleMember {
  userId: string
  name: string
  isSelf: boolean
  level: ShareLevel
  /** may I add, change and delete this member's rows? */
  canEdit: boolean
}

// The members of a family who opened a module, with their share level
export function moduleMembers(
  members: FamilyMembership[],
  shares: ModuleShare[],
  module: FamilyModule,
  myUserId: string | undefined,
): ModuleMember[] {
  return members.flatMap((member) => {
    const share = shares.find(
      (s) => s.user_id === member.user_id && s.module === module,
    )
    if (!share) return []
    return [
      {
        userId: member.user_id,
        name: member.profiles?.display_name ?? 'Üye',
        isSelf: member.user_id === myUserId,
        level: share.level,
        canEdit:
          member.user_id === myUserId ||
          (share.level === 'full' && share.can_edit),
      },
    ]
  })
}

/** Whose line it is, and whether I may change it. */
export interface Owned {
  ownerName: string
  ownerIsSelf: boolean
  canEdit: boolean
}

export interface FamilyMoney {
  incomes: (Income & Owned)[]
  expenses: (ExpenseItem & Owned)[]
  transactions: (Transaction & Owned)[]
}

export interface MemberMoney {
  member: ModuleMember
  incomes?: Income[]
  expenses?: ExpenseItem[]
  transactions?: Transaction[]
  summary?: MemberBudgetSummary
}

// My own queries return every row (owner policy). Apply my share level so
// the family space shows exactly what the family actually sees; co-member
// rows arrive pre-filtered by RLS.
export function visibleRows<T extends { is_family_visible: boolean }>(
  rows: T[],
  member: ModuleMember,
): T[] {
  if (!member.isSelf || member.level === 'full') return rows
  return rows.filter((row) => row.is_family_visible)
}

/**
 * The group's budget as plain rows, so the money page reads it with the very
 * functions it uses for one person and the two cannot disagree.
 *
 * Someone who shares only totals has no rows to give. Their three totals
 * become one-off lines of this month: counted wherever this month is counted,
 * absent from the months we were never told about.
 */
export function combineFamilyMoney(
  parts: MemberMoney[],
  month: string,
): FamilyMoney {
  const out: FamilyMoney = { incomes: [], expenses: [], transactions: [] }

  for (const { member, summary, ...rows } of parts) {
    const own = { ownerName: member.name, ownerIsSelf: member.isSelf }

    if (member.level === 'summary') {
      if (!summary) continue
      // dated the 1st, so a month of spending is never read as spent today
      const day = `${month}-01`
      const base = {
        ...own,
        canEdit: false,
        user_id: member.userId,
        currency: 'TRY',
        is_family_visible: false,
        created_at: `${day}T00:00:00Z`,
        updated_at: `${day}T00:00:00Z`,
      }
      const line = { past_values: [], ended_on: null, corrected_at: null }
      const id = (kind: string) => `summary-${member.userId}-${kind}`
      if (summary.income > 0) {
        out.incomes.push({
          ...base,
          ...line,
          id: id('income'),
          name: 'Gelir toplamı',
          amount: summary.income,
          salary_day: null,
          income_date: day,
          auto_renew: false,
        })
      }
      if (summary.planned > 0) {
        out.expenses.push({
          ...base,
          ...line,
          id: id('planned'),
          name: 'Gider toplamı',
          amount: summary.planned,
          period: 'once',
          expense_date: day,
          installments: null,
          category: null,
          source: 'manual',
          is_active: true,
        })
      }
      if (summary.spent > 0) {
        out.transactions.push({
          ...base,
          id: id('spent'),
          amount: summary.spent,
          spent_on: day,
          category: null,
          note: 'Harcama toplamı',
          shared_expense_id: null,
        })
      }
      continue
    }

    for (const row of visibleRows(rows.incomes ?? [], member)) {
      out.incomes.push({ ...row, ...own, canEdit: member.canEdit })
    }
    for (const row of visibleRows(rows.expenses ?? [], member)) {
      out.expenses.push({
        ...row,
        ...own,
        // a goal writes its own line; nobody edits it from the budget
        canEdit: member.canEdit && row.source === 'manual',
      })
    }
    for (const row of visibleRows(rows.transactions ?? [], member)) {
      out.transactions.push({
        ...row,
        ...own,
        // their share of a group expense follows their own wallet button
        canEdit: member.canEdit && (member.isSelf || !row.shared_expense_id),
      })
    }
  }

  out.transactions.sort((a, b) => b.spent_on.localeCompare(a.spent_on))
  return out
}
