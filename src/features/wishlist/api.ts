import type { Tables, TablesInsert, TablesUpdate } from '@/lib/database.types'
import { todayISO, toISODate } from '@/lib/dates'
import { currentUserId, supabase } from '@/lib/supabase'

export type WishlistItem = Tables<'wishlist_items'>
export type SavingsGoal = Tables<'savings_goals'>
export type SavingsContribution = Tables<'savings_contributions'>

export interface GoalWithWish extends SavingsGoal {
  wishlist_items: Pick<
    WishlistItem,
    'name' | 'kind' | 'target_date' | 'is_family_visible'
  > | null
}

export async function listWishlistItems(): Promise<WishlistItem[]> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .select('*')
    .eq('user_id', await currentUserId())
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createWishlistItem(
  input: TablesInsert<'wishlist_items'>,
): Promise<WishlistItem> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .insert(input)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateWishlistItem(params: {
  id: string
  patch: TablesUpdate<'wishlist_items'>
}): Promise<WishlistItem> {
  const { data, error } = await supabase
    .from('wishlist_items')
    .update(params.patch)
    .eq('id', params.id)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteWishlistItem(id: string): Promise<void> {
  const { error } = await supabase.from('wishlist_items').delete().eq('id', id)
  if (error) throw error
}

export async function listGoals(): Promise<GoalWithWish[]> {
  const { data, error } = await supabase
    .from('savings_goals')
    .select('*, wishlist_items(name, kind, target_date, is_family_visible)')
    .eq('user_id', await currentUserId())
    .order('created_at', { ascending: true })
  if (error) throw error
  return data as GoalWithWish[]
}

export async function listContributions(): Promise<SavingsContribution[]> {
  const { data, error } = await supabase
    .from('savings_contributions')
    .select('*')
    .eq('user_id', await currentUserId())
    .order('contributed_on', { ascending: false })
  if (error) throw error
  return data
}

export async function addContribution(
  input: TablesInsert<'savings_contributions'>,
): Promise<SavingsContribution> {
  const { data, error } = await supabase
    .from('savings_contributions')
    .insert(input)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function deleteContribution(id: string): Promise<void> {
  const { error } = await supabase
    .from('savings_contributions')
    .delete()
    .eq('id', id)
  if (error) throw error
}

// Pause/resume a goal; the linked budget expense item follows along so a
// paused goal stops counting against the monthly budget
export async function setGoalPaused(params: {
  goal: GoalWithWish
  paused: boolean
}): Promise<void> {
  const { goal, paused } = params
  const { error } = await supabase
    .from('savings_goals')
    .update({ status: paused ? 'paused' : 'active' })
    .eq('id', goal.id)
  if (error) throw error

  if (goal.expense_item_id) {
    const { error: expenseError } = await supabase
      .from('expense_items')
      .update({ is_active: !paused })
      .eq('id', goal.expense_item_id)
    if (expenseError) throw expenseError
  }
}

// Mark a reached goal as done: goal + wish completed, budget item deactivated
export async function completeGoal(goal: GoalWithWish): Promise<void> {
  const { error } = await supabase
    .from('savings_goals')
    .update({ status: 'completed' })
    .eq('id', goal.id)
  if (error) throw error

  if (goal.expense_item_id) {
    const { error: expenseError } = await supabase
      .from('expense_items')
      .update({ is_active: false })
      .eq('id', goal.expense_item_id)
    if (expenseError) throw expenseError
  }

  const { error: wishError } = await supabase
    .from('wishlist_items')
    .update({ status: 'completed' })
    .eq('id', goal.wishlist_item_id)
  if (wishError) throw wishError
}

/**
 * Everything is saved: the budget line stays in this month, which it was part
 * of, and asks for nothing from the next one on.
 */
export async function endGoalLine(goal: GoalWithWish): Promise<void> {
  if (!goal.expense_item_id) return
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1)
  const { error } = await supabase
    .from('expense_items')
    .update({ ended_on: toISODate(next) })
    .eq('id', goal.expense_item_id)
  if (error) throw error
}

// Undo a conversion: removes the goal (what was saved stays with the
// product), ends its budget line and puts the wish back on the active list. A line born this month goes
// away whole; an older one stays in the months it was really set aside in, so
// giving up on a goal does not rewrite last month's budget.
export async function deleteGoal(goal: GoalWithWish): Promise<void> {
  const { error } = await supabase
    .from('savings_goals')
    .delete()
    .eq('id', goal.id)
  if (error) throw error

  if (goal.expense_item_id) {
    const month = todayISO().slice(0, 7)
    const isNew = toISODate(new Date(goal.created_at)).startsWith(month)
    const line = supabase.from('expense_items')
    const { error: expenseError } = await (
      isNew ? line.delete() : line.update({ ended_on: `${month}-01` })
    ).eq('id', goal.expense_item_id)
    if (expenseError) throw expenseError
  }

  const { error: wishError } = await supabase
    .from('wishlist_items')
    .update({ status: 'active' })
    .eq('id', goal.wishlist_item_id)
  if (wishError) throw wishError
}

export interface ConvertParams {
  wishlistItemId: string
  monthlyAmount: number
  targetDate?: string | null
}

// Atomic on the database side: creates the budget expense item and the
// savings goal, then marks the wishlist item as converted (see
// supabase/migrations/20260706020000_add_convert_wishlist_function.sql)
export async function convertWishlistItem({
  wishlistItemId,
  monthlyAmount,
  targetDate,
}: ConvertParams): Promise<string> {
  const { data, error } = await supabase.rpc('convert_wishlist_item', {
    p_wishlist_item_id: wishlistItemId,
    p_monthly_amount: monthlyAmount,
    p_target_date: targetDate ?? null,
  })
  if (error) throw error
  return data
}

export interface UpdateGoalPlanParams {
  goal: GoalWithWish
  targetAmount: number
  monthlyAmount: number
  targetDate: string | null
}

/**
 * Re-plan a live goal without destroying what has already been saved.
 *
 * Until this existed the only way to change a goal's numbers was deleteGoal,
 * and savings_contributions cascades from savings_goals — so correcting a
 * price or catching up after a missed month silently wiped the whole katkı
 * ledger. (Savings belong to the product since 2027.) Re-planning must never touch savings_contributions, and this
 * function does not.
 *
 * Three writes, deliberately not an RPC: every one is an absolute set on a row
 * the user already owns, so a half-applied update is repaired by submitting
 * the same form again. Making it atomic would mean a new definer function and
 * another migration pasted by hand, which is not worth it for that.
 */
export async function updateGoalPlan({
  goal,
  targetAmount,
  monthlyAmount,
  targetDate,
}: UpdateGoalPlanParams): Promise<void> {
  // .select('id') on every write: an RLS-blocked update comes back 204 with no
  // rows and would otherwise look exactly like success
  const { data, error } = await supabase
    .from('savings_goals')
    .update({ target_amount: targetAmount, monthly_amount: monthlyAmount })
    .eq('id', goal.id)
    .select('id')
  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Bu hedefi güncelleme yetkin yok.')
  }

  // the budget line is the goal's shadow in the monthly plan; it has to move
  // with the monthly amount or the budget quietly stops matching the goal
  if (goal.expense_item_id) {
    const { error: expenseError } = await supabase
      .from('expense_items')
      // a line that ended because everything was saved is needed again
      .update({ amount: monthlyAmount, ended_on: null })
      .eq('id', goal.expense_item_id)
    if (expenseError) throw expenseError
  }

  // keep the wish itself honest, so deleting the goal returns a wish that
  // still says what the thing costs and when it is wanted
  const { error: wishError } = await supabase
    .from('wishlist_items')
    .update({ estimated_amount: targetAmount, target_date: targetDate })
    .eq('id', goal.wishlist_item_id)
  if (wishError) throw wishError
}
