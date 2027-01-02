// A new release reaches an open page.
//
// The worker fetches a release in the background and takes over at once, but
// the page already on screen stays the old one. Left alone, everyone saw the
// previous app on the first visit after a release, with its page files gone
// from the cache. So the page reloads itself, unless that would cost the user
// something they were typing.

const RETRY_KEY = 'la-chunk-reload'

/** nothing half-written on screen that a reload would throw away */
export function isSafeToReload(doc: Document, path: string): boolean {
  if (/\/(week\/plan|say)\/?$/.test(path)) return false
  if (doc.querySelector('[role="dialog"], [role="alertdialog"]')) return false
  return ![
    ...doc.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
      'input, textarea',
    ),
  ].some(
    (field) =>
      !['checkbox', 'radio', 'hidden'].includes(field.type) &&
      field.value !== '',
  )
}

export function keepUpToDate(): void {
  // a page file of an older release is gone: the new release has its own
  window.addEventListener('vite:preloadError', (event) => {
    const last = Number(sessionStorage.getItem(RETRY_KEY))
    if (Date.now() - last < 30_000) return
    sessionStorage.setItem(RETRY_KEY, String(Date.now()))
    event.preventDefault()
    window.location.reload()
  })

  const worker = navigator.serviceWorker
  if (!worker) return

  // public/refresh-old-pages.js asks who can look after themselves
  worker.addEventListener('message', (event) => {
    if (event.data === 'can-you-reload') event.ports[0]?.postMessage('yes')
  })
  worker.startMessages()

  let waiting = false
  // the first worker ever brings no new release, only offline support
  let installed = worker.controller !== null
  const reloadIfSafe = () => {
    if (!waiting || !isSafeToReload(document, window.location.pathname)) return
    waiting = false
    window.location.reload()
  }
  worker.addEventListener('controllerchange', () => {
    waiting = installed
    installed = true
    reloadIfSafe()
  })
  // an installed app can stay open for days without ever being "opened"
  document.addEventListener('visibilitychange', () => {
    reloadIfSafe()
    if (document.visibilityState === 'visible') {
      void worker.ready.then((r) => r.update()).catch(() => {})
    }
  })
}
