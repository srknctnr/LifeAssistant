import { AnimatePresence, motion } from 'motion/react'
import { useId, useState, type FormEvent } from 'react'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import { Segmented } from '@/components/Segmented'
import { Switch } from '@/components/Switch'
import { TextField } from '@/components/TextField'
import { useAuth } from '@/features/auth/useAuth'
import type { CalendarEvent, EventKind } from '@/features/calendar/api'
import {
  useCreateEvent,
  useDeleteEvent,
  useUpdateEvent,
} from '@/features/calendar/hooks'
import { FamilyVisibilityField } from '@/features/family/FamilyVisibilityField'
import { useHousehold } from '@/features/family/household'
import { useMyShareMode } from '@/features/family/hooks'
import { resolveFamilyVisibility } from '@/features/family/share-utils'
import { useMovies } from '@/features/movies/hooks'
import { filterAndSortMovies } from '@/features/movies/movie-sort'
import { formatClock, todayISO } from '@/lib/dates'
import { isUniqueViolation, saveErrorMessage } from '@/lib/errors'

const fieldClass =
  'w-full rounded-xl border border-ink-200 bg-white px-4 py-3 text-base text-ink-900 transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 focus:outline-none dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:focus:border-brand-500 dark:focus:ring-brand-500/20'

const MOVIE_TITLE_SUGGESTION = 'Film gecesi'

type TimeKind = 'family' | 'me' | 'none'

interface EventFormProps {
  event?: CalendarEvent
  defaultDate?: string
  /** what the place that opened the form already knows */
  defaults?: {
    title?: string
    time?: string
    timeKind?: TimeKind
    categoryId?: string
    kind?: EventKind
  }
  onDone: () => void
}

