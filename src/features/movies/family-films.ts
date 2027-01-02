import { foldTr } from '@/lib/turkish'

interface Film {
  title: string
  tmdb_id: number | null
}

/** one film of the family's list; `who` is missing on my own rows */
export type FamilyFilm<T> = T & { who?: string; alsoWanted: string[] }

const same = (a: Film, b: Film) =>
  a.tmdb_id !== null && b.tmdb_id !== null
    ? a.tmdb_id === b.tmdb_id
    : foldTr(a.title) === foldTr(b.title)

/**
 * Everyone's films as one list. The same film is one row: mine when I have
 * it, because that is the one I can rate, with the others' wish to see it
 * kept beside it.
 */
export function mergeFilms<T extends Film & { status: string }>(
  mine: T[],
  theirs: (T & { who: string })[],
): FamilyFilm<T>[] {
  const out: FamilyFilm<T>[] = mine.map((m) => ({ ...m, alsoWanted: [] }))
  for (const film of theirs) {
    const known = out.find((m) => same(m, film))
    if (!known) out.push({ ...film, alsoWanted: [] })
    else if (film.status === 'to_watch' && film.who !== known.who) {
      known.alsoWanted.push(film.who)
    }
  }
  return out
}
