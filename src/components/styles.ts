/** Whose time it is. The two hues mean this and nothing else in the app. */
export type Tone = 'family' | 'me' | 'plain' | 'google' | 'film'

export const toneLabel: Record<Tone, string | null> = {
  family: 'Aile',
  me: 'Sana ait',
  plain: null,
  google: 'Google',
  film: 'Film',
}

export const cardClass = 'rounded-3xl bg-white p-5 dark:bg-ink-900'

export const pillClass =
  'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-50'
export const pillPrimary = `${pillClass} bg-brand-600 text-white hover:bg-brand-500`
export const pillSoft = `${pillClass} bg-white text-ink-800 hover:bg-ink-100 dark:bg-ink-800 dark:text-ink-100 dark:hover:bg-ink-700`
export const pillAccent = `${pillClass} bg-brand-100 text-brand-700 hover:bg-brand-200 dark:bg-brand-500/20 dark:text-brand-200`
