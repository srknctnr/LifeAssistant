/**
 * The Android app is a shell around this same site (see android/README.md).
 * It offers one object, LifeApp, that carries strings both ways; in a browser
 * it does not exist and everything here is a no-op.
 */
interface NativeChannel {
  postMessage: (message: string) => void
  onmessage: ((event: { data: string }) => void) | null
}

type Outgoing =
  | { type: 'snapshot'; data: unknown }
  | { type: 'clear' }
  | { type: 'theme'; dark: boolean }
  | { type: 'listen' }
  | { type: 'calendar'; name: string; text: string }
  | { type: 'signIn'; url: string }

const channel = (): NativeChannel | undefined =>
  (globalThis as unknown as { LifeApp?: NativeChannel }).LifeApp

export const isNativeApp = channel() !== undefined

export function tellApp(message: Outgoing) {
  channel()?.postMessage(JSON.stringify(message))
}

/** the phone's own Turkish dictation; null when nothing was said */
export function listenInApp(): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const app = channel()
    if (!app) return resolve(null)
    app.onmessage = ({ data }) => {
      const reply = JSON.parse(data) as {
        type: string
        text?: string
        error?: string
      }
      if (reply.type !== 'heard') return
      if (reply.error) reject(new Error(reply.error))
      else resolve(reply.text ?? null)
    }
    tellApp({ type: 'listen' })
  })
}

/** lets a tapped widget open its page without reloading the app */
export function acceptAppLinks(open: (path: string) => void) {
  if (!isNativeApp) return
  ;(
    globalThis as unknown as { lifeOpen?: (path: string) => boolean }
  ).lifeOpen = (path) => {
    // same-app addresses only; "//host" would leave it
    if (!/^\/(?!\/)/.test(path)) return false
    open(path)
    return true
  }
}
