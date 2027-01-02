import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'

import { confirmStore } from '@/components/confirm'
import { describeError } from '@/lib/errors'

/** Mounted once, above every sheet. See askDelete. */
export function ConfirmHost() {
  const request = useSyncExternalStore(confirmStore.subscribe, confirmStore.get)
  return (
    <AnimatePresence>
      {request && <ConfirmDialog key="confirm" request={request} />}
    </AnimatePresence>
  )
}

function ConfirmDialog({
  request,
}: {
  request: NonNullable<ReturnType<typeof confirmStore.get>>
}) {
  const box = useRef<HTMLDivElement>(null)
  const keep = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  // Focus lands on the way out, so Enter never deletes, and goes back to
  // where it was when the question closes.
  useEffect(() => {
    const before = document.activeElement
    keep.current?.focus()
    return () => {
      if (before instanceof HTMLElement && before.isConnected) before.focus()
    }
  }, [])

  // On window and in the capture phase: a sheet underneath listens for the
  // same Escape and would close along with the question.
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        if (!busy) request.settle(false)
      }
      if (event.key === 'Tab') {
        const buttons = [
          ...(box.current?.querySelectorAll<HTMLElement>(
            'button:not(:disabled)',
          ) ?? []),
        ]
        if (!buttons.length) return
        event.preventDefault()
        const at = buttons.indexOf(document.activeElement as HTMLElement)
        const step = event.shiftKey ? -1 : 1
        buttons[(at + step + buttons.length) % buttons.length].focus()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [busy, request])

  async function confirm() {
    setBusy(true)
    setFailure(null)
    try {
      await request.run()
      request.settle(true)
    } catch (error) {
      const why = describeError(error)
      setFailure(
        why
          ? `Silinemedi: ${why}`
          : 'Silinemedi. Bağlantını kontrol edip tekrar dene.',
      )
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-6">
      <motion.div
        className="absolute inset-0 bg-ink-900/50 dark:bg-black/70"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => !busy && request.settle(false)}
      />
      <motion.div
        ref={box}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-detail"
        className="relative w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl dark:bg-ink-900"
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96 }}
        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      >
        <p className="text-sm font-medium text-ink-500">Emin misin?</p>
        <h2
          id="confirm-title"
          className="mt-1 text-lg font-semibold text-pretty break-words"
        >
          {request.title}
        </h2>
        <p id="confirm-detail" className="mt-2 text-pretty text-ink-500">
          {request.detail ?? 'Bu işlem geri alınamaz.'}
        </p>
        {failure && (
          <p
            role="alert"
            className="mt-3 text-sm text-red-600 dark:text-red-400"
          >
            {failure}
          </p>
        )}
        <div className="mt-6 flex gap-3">
          <button
            ref={keep}
            type="button"
            disabled={busy}
            onClick={() => request.settle(false)}
            className="min-h-12 flex-1 rounded-full bg-ink-100 font-semibold transition-colors hover:bg-ink-200 disabled:opacity-50 dark:bg-ink-800 dark:hover:bg-ink-700"
          >
            Vazgeç
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void confirm()}
            className="min-h-12 flex-1 rounded-full bg-red-600 font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-50"
          >
            {busy ? 'Bekle…' : (request.action ?? 'Sil')}
          </button>
        </div>
      </motion.div>
    </div>
  )
}
