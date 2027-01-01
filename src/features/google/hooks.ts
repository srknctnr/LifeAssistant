import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  connectGoogle,
  disconnectGoogle,
  googleClientId,
  googleStatus,
  listGoogleEvents,
} from '@/features/google/api'

export const googleStatusKey = ['google-status'] as const
export const googleEventsKey = ['google-events'] as const

/** false until someone sets up a Google client; the rest of the app is whole */
export const isGoogleConfigured = Boolean(googleClientId)

export function useGoogleStatus() {
  return useQuery({
    queryKey: googleStatusKey,
    queryFn: googleStatus,
    enabled: isGoogleConfigured,
    staleTime: 5 * 60_000,
  })
}

export function useGoogleEvents(from: string, to: string) {
  const status = useGoogleStatus()
  return useQuery({
    queryKey: [...googleEventsKey, from, to],
    queryFn: () => listGoogleEvents(from, to),
    enabled: status.data?.connected === true,
    staleTime: 5 * 60_000,
  })
}

interface CodeClient {
  requestCode: () => void
}
interface GoogleIdentity {
  accounts: {
    oauth2: {
      initCodeClient: (config: {
        client_id: string
        scope: string
        ux_mode: 'popup'
        callback: (r: { code?: string; error?: string }) => void
        error_callback: (e: { type: string }) => void
      }) => CodeClient
    }
  }
}

const SCRIPT = 'https://accounts.google.com/gsi/client'

function loadIdentity(): Promise<GoogleIdentity> {
  const ready = () => (window as unknown as { google?: GoogleIdentity }).google
  const existing = ready()
  if (existing?.accounts?.oauth2) return Promise.resolve(existing)
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = SCRIPT
    script.onload = () => {
      const google = ready()
      if (google) resolve(google)
      else reject(new Error('Google penceresi açılamadı.'))
    }
    script.onerror = () =>
      reject(new Error('Google’a ulaşılamadı. Bağlantını kontrol et.'))
    document.head.append(script)
  })
}

// Loaded when the page that has the button opens, not when it is pressed: a
// browser only lets a popup open straight from a tap, and a script download
// in between loses that permission.
export function preloadGoogle() {
  if (isGoogleConfigured) void loadIdentity().catch(() => {})
}

async function askForCode(): Promise<string> {
  const google = await loadIdentity()
  return new Promise((resolve, reject) => {
    google.accounts.oauth2
      .initCodeClient({
        client_id: googleClientId!,
        scope: 'https://www.googleapis.com/auth/calendar.events',
        ux_mode: 'popup',
        callback: (r) =>
          r.code ? resolve(r.code) : reject(new Error('Google izin vermedi.')),
        error_callback: (e) =>
          reject(
            new Error(
              e.type === 'popup_closed'
                ? 'Pencere kapandı, bağlantı kurulmadı.'
                : 'Google penceresi açılamadı.',
            ),
          ),
      })
      .requestCode()
  })
}

export function useConnectGoogle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => connectGoogle(await askForCode()),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: googleStatusKey }),
  })
}

export function useDisconnectGoogle() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: disconnectGoogle,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: googleEventsKey })
      void queryClient.invalidateQueries({ queryKey: googleStatusKey })
    },
  })
}
