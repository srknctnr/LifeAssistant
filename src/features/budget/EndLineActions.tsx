import { useState } from 'react'

import { askDelete } from '@/components/confirm'
import { useEndBudgetLine } from '@/features/budget/hooks'
import { todayISO, toISODate } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'

/** two ways out of a budget line, because they mean different things */
export function EndLineActions({
  table,
  row,
  recurring,
  detail,
  onDelete,
  onDone,
}: {
  table: 'incomes' | 'expense_items'
  row: { id: string; name: string; created_at: string }
  recurring: boolean
  /** what else goes when it is deleted */
  detail?: string
  onDelete: () => Promise<unknown>
  onDone: () => void
}) {
  const end = useEndBudgetLine()
  const [error, setError] = useState<string | null>(null)
  const hasPast =
    recurring &&
    toISODate(new Date(row.created_at)).slice(0, 7) < todayISO().slice(0, 7)

  async function run(action: () => Promise<unknown>) {
    setError(null)
    try {
      await action()
      onDone()
    } catch (failure) {
      setError(saveErrorMessage(failure))
    }
  }

  return (
    <div className="mt-2 border-t border-ink-100 pt-3 dark:border-ink-800">
      {hasPast && (
        <button
          type="button"
          onClick={() =>
            run(() => end.mutateAsync({ table, id: row.id, ended: true }))
          }
          className="min-h-11 w-full rounded-xl text-sm font-semibold text-ink-700 hover:bg-ink-50 dark:text-ink-200 dark:hover:bg-ink-800"
        >
          Bitti, bu aydan itibaren sayma
        </button>
      )}
      <button
        type="button"
        onClick={async () => {
          const gone = await askDelete({
            title: `${row.name} silinsin mi?`,
            detail: hasPast
              ? 'Geçmiş aylardan da silinir. Yalnız bundan sonrası için “Bitti” seçeneğini kullan.'
              : detail,
            run: onDelete,
          })
          if (gone) onDone()
        }}
        className="min-h-11 w-full rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
      >
        {hasPast ? 'Hiç olmamış gibi sil (geçmişten de)' : 'Sil'}
      </button>
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
    </div>
  )
}
