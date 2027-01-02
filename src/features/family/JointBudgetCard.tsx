import { Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { cardClass, pillPrimary, pillSoft } from '@/components/styles'
import type { ModuleShare } from '@/features/family/api'
import { useSetShare } from '@/features/family/hooks'
import type { ScopeGroup } from '@/features/family/scope'
import { jointStatus } from '@/features/family/share-utils'
import { saveErrorMessage } from '@/lib/errors'

const list = new Intl.ListFormat('tr-TR')

/**
 * Who is in this budget, and how far each of them has opened theirs.
 *
 * Everyone opens their own. There is no button here for anybody else's, and
 * the card says where theirs is instead of leaving the total unexplained.
 */
export function JointBudgetCard({
  group,
  userId,
}: {
  group: ScopeGroup
  userId: string
}) {
  const setShare = useSetShare()
  const shareOf = (id: string): ModuleShare | undefined =>
    group.shares.find((s) => s.user_id === id)
  const nameOf = (m: ScopeGroup['members'][number]) =>
    m.profiles?.display_name ?? 'Üye'

  const mine = shareOf(userId)
  const open = jointStatus(mine) === 'joint'
  const others = group.members.filter((m) => m.user_id !== userId)
  const waiting = others.filter(
    (m) => jointStatus(shareOf(m.user_id)) !== 'joint',
  )

  function set(canEdit: boolean) {
    setShare.mutate({
      userId,
      familyId: group.family.id,
      module: 'budget',
      level: 'full',
      canEdit,
    })
  }

  return (
    <section aria-label="Bütçedekiler" className={`${cardClass} mt-4`}>
      <h2 className="flex items-center gap-2 font-semibold">
        <Users size={17} className="text-sky-600 dark:text-sky-300" />
        Bu bütçede kimler var?
      </h2>
      <ul className="mt-2 divide-y divide-ink-100 dark:divide-ink-800">
        {group.members.map((m) => {
          const self = m.user_id === userId
          const status = jointStatus(shareOf(m.user_id))
          return (
            <li key={m.id} className="flex items-baseline gap-3 py-2.5">
              <span className="min-w-0 flex-1 truncate font-medium">
                {self ? 'Sen' : nameOf(m)}
              </span>
              <span className="max-w-[62%] text-right text-sm text-ink-500">
                {(self ? MINE : THEIRS)[status]}
              </span>
            </li>
          )
        })}
      </ul>

      {open ? (
        <button
          onClick={() => set(false)}
          disabled={setShare.isPending}
          className={`${pillSoft} -ml-4`}
        >
          Benimkini düzenlemeye kapat
        </button>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-pretty text-ink-500">
            Açarsan {list.format(others.map(nameOf))} senin gelirini, giderini
            ve harcamalarını görür, ekler, değiştirir ve siler. Büyük alım
            birikimlerini görür ama değiştiremez.
          </p>
          <button
            onClick={() => set(true)}
            disabled={setShare.isPending}
            className={`${pillPrimary} mt-3 w-full`}
          >
            Bütçemi birlikte yönetmeye aç
          </button>
        </div>
      )}
      {setShare.error && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(setShare.error)}
        </p>
      )}
      {waiting.length > 0 && (
        <p className="mt-3 text-sm text-pretty text-ink-500">
          {list.format(waiting.map(nameOf))} kendi bütçesini ancak kendisi
          açabilir: kendi telefonunda en üstte {group.family.name}, sonra Para.
        </p>
      )}
      <Link
        to="/family"
        className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 dark:text-brand-300"
      >
        Grubu yönet
      </Link>
    </section>
  )
}

const MINE = {
  closed: 'Kapalı, toplamda yoksun',
  summary: 'Yalnız toplamların görünüyor',
  ask: 'Yalnız işaretlediklerin görünüyor',
  view: 'Görüyorlar, değiştiremiyorlar',
  joint: 'Birlikte yönetiliyor',
}
const THEIRS = {
  closed: 'Henüz açmadı, toplamda yok',
  summary: 'Yalnız bu ayın toplamları',
  ask: 'Yalnız işaretledikleri',
  view: 'Görebilirsin, değiştiremezsin',
  joint: 'Birlikte yönetiliyor',
}
