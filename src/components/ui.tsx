import type { ReactNode } from 'react'

import type { Tone } from '@/components/styles'

export function PageTitle({
  children,
  sub,
  action,
}: {
  children: ReactNode
  sub?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-bold tracking-tight">
          {children}
        </h1>
        {sub && <p className="mt-1 text-sm text-ink-500">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

const toneClass: Record<Tone, string> = {
  family: 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200',
  me: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  plain: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
  google:
    'border border-ink-200 text-ink-500 dark:border-ink-700 dark:text-ink-400',
  film: 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200',
}

export function Chip({
  tone = 'plain',
  children,
}: {
  tone?: Tone
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex max-w-full items-center gap-1 rounded-full px-3 py-1.5 text-[13px] font-medium ${toneClass[tone]}`}
    >
      {children}
    </span>
  )
}
