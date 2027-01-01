import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'

interface SectionProps {
  title: string
  onAdd?: () => void
  /** shown at the right of the heading, e.g. a total */
  aside?: ReactNode
  children: ReactNode
}

export function Section({ title, onAdd, aside, children }: SectionProps) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {aside}
        {onAdd && (
          <button
            onClick={onAdd}
            aria-label={`${title} ekle`}
            className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-50 text-brand-600 transition-colors hover:bg-brand-100 dark:bg-brand-500/10 dark:text-brand-400 dark:hover:bg-brand-500/20"
          >
            <Plus size={17} strokeWidth={2.4} />
          </button>
        )}
      </div>
      {children}
    </section>
  )
}
