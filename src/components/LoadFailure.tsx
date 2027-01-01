import { RotateCw } from 'lucide-react'

import { describeError } from '@/lib/errors'

/**
 * What a section shows when it could not ask, rather than what it shows when
 * the answer was "nothing".
 *
 * Those two were the same render almost everywhere: `data ?? []` turns a
 * dropped request into an empty array, and the empty state then tells the user
 * they have no wishes, no films, no reminders — about their own data, on a
 * phone that simply lost signal. This is the third branch.
 */
export function LoadFailure({
  what,
  error,
  onRetry,
}: {
  /** what could not be loaded, in Turkish and capitalised: "İstekler" */
  what: string
  error?: unknown
  onRetry?: () => void
}) {
  const detail = describeError(error)

  return (
    <div className="border-ink-200 dark:border-ink-800 rounded-2xl border border-dashed p-5 text-center">
      <p className="text-ink-600 dark:text-ink-300 text-sm font-medium">
        {what} yüklenemedi
      </p>
      <p className="text-ink-400 mx-auto mt-1 max-w-xs text-sm">
        {detail ??
          'Bağlantını kontrol et; olmayan veriyi varmış gibi göstermiyoruz.'}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="bg-ink-100 text-ink-600 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-300 dark:hover:bg-ink-700 mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors"
        >
          <RotateCw size={13} /> Tekrar dene
        </button>
      )}
    </div>
  )
}
