import { createClient, type SupabaseClient } from '@supabase/supabase-js'

import { isNativeApp, tellApp } from '@/lib/native-app'
import { supabase } from '@/lib/supabase'

export type SocialProvider = 'google' | 'apple'

const PROVIDERS: SocialProvider[] = ['google', 'apple']

// Must be listed under Redirect URLs in Supabase, like the site itself; the
// Android manifest claims it (docs/kurulum.md)
const APP_RETURN = 'com.lifeassistant.app://auth'

/**
 * Which providers are switched on in Supabase. A button for one that is off
 * would only lead to an error page, and this way turning one on needs no
 * release.
 */
export async function enabledProviders(): Promise<SocialProvider[]> {
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/auth/v1/settings`,
    { headers: { apikey: key } },
  )
  if (!response.ok) throw new Error(`auth settings: ${response.status}`)
  const { external } = (await response.json()) as {
    external?: Record<string, boolean>
  }
  return PROVIDERS.filter((provider) => external?.[provider] === true)
}

/** shells built before sign-in existed cannot bring the answer back */
export const appTooOld = () =>
  isNativeApp && !/LifeAssistantApp\//.test(navigator.userAgent)

// Google refuses to sign anyone in inside an embedded page, so the Android app
// goes through the phone's browser and comes back with a one-time code. Only
// the page that started can use that code (PKCE): another app that grabs the
// return address gets nothing.
//
// This is a second client because the main one must stay on the implicit flow.
// With PKCE there too, a password reset link asked for in the app and opened
// in the mail app's browser would stop working.
let appClient: SupabaseClient | undefined
function forApp(): SupabaseClient {
  appClient ??= createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_ANON_KEY,
    {
      auth: {
        flowType: 'pkce',
        storageKey: 'la-app-sign-in',
        detectSessionInUrl: false,
        autoRefreshToken: false,
        // The verifier has to survive Android closing the app behind the
        // browser. The session must not be kept twice: it is the main client's.
        storage: {
          getItem: (name) => localStorage.getItem(name),
          setItem: (name, value) => {
            if (name.endsWith('-code-verifier'))
              localStorage.setItem(name, value)
          },
          removeItem: (name) => localStorage.removeItem(name),
        },
      },
    },
  )
  return appClient
}

/** leaves for the provider's page; comes back to /auth */
export async function startSocialSignIn(provider: SocialProvider) {
  // without this Google silently reuses whichever account the browser has
  const queryParams =
    provider === 'google' ? { prompt: 'select_account' } : undefined
  if (isNativeApp) {
    const { data, error } = await forApp().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: APP_RETURN,
        skipBrowserRedirect: true,
        queryParams,
      },
    })
    if (error) throw error
    tellApp({ type: 'signIn', url: data.url })
    return
  }
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: `${window.location.origin}${import.meta.env.BASE_URL}auth`,
      queryParams,
    },
  })
  if (error) throw error
}

// a code works once, and an effect may run twice for the same address
let exchange: { code: string; result: Promise<void> } | undefined

/** the app came back from the browser with a code */
export function finishAppSignIn(code: string): Promise<void> {
  if (exchange?.code !== code) {
    exchange = { code, result: exchangeCode(code) }
  }
  return exchange.result
}

async function exchangeCode(code: string) {
  const { data, error } = await forApp().auth.exchangeCodeForSession(code)
  if (error) throw error
  const { error: sessionError } = await supabase.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  })
  if (sessionError) throw sessionError
}

/** what went wrong, when the provider sent the user back without a session */
export function returnedProblem(search: string, hash: string): string | null {
  const query = new URLSearchParams(search)
  const fragment = new URLSearchParams(hash.replace(/^#/, ''))
  const read = (name: string) => query.get(name) ?? fragment.get(name)
  const error = read('error')
  const code = read('error_code')
  if (!error && !code) return null
  if (code === 'otp_expired')
    return 'Bu bağlantının süresi dolmuş. Yenisini isteyebilirsin.'
  if (error === 'access_denied')
    return 'Giriş yarıda kaldı. Tekrar dener misin?'
  return 'Giriş tamamlanamadı. Tekrar dene ya da e-postanla gir.'
}
