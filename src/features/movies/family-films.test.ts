import { describe, expect, it } from 'vitest'

import { mergeFilms } from '@/features/movies/family-films'

const film = (title: string, tmdb_id: number | null, status = 'to_watch') => ({
  title,
  tmdb_id,
  status,
})

describe('mergeFilms', () => {
  it('shows a film two people want once, and says who else wants it', () => {
    const out = mergeFilms(
      [film('Dune', 1)],
      [
        { ...film('Dune: Çöl Gezegeni', 1), who: 'Gözde' },
        { ...film('Paddington', 2), who: 'Gözde' },
      ],
    )
    expect(out.map((f) => [f.title, f.who, f.alsoWanted])).toEqual([
      ['Dune', undefined, ['Gözde']],
      ['Paddington', 'Gözde', []],
    ])
  })

  it('keeps my row when I have seen it and they have not', () => {
    const [only] = mergeFilms(
      [film('İyi Film', null, 'watched')],
      [{ ...film('iyi film', 7), who: 'Gözde' }],
    )
    expect([only.status, only.alsoWanted]).toEqual(['watched', ['Gözde']])
  })

  it('does not join two films that only share a name', () => {
    expect(
      mergeFilms([film('Oldboy', 1)], [{ ...film('Oldboy', 2), who: 'A' }]),
    ).toHaveLength(2)
  })
})
