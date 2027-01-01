import type { ReactNode } from 'react'

export const cardClass = 'rounded-3xl bg-white p-5 dark:bg-ink-900'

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
        {sub && <p className="text-ink-500 mt-1 text-sm">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

/** Whose time it is. The two hues mean this and nothing else in the app. */
export type Tone = 'family' | 'me' | 'plain' | 'google' | 'film'

const toneClass: Record<Tone, string> = {
  family: 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200',
  me: 'bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200',
  plain: 'bg-ink-100 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
  google:
    'border border-ink-200 text-ink-500 dark:border-ink-700 dark:text-ink-400',
  film: 'bg-brand-100 text-brand-800 dark:bg-brand-500/20 dark:text-brand-200',
}

export const toneLabel: Record<Tone, string | null> = {
  family: 'Aile',
  me: 'Sana ait',
  plain: null,
  google: 'Google',
  film: 'Film',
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

export const pillClass =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50'
export const pillPrimary = `${pillClass} bg-brand-600 text-white hover:bg-brand-500`
export const pillSoft = `${pillClass} bg-white text-ink-800 hover:bg-ink-100 dark:bg-ink-800 dark:text-ink-100 dark:hover:bg-ink-700`
export const pillAccent = `${pillClass} bg-brand-100 text-brand-700 hover:bg-brand-200 dark:bg-brand-500/20 dark:text-brand-200`
