import { monthlyAfter, monthsTo, paidInMonth } from '@/features/purchases/plan'
import type { GoalWithWish, SavingsContribution } from '@/features/wishlist/api'
import { useEndGoalLine, useUpdateGoalPlan } from '@/features/wishlist/hooks'

/**
 * What a plan asks for once its savings are `saved`: null when that is what
 * it asks for already. 0 means everything is there.
 */
export function newMonthly(input: {
  goal: GoalWithWish
  saved: number
  paidThisMonth: number
  today?: Date
}): number | null {
  const { goal, saved, paidThisMonth } = input
  const today = input.today ?? new Date()
  if (saved >= goal.target_amount) return 0
  const key = goal.wishlist_items?.target_date?.slice(0, 7)
  // no month to aim at, or one already here: the monthly amount is all the
  // plan there is, and working it out again would ask for everything at once
  if (!key || monthsTo(key, today) < 1) return null
  const next = monthlyAfter({
    price: goal.target_amount,
    saved,
    paidThisMonth,
    monthly: goal.monthly_amount,
    key,
    today,
  })
  return next === goal.monthly_amount ? null : next
}

/** Brings the plan and its line in the budget to a new monthly amount. */
export function useReplan() {
  const update = useUpdateGoalPlan()
  const end = useEndGoalLine()
  return async (goal: GoalWithWish, monthly: number | null) => {
    if (monthly === null) return
    if (monthly === 0) await end.mutateAsync(goal)
    else {
      await update.mutateAsync({
        goal,
        targetAmount: goal.target_amount,
        monthlyAmount: monthly,
        targetDate: goal.wishlist_items?.target_date ?? null,
      })
    }
  }
}

export const paidNow = (
  contributions: SavingsContribution[],
  goal: GoalWithWish,
) => paidInMonth(contributions, goal, new Date())
