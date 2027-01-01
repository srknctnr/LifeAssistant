import { Lock, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Sheet } from '@/components/Sheet'
import { pillAccent } from '@/components/styles'
import { setHousehold, useHousehold } from '@/features/family/household'

export function HouseholdPicker() {
  const { familyId, name, groups } = useHousehold()
  const [open, setOpen] = useState(false)

  function pick(id: string | null) {
    setHousehold(id)
    setOpen(false)
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className={pillAccent}>
        {familyId ? <Users size={15} /> : <Lock size={14} />}
        <span className="max-w-28 truncate">{name ?? 'Yalnız sen'}</span>
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Kiminle ortak?">
        <p className="mb-4 text-sm text-ink-500">
          Market listesi, yemekler ve yapılacaklar seçtiğin grupla ortak olur.
          Gruptaki herkes görür ve değiştirebilir.
        </p>
        <div className="space-y-2">
          <Option
            active={!familyId}
            label="Yalnız ben"
            onClick={() => pick(null)}
          />
          {groups.map((g) => (
            <Option
              key={g.id}
              active={g.id === familyId}
              label={g.name}
              onClick={() => pick(g.id)}
            />
          ))}
        </div>
        {!groups.length && (
          <p className="mt-4 text-sm text-ink-500">
            Henüz bir grubun yok.{' '}
            <Link
              to="/family"
              className="font-semibold text-brand-600 dark:text-brand-300"
            >
              Grup kur, evdekileri davet et
            </Link>
          </p>
        )}
      </Sheet>
    </>
  )
}

function Option({
  active,
  label,
  onClick,
}: {
  active: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`min-h-12 w-full rounded-2xl px-4 text-left font-semibold ${
        active
          ? 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200'
          : 'bg-ink-50 dark:bg-ink-800'
      }`}
    >
      {label}
    </button>
  )
}
