import type { Tables } from '@/lib/database.types'
import { currentUserId, supabase } from '@/lib/supabase'

export type Activity = Tables<'activities'>

export async function listActivities(): Promise<Activity[]> {
  const { data, error } = await supabase
    .from('activities')
    .select('*')
    .order('created_at', { ascending: true })
  if (error) throw error
  return data
}

export async function createActivity(params: {
  title: string
  timeKind: 'family' | 'me'
  familyId: string | null
}): Promise<void> {
  const { error } = await supabase.from('activities').insert({
    user_id: await currentUserId(),
    // "sana ait" is nobody else's list, whatever the household is
    family_id: params.timeKind === 'family' ? params.familyId : null,
    title: params.title,
    time_kind: params.timeKind,
  })
  if (error) throw error
}

export async function setActivityDone(params: {
  id: string
  doneOn: string | null
}): Promise<void> {
  const { data, error } = await supabase
    .from('activities')
    .update({ done_on: params.doneOn })
    .eq('id', params.id)
    .select('id')
  if (error) throw error
  if (!data?.length) throw new Error('Bunu değiştirme yetkin yok.')
}

export async function deleteActivity(id: string): Promise<void> {
  const { error } = await supabase.from('activities').delete().eq('id', id)
  if (error) throw error
}
