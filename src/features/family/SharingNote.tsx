import { X } from 'lucide-react'
import { useState } from 'react'

import { pillPrimary } from '@/components/styles'
import type { FamilyModule } from '@/features/family/api'
import { useSetShare } from '@/features/family/hooks'
import { useScope } from '@/features/family/scope'
import { useDismissed } from '@/features/today/useDismissed'
import { saveErrorMessage } from '@/lib/errors'

const list = new Intl.ListFormat('tr-TR')
const NAMES = {
  calendar: 'takvimini ve hobilerini',
  movies: 'filmlerini',
  wishlist: 'büyük alımlarını',
}

/**
 * Why the family view may be missing something, where it is missing.
 *
 * My own half has a button. Theirs does not: nobody opens somebody else's.
 */
export function SharingNote({
  module,
  onlyMine,
}: {
  module?: keyof typeof NAMES
  onlyMine?: boolean
}) {
  const scopes = {
    calendar: useScope('calendar'),
    movies: useScope('movies'),
    wishlist: useScope('wishlist'),
  }
  const setShare = useSetShare()
  const { dismissed, dismiss } = useDismissed()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { group, userId, settling, failed } = scopes.calendar
  if (!group || !userId || settling || failed) return null

  const closed = (Object.keys(NAMES) as (keyof typeof NAMES)[]).filter(
    (m) => scopes[m].members.find((x) => x.isSelf)?.level !== 'full',
  )
  const key = `share-${group.family.id}`
  const withheld =
    module && !onlyMine
      ? group.members
          .filter((m) => m.user_id !== userId)
          .filter(
            (m) =>
              scopes[module].members.find((x) => x.userId === m.user_id)
                ?.level !== 'full',
          )
          .map((m) => m.profiles?.display_name ?? 'Üye')
      : []

  async function openAll() {
    setSaving(true)
    setError(null)
    try {
      for (const m of closed) {
        await setShare.mutateAsync({
          userId: userId!,
          familyId: group!.family.id,
          module: m as FamilyModule,
          level: 'full',
        })
      }
    } catch (failure) {
      setError(saveErrorMessage(failure))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {closed.length > 0 && !dismissed.includes(key) && (
        <section
          aria-label="Aileye açmadıkların"
          className="mt-5 flex items-start gap-2 rounded-3xl bg-sky-100 p-5 dark:bg-sky-500/15"
        >
          <div className="min-w-0 flex-1">
            <p className="font-medium text-pretty text-sky-950 dark:text-sky-100">
              {group.family.name} senin{' '}
              {list.format(closed.map((m) => NAMES[m]))} tam göremiyor.
            </p>
            <p className="mt-1 text-sm text-pretty text-sky-900 dark:text-sky-200">
              Açarsan eskiler de görünür, ama yalnız sen değiştirebilirsin.
              Bütçen buna dahil değil.
            </p>
            <button
              onClick={() => void openAll()}
              disabled={saving}
              className={`${pillPrimary} mt-3`}
            >
              Aileye aç
            </button>
            {error && (
              <p
                role="alert"
                className="mt-2 text-sm text-red-700 dark:text-red-300"
              >
                {error}
              </p>
            )}
          </div>
          <button
            onClick={() => dismiss(key)}
            aria-label="Şimdi değil"
            className="-mt-2 -mr-2 flex h-11 w-11 items-center justify-center text-sky-900 dark:text-sky-200"
          >
            <X size={17} />
          </button>
        </section>
      )}
      {withheld.length > 0 && module && (
        <p className="mt-4 px-2 text-sm text-pretty text-ink-500">
          {list.format(withheld)} {NAMES[module]} tam açmadı, burada eksik
          olabilir. Bunu kendi telefonunda açabilir.
        </p>
      )}
    </>
  )
}
