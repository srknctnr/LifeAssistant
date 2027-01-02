import { Segmented } from '@/components/Segmented'
import { setHousehold, useHousehold } from '@/features/family/household'

/** "Ben | Ailem", above every page. Nobody to share with, nothing to choose. */
export function ViewSwitch({ className = '' }: { className?: string }) {
  const { familyId, name, groups } = useHousehold()
  if (!groups.length && !familyId) return null
  return (
    <div
      role="group"
      aria-label="Kimin görünümü"
      className={`mb-5 md:max-w-sm ${className}`}
    >
      <Segmented
        options={[
          { value: 'me', label: 'Ben' },
          ...(groups.length
            ? groups.map((g) => ({ value: g.id, label: g.name }))
            : // the stored group, until its name is known
              [{ value: familyId!, label: name! }]),
        ]}
        value={familyId ?? 'me'}
        onChange={(next) => setHousehold(next === 'me' ? null : next)}
      />
    </div>
  )
}
