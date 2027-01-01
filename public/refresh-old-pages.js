// Runs inside the service worker when a release takes over. Pages from before
// src/lib/app-update.ts cannot reload themselves and would keep showing the
// previous app; the ones that can, answer, and are left to choose the moment.
self.addEventListener('activate', () => {
  setTimeout(async () => {
    const pages = await self.clients.matchAll({ type: 'window' })
    for (const page of pages) {
      const answered = await new Promise((resolve) => {
        const { port1, port2 } = new MessageChannel()
        port1.onmessage = () => resolve(true)
        setTimeout(() => resolve(false), 1500)
        page.postMessage('can-you-reload', [port2])
      })
      if (!answered) page.navigate(page.url).catch(() => {})
    }
  }, 300)
})
