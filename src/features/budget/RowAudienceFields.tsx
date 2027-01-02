import type { RowAudience } from '@/features/budget/useRowAudience'
import { FamilyVisibilityField } from '@/features/family/FamilyVisibilityField'

export function RowAudienceFields({
  audience,
  ownerLabel,
}: {
  audience: RowAudience
  ownerLabel: string
}) {
  return (
    <>
      {audience.owners.length > 0 && (
        <fieldset>
          <legend className="text-sm font-medium text-ink-700 dark:text-ink-300">
            {ownerLabel}
          </legend>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {audience.owners.map((owner) => (
              <button
                key={owner.userId}
                type="button"
                aria-pressed={audience.ownerId === owner.userId}
                onClick={() => audience.setOwnerId(owner.userId)}
                className={`min-h-11 max-w-full truncate rounded-full px-4 text-sm font-semibold transition-colors ${
                  audience.ownerId === owner.userId
                    ? 'bg-brand-600 text-white'
                    : 'bg-ink-100 text-ink-700 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-200 dark:hover:bg-ink-700'
                }`}
              >
                {owner.isSelf ? 'Ben' : owner.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      {audience.asksVisibility && (
        <FamilyVisibilityField
          value={audience.visible}
          onChange={audience.setVisible}
        />
      )}
    </>
  )
}
