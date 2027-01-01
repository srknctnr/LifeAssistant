import type { Tables } from '@/lib/database.types'
import { toISODate } from '@/lib/dates'
import { currentUserId, supabase } from '@/lib/supabase'

export type Meal = Tables<'meals'>
export type ShoppingItem = Tables<'shopping_items'>

// Everything the reader may see comes back in one query and the page picks the
// household: RLS already limits it to "mine or my groups'".
export async function listMeals(): Promise<Meal[]> {
  const from = new Date()
  // far enough back to be a recipe book of the user's own dinners
  from.setDate(from.getDate() - 120)
  const { data, error } = await supabase
    .from('meals')
    .select('*')
    .gte('planned_on', toISODate(from))
    .order('planned_on', { ascending: true })
  if (error) throw error
  return data
}

export interface PlanMealInput {
  date: string
  title: string
  ingredients: string[]
  minutes: number | null
  familyId: string | null
}

export async function planMeal(input: PlanMealInput): Promise<string> {
  const { data, error } = await supabase.rpc('plan_meal', {
    p_planned_on: input.date,
    p_title: input.title,
    p_ingredients: input.ingredients,
    p_minutes: input.minutes,
    p_family_id: input.familyId,
  })
  if (error) throw error
  return data
}

export async function deleteMeal(id: string): Promise<void> {
  const { error } = await supabase.from('meals').delete().eq('id', id)
  if (error) throw error
}

export async function listShoppingItems(): Promise<ShoppingItem[]> {
  // Ingredients of dinners long past are kept but never shown. Left in the
  // query they would fill the server's 1000-row page within months, and the
  // rows cut off would be the newest: items saved and then not there.
  const recent = new Date(Date.now() - 60 * 86_400_000).toISOString()
  const { data, error } = await supabase
    .from('shopping_items')
    .select('*')
    .or(`meal_id.is.null,created_at.gte.${recent}`)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data.reverse()
}

export async function addShoppingItems(params: {
  names: string[]
  familyId: string | null
}): Promise<void> {
  const userId = await currentUserId()
  const { error } = await supabase.from('shopping_items').insert(
    params.names.map((name) => ({
      user_id: userId,
      family_id: params.familyId,
      name: name.trim(),
    })),
  )
  if (error) throw error
}

export async function setShoppingDone(params: {
  ids: string[]
  done: boolean
}): Promise<void> {
  const { data, error } = await supabase
    .from('shopping_items')
    .update({ done_at: params.done ? new Date().toISOString() : null })
    .in('id', params.ids)
    .select('id')
  if (error) throw error
  // an update RLS refuses comes back empty and would look like success
  if (!data?.length) throw new Error('Bu listeyi değiştirme yetkin yok.')
}

export async function deleteShoppingItems(ids: string[]): Promise<void> {
  const { error } = await supabase.from('shopping_items').delete().in('id', ids)
  if (error) throw error
}