export function EventForm({
  event,
  defaultDate,
  defaults,
  onDone,
}: EventFormProps) {
  const { session } = useAuth()
  const createEvent = useCreateEvent()
  const updateEvent = useUpdateEvent()
  const deleteEvent = useDeleteEvent()
  const movies = useMovies()
  const shareMode = useMyShareMode('calendar')
  const movieSelectId = useId()

  const [kind, setKind] = useState<EventKind>(
    event?.kind ?? defaults?.kind ?? 'general',
  )
  const [timeKind, setTimeKind] = useState<TimeKind>(
    event ? (event.time_kind ?? 'none') : (defaults?.timeKind ?? 'none'),
  )
  const [title, setTitle] = useState(
    event?.title ??
      defaults?.title ??
      (defaults?.kind === 'movie' ? MOVIE_TITLE_SUGGESTION : ''),
  )
  const [titleTouched, setTitleTouched] = useState(
    Boolean(event ?? defaults?.title),
  )
  const [startsOn, setStartsOn] = useState(
    event?.starts_on ?? defaultDate ?? todayISO(),
  )
  const [hasTime, setHasTime] = useState(
    event ? event.starts_at != null : defaults?.time != null,
  )
  const [time, setTime] = useState(
    event?.starts_at
      ? formatClock(event.starts_at)
      : (defaults?.time ?? '20:00'),
  )
  const [movieId, setMovieId] = useState(event?.movie_id ?? '')
  const [note, setNote] = useState(event?.note ?? '')
  const { familyId } = useHousehold()
  const [familyVisible, setFamilyVisible] = useState(
    event?.is_family_visible ??
      (familyId !== null && defaults?.timeKind !== 'me'),
  )
  const [error, setError] = useState<string | null>(null)

  const isPending =
    createEvent.isPending || updateEvent.isPending || deleteEvent.isPending

  // Best-rated candidates first, so the obvious pick is at the top
  const watchlist = filterAndSortMovies(
    (movies.data ?? []).filter(
      (m) => m.status === 'to_watch' || m.id === event?.movie_id,
    ),
    '',
    'external',
  )

  // Keeps the borrowed title in step with the picked film, so a night named
  // from here reads the same as one named from the Filmler band.
  function suggestedTitle(id: string): string {
    const picked = watchlist.find((m) => m.id === id)
    return picked
      ? `${MOVIE_TITLE_SUGGESTION}: ${picked.title}`
      : MOVIE_TITLE_SUGGESTION
  }

  function handleMovieChange(id: string) {
    setMovieId(id)
    if (!titleTouched) setTitle(suggestedTitle(id))
  }

  // The suggested title is only ever borrowed: switching to a film night
  // fills it in, switching back takes it away again. A title the user typed
  // is never touched in either direction.
  function handleKindChange(next: EventKind) {
    setKind(next)
    if (next === 'movie') {
      if (!titleTouched) setTitle(suggestedTitle(movieId))
    } else {
      if (!titleTouched && title.startsWith(MOVIE_TITLE_SUGGESTION))
        setTitle('')
      setMovieId('') // the DB check constraint forbids a movie on a general event
    }
  }

  async function handleSubmit(formEvent: FormEvent) {
    formEvent.preventDefault()
    setError(null)

    if (!title.trim()) {
      setError('Etkinliğe bir ad ver.')
      return
    }
    if (hasTime && !time) {
      setError('Saati gir ya da "Saat belirt"i kapat.')
      return
    }
    if (!session) return

    const values = {
      kind,
      title: title.trim(),
      starts_on: startsOn,
      starts_at: hasTime ? time : null,
      note: note.trim() || null,
      time_kind: timeKind === 'none' ? null : timeKind,
      category_id: event?.category_id ?? defaults?.categoryId ?? null,
      movie_id: kind === 'movie' ? movieId || null : null,
      is_family_visible: resolveFamilyVisibility(
        shareMode,
        familyVisible,
        event?.is_family_visible,
      ),
    }

    try {
      if (event) {
        await updateEvent.mutateAsync({
          id: event.id,
          patch: values,
          previousMovieId: event.movie_id,
        })
      } else {
        await createEvent.mutateAsync({ user_id: session.user.id, ...values })
      }
      onDone()
    } catch (saveError) {
      setError(
        isUniqueViolation(saveError)
          ? 'Bu film zaten planlı.'
          : saveErrorMessage(saveError),
      )
    }
  }

  async function handleDelete() {
    if (!event) return
    const gone = await askDelete({
      title: `${event.title} silinsin mi?`,
      run: () => deleteEvent.mutateAsync(event),
    })
    if (gone) onDone()
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-700 dark:text-ink-300">
          Tür
        </span>
        <Segmented<EventKind>
          options={[
            { value: 'general', label: 'Genel' },
            { value: 'movie', label: '🎬 Film gecesi' },
          ]}
          value={kind}
          onChange={handleKindChange}
        />
      </div>

      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-ink-700 dark:text-ink-300">
          Kimin zamanı?
        </span>
        <Segmented<TimeKind>
          options={[
            { value: 'none', label: 'Plan' },
            { value: 'family', label: 'Aile' },
            { value: 'me', label: 'Sana ait' },
          ]}
          value={timeKind}
          onChange={setTimeKind}
        />
      </div>

      <TextField
        label="Etkinlik adı"
        required
        placeholder="Anne yemeği, doktor, film gecesi…"
        value={title}
        onChange={(e) => {
          setTitle(e.target.value)
          setTitleTouched(true)
        }}
      />

      <TextField
        label="Tarih"
        type="date"
        required
        value={startsOn}
        onChange={(e) => setStartsOn(e.target.value)}
      />

      <Switch checked={hasTime} onChange={setHasTime} label="Saat belirt" />
      <AnimatePresence initial={false}>
        {hasTime && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 400, damping: 34 }}
            className="overflow-hidden"
          >
            <TextField
              label="Saat"
              type="time"
              required
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {kind === 'movie' && (
        <div className="space-y-1.5">
          <label
            htmlFor={movieSelectId}
            className="block text-sm font-medium text-ink-700 dark:text-ink-300"
          >
            Film
          </label>
          <select
            id={movieSelectId}
            value={movieId}
            onChange={(e) => handleMovieChange(e.target.value)}
            className={fieldClass}
          >
            <option value="">Henüz seçmedim</option>
            {watchlist.map((movie) => (
              <option key={movie.id} value={movie.id}>
                {movie.title}
              </option>
            ))}
          </select>
          <p className="text-xs text-ink-400">
            Seçmezsen Filmler sekmesinde hatırlatırım.
          </p>
        </div>
      )}

      <TextField
        label="Not (isteğe bağlı)"
        placeholder="Nerede, kimlerle…"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />

      {shareMode === 'ask' && (
        <FamilyVisibilityField
          value={familyVisible}
          onChange={setFamilyVisible}
        />
      )}

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      <Button type="submit" isLoading={isPending} className="w-full">
        Kaydet
      </Button>

      {event && (
        <button
          type="button"
          onClick={handleDelete}
          disabled={isPending}
          className="w-full rounded-xl py-2.5 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 disabled:opacity-60 dark:text-red-400 dark:hover:bg-red-500/10"
        >
          Etkinliği sil
        </button>
      )}
    </form>
  )
}
