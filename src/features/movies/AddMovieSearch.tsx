import { useQuery } from '@tanstack/react-query'
import { Clapperboard, Loader2, Search, Star } from 'lucide-react'
import { useEffect, useState } from 'react'

import { EmptyState } from '@/components/EmptyState'
import { FamilyVisibilityToggle } from '@/features/family/FamilyVisibilityField'
import { MovieForm } from '@/features/movies/MovieForm'
import {
  isSearchConfigured,
  isTmdbConfigured,
  searchMovies,
  tmdbPosterUrl,
  type MovieSearchResult,
} from '@/features/movies/tmdb'
import { resultKey, useAddFromSearch } from '@/features/movies/useAddFromSearch'

export function AddMovieSearch({ onDone }: { onDone: () => void }) {
  const { add, addingKey, error, askMode, familyVisible, setFamilyVisible } =
    useAddFromSearch()
  const [query, setQuery] = useState('')
  const [debounced, setDebounced] = useState('')
  const [manualMode, setManualMode] = useState(!isSearchConfigured)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 400)
    return () => clearTimeout(timer)
  }, [query])

  const results = useQuery({
    queryKey: ['movie-search', debounced],
    queryFn: () => searchMovies(debounced),
    enabled: isSearchConfigured && debounced.length >= 2,
    staleTime: 60_000,
  })

  if (manualMode) {
    return (
      <div className="space-y-4">
        {!isSearchConfigured && (
          <p className="rounded-xl bg-amber-50 p-3.5 text-sm text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            Arama için TMDB ya da OMDb anahtarı gerekiyor; şimdilik filmi elle
            ekleyebilirsin.
          </p>
        )}
        <MovieForm onDone={onDone} />
        {isSearchConfigured && (
          <button
            type="button"
            onClick={() => setManualMode(false)}
            className="text-ink-500 hover:text-brand-600 dark:text-ink-400 dark:hover:text-brand-400 mx-auto block text-sm font-medium transition-colors"
          >
            ← Aramaya dön
          </button>
        )}
      </div>
    )
  }

  async function handlePick(result: MovieSearchResult) {
    const ok = await add(result)
    if (ok) onDone()
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search
          size={16}
          className="text-ink-400 absolute top-1/2 left-3.5 -translate-y-1/2"
        />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={
            isTmdbConfigured ? 'TMDB’de film ara…' : 'IMDb’de film ara…'
          }
          aria-label="Film ara"
          className="border-ink-200 text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:ring-brand-100 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:placeholder:text-ink-500 dark:focus:border-brand-500 dark:focus:ring-brand-500/20 w-full rounded-xl border bg-white py-2.5 pr-4 pl-10 text-sm transition focus:ring-4 focus:outline-none"
        />
      </div>

      {askMode && (
        <FamilyVisibilityToggle
          value={familyVisible}
          onChange={setFamilyVisible}
        />
      )}

      {!isTmdbConfigured && (
        <p className="text-ink-400 text-xs">
          IMDb araması orijinal (İngilizce) film adlarıyla çalışır. TMDB
          anahtarı eklenince Türkçe arama ve vizyondakiler açılır.
        </p>
      )}

      {results.isFetching && (
        <div className="space-y-2">
          <div className="bg-ink-100 dark:bg-ink-800 h-16 animate-pulse rounded-xl" />
          <div className="bg-ink-100 dark:bg-ink-800 h-16 animate-pulse rounded-xl" />
        </div>
      )}

      {results.isError && (
        <p className="text-sm text-red-600 dark:text-red-400">
          Arama başarısız oldu. API anahtarını ve bağlantını kontrol et.
        </p>
      )}

      {!results.isFetching && results.data && results.data.length === 0 && (
        <EmptyState text="Sonuç bulunamadı. Orijinal adıyla aramayı dene." />
      )}

      {!results.isFetching && results.data && results.data.length > 0 && (
        <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
          {results.data.map((result) => {
            const poster = tmdbPosterUrl(result.posterPath)
            const key = resultKey(result)
            return (
              <li key={key}>
                <button
                  onClick={() => handlePick(result)}
                  disabled={addingKey !== null}
                  className="bg-ink-50 hover:bg-brand-50 dark:bg-ink-800 dark:hover:bg-brand-500/10 flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors disabled:opacity-60"
                >
                  {poster ? (
                    <img
                      src={poster}
                      alt=""
                      className="h-14 w-10 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="bg-ink-200 text-ink-400 dark:bg-ink-700 flex h-14 w-10 shrink-0 items-center justify-center rounded-lg">
                      <Clapperboard size={16} />
                    </span>
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {result.title}
                    </span>
                    <span className="text-ink-400 mt-0.5 flex items-center gap-2 text-xs">
                      {result.year && <span>{result.year}</span>}
                      {result.tmdbScore && (
                        <span className="flex items-center gap-0.5 tabular-nums">
                          <Star
                            size={10}
                            fill="currentColor"
                            strokeWidth={0}
                            className="text-amber-400"
                          />
                          {result.tmdbScore.toFixed(1)}
                        </span>
                      )}
                    </span>
                  </span>
                  {addingKey === key && (
                    <Loader2
                      size={16}
                      className="text-brand-500 animate-spin"
                    />
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <button
        type="button"
        onClick={() => setManualMode(true)}
        className="text-ink-500 hover:text-brand-600 dark:text-ink-400 dark:hover:text-brand-400 mx-auto block text-sm font-medium transition-colors"
      >
        Listede yok mu? Elle ekle
      </button>
    </div>
  )
}
