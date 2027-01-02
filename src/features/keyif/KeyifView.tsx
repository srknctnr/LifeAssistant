import { Check, Clapperboard, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { LoadFailure } from '@/components/LoadFailure'
import { Segmented } from '@/components/Segmented'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass, pillAccent, pillPrimary } from '@/components/styles'
import { Chip } from '@/components/ui'
import { useAuth } from '@/features/auth/useAuth'
import type { CalendarEvent, LifeCategory } from '@/features/calendar/api'
import { CategoryForm } from '@/features/calendar/CategoryForm'
import { EventForm } from '@/features/calendar/EventForm'
import {
  useCategoryEntries,
  useCreateEvent,
  useEvents,
  useLifeCategories,
  useToggleEntry,
} from '@/features/calendar/hooks'
import { addDays, weekDays } from '@/features/calendar/week-math'
import { useMyShareMode } from '@/features/family/hooks'
import { resolveFamilyVisibility } from '@/features/family/share-utils'
import { useHousehold } from '@/features/family/household'
import {
  useTheirEntries,
  useTheirEvents,
  useTheirHobbies,
  useTheirMovies,
} from '@/features/family/scope'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { useGoogleStatus } from '@/features/google/hooks'
import {
  useActivities,
  useCreateActivity,
  useDeleteActivity,
  useSetActivityDone,
} from '@/features/keyif/hooks'
import { mergeFilms } from '@/features/movies/family-films'
import { useMovies } from '@/features/movies/hooks'
import { filterAndSortMovies } from '@/features/movies/movie-sort'
import { tmdbPosterUrl } from '@/features/movies/tmdb'
import { toISODate, todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'

const FILM_TIME = '21:00'
const dayLabel = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

export function FilmAndHobbyView() {
  const { familyId } = useHousehold()
  return (
    <div className="mt-5 space-y-8">
      <FilmNight />
      <Hobbies />
      <Ideas key={familyId} />
      <div className="empty:hidden">
        <SharingNote module="movies" />
      </div>
    </div>
  )
}

function FilmNight() {
  const { session } = useAuth()
  const movies = useMovies()
  const events = useEvents()
  const theirMovies = useTheirMovies()
  const theirEvents = useTheirEvents()
  const { familyId } = useHousehold()
  const google = useGoogleStatus()
  const create = useCreateEvent()
  const shareMode = useMyShareMode('calendar')
  const [picked, setPicked] = useState<string | null>(null)

  const now = new Date()
  // this Friday; once tonight's film would have started, the next one
  const untilFriday = (5 - now.getDay() + 7) % 7
  const friday = toISODate(
    addDays(now, untilFriday === 0 && now.getHours() >= 21 ? 7 : untilFriday),
  )
  const nights: (CalendarEvent & { who?: string })[] = [
    ...(events.data ?? []),
    ...theirEvents.rows,
  ]
  const planned = nights.find(
    (e) => e.kind === 'movie' && e.starts_on >= todayISO() && e.movie_id,
  )
  const choices = filterAndSortMovies(
    mergeFilms(movies.data ?? [], theirMovies.rows).filter(
      (m) =>
        m.status === 'to_watch' &&
        // one evening per film; a second one is refused on save
        !nights.some((e) => e.movie_id === m.id),
    ),
    '',
    'external',
  )
    // what both of us want to see comes before what scores higher
    .sort((a, b) => b.alsoWanted.length - a.alsoWanted.length)
    .slice(0, 3)
  const choice = choices.find((m) => m.id === picked) ?? choices[0]

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {planned ? 'Film gecen hazır' : 'Cuma gecesi hangisi?'}
        </h2>
        <Link
          to="/movies"
          className="flex min-h-11 items-center text-sm font-semibold text-brand-700 dark:text-brand-300"
        >
          Tüm filmler
        </Link>
      </div>
      {movies.isError || events.isError ? (
        <LoadFailure
          what="Filmlerin"
          error={movies.error ?? events.error}
          onRetry={() => {
            void movies.refetch()
            void events.refetch()
          }}
        />
      ) : movies.isPending ||
        events.isPending ||
        theirMovies.isPending ||
        theirEvents.isPending ? (
        <SkeletonRows />
      ) : planned ? (
        <div className={cardClass}>
          <p className="font-semibold">{planned.title}</p>
          {planned.who && (
            <p className="text-sm text-ink-500">{planned.who} planladı</p>
          )}
          <p className="text-sm text-ink-500">
            {dayLabel.format(new Date(`${planned.starts_on}T12:00:00`))}
            {planned.starts_at && `, ${planned.starts_at.slice(0, 5)}`}
          </p>
          <p className="mt-2 text-sm text-ink-500">
            {google.data?.connected && !planned.who
              ? 'Google Takvim’inde de görünür.'
              : planned.who
                ? 'Aile takviminde duruyor.'
                : 'Takviminde duruyor.'}
          </p>
        </div>
      ) : choices.length === 0 ? (
        <div className={cardClass}>
          <p className="text-sm text-ink-500">
            Önerecek film kalmadı. Birkaç film ekle, cuma için üç öneriyle
            geleyim.
          </p>
          <Link to="/movies" className={`${pillPrimary} mt-4`}>
            <Clapperboard size={16} /> Film bul
          </Link>
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-3 gap-2.5">
            {choices.map((movie) => {
              const active = movie.id === choice?.id
              return (
                <li key={movie.id}>
                  <button
                    aria-pressed={active}
                    onClick={() => setPicked(movie.id)}
                    className="w-full text-left"
                  >
                    <span
                      className={`block aspect-2/3 overflow-hidden rounded-2xl bg-ink-800 ring-offset-2 ring-offset-ink-50 dark:ring-offset-ink-950 ${active ? 'ring-3 ring-brand-600' : ''}`}
                    >
                      {movie.poster_path ? (
                        <img
                          src={
                            tmdbPosterUrl(movie.poster_path, 'w185') ??
                            undefined
                          }
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="flex h-full items-end p-2.5 font-display text-sm leading-tight font-semibold text-white">
                          {movie.title}
                        </span>
                      )}
                    </span>
                    <span className="mt-1.5 block truncate text-sm font-medium">
                      {movie.title}
                    </span>
                    {(movie.who || movie.alsoWanted.length > 0) && (
                      <span className="block truncate text-[13px] text-ink-500">
                        {movie.who ??
                          `${movie.alsoWanted.join(', ')} de istiyor`}
                      </span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
          <button
            disabled={create.isPending || !session || !choice}
            onClick={() =>
              session &&
              choice &&
              create.mutate({
                user_id: session.user.id,
                kind: 'movie',
                title: `Film gecesi: ${choice.title}`,
                movie_id: choice.id,
                starts_on: friday,
                starts_at: FILM_TIME,
                is_family_visible: resolveFamilyVisibility(
                  shareMode,
                  familyId !== null,
                ),
              })
            }
            className={`${pillPrimary} mt-4 min-h-12 w-full`}
          >
            <span className="truncate">
              {choice?.title} {dayLabel.format(new Date(`${friday}T12:00:00`))},{' '}
              {FILM_TIME}
            </span>
          </button>
          {create.isError && (
            <p
              role="alert"
              className="mt-2 text-sm text-red-600 dark:text-red-400"
            >
              {saveErrorMessage(create.error)}
            </p>
          )}
        </>
      )}
    </section>
  )
}

function Hobbies() {
  const { session } = useAuth()
  const hobbies = useLifeCategories()
  const entries = useCategoryEntries()
  const theirHobbies = useTheirHobbies()
  const theirEntries = useTheirEntries()
  const toggle = useToggleEntry()
  const [form, setForm] = useState<{ row?: LifeCategory } | null>(null)
  const [plan, setPlan] = useState<LifeCategory | null>(null)
  const today = todayISO()
  const week = weekDays(new Date()).map(toISODate)

  return (
    <section>
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          {theirHobbies.rows.length ? 'Kendinize ait zaman' : 'Sana ait zaman'}
        </h2>
        <button
          onClick={() => setForm({})}
          aria-label="Hobi ekle"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-200"
        >
          <Plus size={19} />
        </button>
      </div>
      <div className="mt-2">
        {hobbies.isError || entries.isError ? (
          <LoadFailure
            what="Hobilerin"
            error={hobbies.error ?? entries.error}
            onRetry={() => {
              void hobbies.refetch()
              void entries.refetch()
            }}
          />
        ) : hobbies.isPending || entries.isPending ? (
          <SkeletonRows />
        ) : hobbies.data.length === 0 ? (
          <p className={`${cardClass} text-sm text-ink-500`}>
            Spor, gitar, kitap… Haftada kaç kez istediğini söyle, hafta
            kurulurken sana yer ayırayım.
          </p>
        ) : (
          <ul
            className={`${cardClass} divide-y divide-ink-100 py-1.5 dark:divide-ink-800`}
          >
            {hobbies.data.map((hobby) => {
              const own = entries.data.filter((e) => e.category_id === hobby.id)
              const done = own.filter((e) => week.includes(e.done_on)).length
              const todayEntry = own.find((e) => e.done_on === today)
              const pips = Math.max(hobby.weekly_target ?? 0, done)
              return (
                <li key={hobby.id} className="flex items-center gap-2 py-2.5">
                  <button
                    onClick={() => setForm({ row: hobby })}
                    className="min-h-11 min-w-0 flex-1 text-left"
                  >
                    <span className="block truncate font-medium">
                      {hobby.emoji} {hobby.name}
                    </span>
                    <span
                      className="mt-1 flex items-center gap-1"
                      aria-label={
                        hobby.weekly_target
                          ? `Bu hafta ${done}, hedef ${hobby.weekly_target}`
                          : `Bu hafta ${done}`
                      }
                    >
                      {Array.from({ length: pips }, (_, i) => (
                        <span
                          key={i}
                          className={`h-2 w-5 rounded-full ${i < done ? 'bg-amber-500' : 'bg-ink-200 dark:bg-ink-700'}`}
                        />
                      ))}
                      {pips === 0 && (
                        <span className="text-[13px] text-ink-500">
                          Bu hafta henüz yok
                        </span>
                      )}
                    </span>
                  </button>
                  <button
                    onClick={() => setPlan(hobby)}
                    className="min-h-11 px-2 text-sm font-semibold text-brand-700 dark:text-brand-300"
                  >
                    Yer ayır
                  </button>
                  <button
                    role="checkbox"
                    aria-checked={Boolean(todayEntry)}
                    aria-label={`${hobby.name}, bugün yaptım`}
                    disabled={toggle.isPending || !session}
                    onClick={() =>
                      session &&
                      toggle.mutate({
                        userId: session.user.id,
                        categoryId: hobby.id,
                        date: today,
                        existing: todayEntry,
                      })
                    }
                    className={`flex h-11 w-11 items-center justify-center rounded-full ${
                      todayEntry
                        ? 'bg-amber-500 text-ink-900'
                        : 'bg-ink-100 text-ink-500 dark:bg-ink-800'
                    }`}
                  >
                    <Check size={18} strokeWidth={2.6} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <TheirsProblem
          error={theirHobbies.error ?? theirEntries.error}
          retry={() => {
            theirHobbies.retry()
            theirEntries.retry()
          }}
        />
        {theirHobbies.rows.length > 0 && theirEntries.isPending === false && (
          <ul
            className={`${cardClass} mt-2 divide-y divide-ink-100 py-1.5 dark:divide-ink-800`}
          >
            {theirHobbies.rows.map((hobby) => {
              const done = theirEntries.rows.filter(
                (e) => e.category_id === hobby.id && week.includes(e.done_on),
              ).length
              return (
                <li
                  key={hobby.id}
                  className="flex min-h-14 items-center justify-between gap-3"
                >
                  <span className="min-w-0 truncate">
                    {hobby.emoji} {hobby.name}
                    <span className="text-ink-500"> · {hobby.who}</span>
                  </span>
                  <span className="shrink-0 text-sm text-ink-500 tabular-nums">
                    Bu hafta {done}
                    {hobby.weekly_target ? ` / ${hobby.weekly_target}` : ''}
                  </span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <Sheet
        open={form !== null}
        onClose={() => setForm(null)}
        title={form?.row ? 'Hobiyi düzenle' : 'Hobi ekle'}
      >
        {form && (
          <CategoryForm category={form.row} onDone={() => setForm(null)} />
        )}
      </Sheet>
      <Sheet
        open={plan !== null}
        onClose={() => setPlan(null)}
        title="Yer ayır"
      >
        {plan && (
          <EventForm
            defaults={{
              title: [plan.emoji, plan.name].filter(Boolean).join(' '),
              time: '20:30',
              timeKind: 'me',
              categoryId: plan.id,
            }}
            onDone={() => setPlan(null)}
          />
        )}
      </Sheet>
    </section>
  )
}

function Ideas() {
  const ideas = useActivities()
  const create = useCreateActivity()
  const setDone = useSetActivityDone()
  const remove = useDeleteActivity()
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<'family' | 'me'>(
    useHousehold().familyId ? 'family' : 'me',
  )
  const [plan, setPlan] = useState<{
    title: string
    timeKind: 'family' | 'me'
  } | null>(null)

  const open = (ideas.data ?? []).filter((i) => !i.done_on)
  const done = (ideas.data ?? []).filter((i) => i.done_on)
  const failure = create.error ?? setDone.error

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!title.trim()) return
    try {
      await create.mutateAsync({ title: title.trim(), timeKind: kind })
      setTitle('')
    } catch {
      // printed below
    }
  }

  return (
    <section>
      <h2 className="text-lg font-semibold">Bir gün yapalım</h2>
      <form onSubmit={submit} className="mt-3 space-y-2">
        <Segmented<'family' | 'me'>
          options={[
            { value: 'family', label: 'Ailece' },
            { value: 'me', label: 'Tek başıma' },
          ]}
          value={kind}
          onChange={setKind}
        />
        <div className="flex gap-2">
          <input
            aria-label="Yapılacak etkinlik"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              kind === 'family' ? 'Ormanda piknik' : 'Sahilde bisiklet'
            }
            className="min-h-12 min-w-0 flex-1 rounded-full border border-ink-200 bg-white px-5 text-base placeholder:text-ink-400 dark:border-ink-700 dark:bg-ink-900"
          />
          <button
            aria-label="Ekle"
            disabled={!title.trim() || create.isPending}
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white disabled:opacity-40"
          >
            <Plus size={22} />
          </button>
        </div>
      </form>
      {failure && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(failure)}
        </p>
      )}
      <div className="mt-3">
        {ideas.isError ? (
          <LoadFailure
            what="Yapılacaklar"
            error={ideas.error}
            onRetry={() => void ideas.refetch()}
          />
        ) : ideas.isPending ? (
          <SkeletonRows />
        ) : open.length + done.length === 0 ? null : (
          <ul
            className={`${cardClass} divide-y divide-ink-100 py-1.5 dark:divide-ink-800`}
          >
            {[...open, ...done].map((idea) => (
              <li key={idea.id} className="flex items-center gap-2 py-1.5">
                <button
                  role="checkbox"
                  aria-checked={Boolean(idea.done_on)}
                  aria-label={`${idea.title}, yaptık`}
                  onClick={() =>
                    setDone.mutate({
                      id: idea.id,
                      doneOn: idea.done_on ? null : todayISO(),
                    })
                  }
                  className="flex h-11 w-9 shrink-0 items-center"
                >
                  <span
                    className={`flex h-6 w-6 items-center justify-center rounded-lg border-2 ${idea.done_on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-300 dark:border-ink-600'}`}
                  >
                    {idea.done_on && <Check size={15} strokeWidth={3} />}
                  </span>
                </button>
                <span
                  className={`min-w-0 flex-1 truncate font-medium ${idea.done_on ? 'text-ink-400 line-through' : ''}`}
                >
                  {idea.title}
                </span>
                {idea.done_on ? (
                  <button
                    onClick={() =>
                      void askDelete({
                        title: `${idea.title} silinsin mi?`,
                        run: () => remove.mutateAsync(idea.id),
                      })
                    }
                    aria-label={`${idea.title} kaydını sil`}
                    className="flex h-11 w-11 items-center justify-center text-ink-400"
                  >
                    <Trash2 size={16} />
                  </button>
                ) : (
                  <>
                    <Chip tone={idea.time_kind}>
                      {idea.time_kind === 'family' ? 'Aile' : 'Sana ait'}
                    </Chip>
                    <button
                      onClick={() =>
                        setPlan({ title: idea.title, timeKind: idea.time_kind })
                      }
                      className={`${pillAccent} px-3`}
                    >
                      Planla
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <Sheet
        open={plan !== null}
        onClose={() => setPlan(null)}
        title="Takvime koy"
      >
        {plan && (
          <EventForm
            defaultDate={toISODate(
              addDays(new Date(), (6 - new Date().getDay() + 7) % 7),
            )}
            defaults={{ ...plan, time: '11:00' }}
            onDone={() => setPlan(null)}
          />
        )}
      </Sheet>
    </section>
  )
}
