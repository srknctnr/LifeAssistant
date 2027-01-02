/** Where a product just added stands among the others. */
export function PlacePicker({
  name,
  others,
  onPick,
}: {
  name: string
  others: string[]
  /** counted from 0 */
  onPick: (to: number) => void
}) {
  const option =
    'flex min-h-13 w-full items-center gap-3 rounded-2xl bg-ink-100 px-4 text-left font-medium dark:bg-ink-800'
  return (
    <div>
      <p className="mb-4 text-sm text-pretty text-ink-500">
        {name} eklendi. Senin için ne kadar önemli? Sonra sürükleyerek
        değiştirebilirsin.
      </p>
      <ol className="space-y-2">
        {['En önemlisi bu', ...others.map((o) => `${o} bundan önemli`)].map(
          (label, i) => (
            <li key={i}>
              <button onClick={() => onPick(i)} className={option}>
                <span className="w-6 font-display font-bold text-ink-400 tabular-nums">
                  {i + 1}
                </span>
                <span className="truncate">{label}</span>
              </button>
            </li>
          ),
        )}
      </ol>
    </div>
  )
}
