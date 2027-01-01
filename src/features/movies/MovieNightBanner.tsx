import { Clapperboard } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'

import { Sheet } from '@/components/Sheet'
import { useEvents, useUpdateEvent } from '@/features/calendar/hooks'
import { useMovies } from '@/features/movies/hooks'
import { filterAndSortMovies } from '@/features/movies/movie-sort'
import { tmdbPosterUrl } from '@/features/movies/tmdb'
import { todayISO } from '@/lib/dates'
import { isUniqueViolation, saveErrorMessage } from '@/lib/errors'

const bandDayLabel = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
})

// A movie-kind event with no film picked yet is the whole feature: the
// calendar asks the question, this band answers it.
export function MovieNightBanner() {
  const events = useEvents()
  const movies = useMovies()
  const updateEvent = useUpdateEvent()
  const [pickOpen, setPickOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const eventRows = events.data ?? []
  const next = eventRows
    .filter(
      (e) =>
        e.kind === 'movie' && e.movie_id === null && e.starts_on >= todayISO(),
    )
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0]

  if (!next) return null

  // one event per movie (events_user_movie_unique), so films another night
  // already booked are not offered here
  const booked = new Set(
    eventRows.flatMap((e) => (e.movie_id ? [e.movie_id] : [])),
  )
  const watchlist = filterAndSortMovies(
    (movies.data ?? []).filter(
      (m) => m.status === 'to_watch' && !booked.has(m.id),
    ),
    '',
    'external',
  )

  async function pick(movieId: string, title: string) {
    if (!next) return
    setError(null)
    try {
      await updateEvent.mutateAsync({
        id: next.id,
        patch: { movie_id: movieId, title: `Film gecesi: ${title}` },
        previousMovieId: null,
      })
      setPickOpen(false)
    } catch (pickError) {
      setError(
        isUniqueViolation(pickError)
          ? 'Bu film başka bir gecede planlı.'
          : saveErrorMessage(pickError),
      )
    }
  }

  return (
    <>
      <motion.button
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={() => setPickOpen(true)}
        className="bg-brand-50 hover:bg-brand-100 dark:bg-brand-500/10 dark:hover:bg-brand-500/20 mt-4 flex w-full items-center gap-3 rounded-2xl p-4 text-left transition-colors"
      >
        <span className="text-brand-600 dark:bg-brand-500/20 dark:text-brand-300 shrink-0 rounded-xl bg-white/70 p-2.5">
          <Clapperboard size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-brand-700 dark:text-brand-300 block text-sm font-semibold">
            🎬 {bandDayLabel.format(new Date(next.starts_on))} film gecen var
          </span>
          <span className="text-brand-600/80 dark:text-brand-400/80 mt-0.5 block text-xs">
            Listenden seç, film günü otomatik ayarlansın.
          </span>
        </span>
      </motion.button>

      <Sheet
        open={pickOpen}
        onClose={() => setPickOpen(false)}
        title="Film gecesine film seç"
      >
        {error && (
          <p className="mb-3 text-sm text-red-600 dark:text-red-400">{error}</p>
        )}
        {watchlist.length === 0 ? (
          <p className="text-ink-500 dark:text-ink-400 text-sm">
            Seçilebilecek film yok. Önce izleme listene bir film ekle.
          </p>
        ) : (
          <ul className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {watchlist.map((movie) => {
              const poster = tmdbPosterUrl(movie.poster_path)
              return (
                <li key={movie.id}>
                  <button
                    onClick={() => pick(movie.id, movie.title)}
                    disabled={updateEvent.isPending}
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
                        {movie.title}
                      </span>
                      {movie.genres.length > 0 && (
                        <span className="text-ink-400 mt-0.5 block truncate text-xs">
                          {movie.genres.slice(0, 2).join(', ')}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Sheet>
    </>
  )
}
