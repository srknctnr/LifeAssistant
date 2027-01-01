import { supabase } from '@/lib/supabase'

export interface GoogleEvent {
  id: string
  title: string
  date: string
  /** null = all day */
  time: string | null
}

export interface GoogleEventInput {
  id: string
  title: string
  starts_on: string
  starts_at: string | null
  note: string | null
}

export const googleClientId: string | undefined =
  import.meta.env.VITE_GOOGLE_CLIENT_ID || undefined

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('google-calendar', {
    body: {
      ...body,
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    },
  })
  if (error) {
    // the function answers errors as { error: '<Türkçe>' }; the client only
    // says "non-2xx", which tells the user nothing
    const response = (error as { context?: unknown }).context
    if (response instanceof Response) {
      const detail = (await response.json().catch(() => null)) as {
        error?: string
      } | null
      if (detail?.error) throw new Error(detail.error)
    }
    throw new Error('Google Takvim sunucusuna ulaşılamadı.')
  }
  return data as T
}

export const googleStatus = () =>
  call<{ connected: boolean }>({ action: 'status' })
export const connectGoogle = (code: string) =>
  call<{ connected: boolean }>({ action: 'connect', code })
export const disconnectGoogle = () =>
  call<{ connected: boolean }>({ action: 'disconnect' })
export const listGoogleEvents = (from: string, to: string) =>
  call<{ events: GoogleEvent[] }>({ action: 'list', from, to }).then(
    (r) => r.events,
  )
export const pushGoogleEvents = (events: GoogleEventInput[]) =>
  call<{ pushed: number }>({ action: 'push', events })
export const removeGoogleEvent = (id: string) =>
  call<{ removed: boolean }>({ action: 'remove', id })
