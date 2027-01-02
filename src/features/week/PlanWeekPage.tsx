import { ArrowLeft, Check, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'

import { Button } from '@/components/Button'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass } from '@/components/styles'
import { Chip, PageTitle } from '@/components/ui'
import { useAuth } from '@/features/auth/useAuth'
import {
  useCategoryEntries,
  useCreateEvent,
  useLifeCategories,
} from '@/features/calendar/hooks'
import { addDays, startOfWeek } from '@/features/calendar/week-math'
import { useMyShareMode } from '@/features/family/hooks'
import { useHousehold } from '@/features/family/household'
import { useTheirMovies } from '@/features/family/scope'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { resolveFamilyVisibility } from '@/features/family/share-utils'
import { GoogleProblem } from '@/features/google/GoogleProblem'
import { useActivities } from '@/features/keyif/hooks'
import { DISHES, recentDishes } from '@/features/market/dishes'
import { usePlanMeal } from '@/features/market/hooks'
import { useMovies } from '@/features/movies/hooks'
import { mergeFilms } from '@/features/movies/family-films'
import { filterAndSortMovies } from '@/features/movies/movie-sort'
import { useAgenda } from '@/features/today/useAgenda'
import { suggestMeals, suggestSlots } from '@/features/week/ritual'
import { clockNow, toISODate, todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { foldTr } from '@/lib/turkish'

const dayLabel = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
})
const range = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
})
const at = (iso: string) => new Date(`${iso}T12:00:00`)

/**
 * The weekly ritual: the assistant proposes, you strike out what you do not
 * want, one button writes the rest. Nothing exists until that button.
 */
export function PlanWeekPage() {
  const navigate = useNavigate()
  const { session } = useAuth()
  const [params] = useSearchParams()
  const asked = params.get('week')
  const week = startOfWeek(
    asked && /^\d{4}-\d{2}-\d{2}$/.test(asked) ? at(asked) : new Date(),
  )
  const from = toISODate(week)
  const to = toISODate(addDays(week, 6))
  const agenda = useAgenda(from, to)
  const hobbies = useLifeCategories()
  const entries = useCategoryEntries()
  const activities = useActivities()
  const movies = useMovies()
  const theirMovies = useTheirMovies()
  const { familyId } = useHousehold()
  const createEvent = useCreateEvent()
  const planMeal = usePlanMeal()
  const shareMode = useMyShareMode('calendar')

  const [off, setOff] = useState<string[]>([])
  const [shift, setShift] = useState<Record<string, number>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const queries = [hobbies, entries, activities, movies]
  // Google is waited for: an hour it has taken must not be offered as free
  const isPending =
    agenda.isPending ||
    agenda.googlePending ||
    theirMovies.isPending ||
    queries.some((q) => q.isPending)
  const failed = agenda.error ?? queries.find((q) => q.isError)?.error

  const today = todayISO()
  const now = clockNow()
  const slots = suggestSlots({
    week,
    today,
    now,
    events: [
      ...(agenda.events.data ?? []),
      // An hour somebody at home has filled is not free for all of us. Their
      // own time does not count as mine.
      ...agenda.theirs.rows.map((e) => ({
        ...e,
        time_kind: e.time_kind === 'me' ? null : e.time_kind,
        category_id: null,
      })),
      // what Google knows blocks a slot just as well as what we know
      ...agenda.sources.google.map((g) => ({
        starts_on: g.date,
        starts_at: g.time,
        time_kind: null,
        category_id: null,
        kind: 'general',
      })),
    ],
    hobbies: hobbies.data ?? [],
    entries: entries.data ?? [],
    activities: activities.data ?? [],
    movies: filterAndSortMovies(
      mergeFilms(movies.data ?? [], theirMovies.rows).filter(
        (m) => m.status === 'to_watch',
      ),
      '',
      'external',
    ),
  })
  const own = recentDishes(agenda.meals.data ?? [])
  const ownNames = new Set(own.map((d) => foldTr(d.title)))
  const meals = suggestMeals({
    week,
    today,
    now,
    planned: agenda.sources.meals,
    dishes: [...own, ...DISHES.filter((d) => !ownNames.has(foldTr(d.title)))],
    shift,
  })

  const on = (key: string) => !off.includes(key)
  const toggle = (key: string) =>
    setOff((keys) =>
      keys.includes(key) ? keys.filter((k) => k !== key) : [...keys, key],
    )
  const chosenSlots = slots.filter((s) => on(s.key))
  const chosenMeals = meals.filter((m) => on(m.date))
  const ingredientCount = new Set(
    chosenMeals.flatMap((m) => m.dish.ingredients.map((i) => foldTr(i))),
  ).size

  async function save() {
    if (!session) return
    setSaving(true)
    setError(null)
    try {
      // Written one by one. Each lands in the week the moment it is saved, so
      // after a failure this page no longer offers it and a second press
      // cannot write it twice.
      for (const slot of chosenSlots) {
        await createEvent.mutateAsync({
          user_id: session.user.id,
          kind: slot.kind === 'movie' ? 'movie' : 'general',
          time_kind: slot.kind === 'movie' ? null : slot.kind,
          title: slot.title,
          starts_on: slot.date,
          starts_at: slot.time,
          movie_id: slot.movieId ?? null,
          category_id: slot.categoryId ?? null,
          is_family_visible: resolveFamilyVisibility(
            shareMode,
            slot.kind === 'family' || (familyId !== null && slot.kind !== 'me'),
          ),
        })
      }
      for (const meal of chosenMeals) {
        await planMeal.mutateAsync({
          date: meal.date,
          title: meal.dish.title,
          ingredients: meal.dish.ingredients,
          minutes: meal.dish.minutes,
        })
      }
      navigate('/week')
    } catch (failure) {
      setError(saveErrorMessage(failure))
      setSaving(false)
    }
  }

  return (
    <PageTransition>
      <button
        onClick={() => navigate(-1)}
        className="-ml-2 flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-ink-500"
      >
        <ArrowLeft size={17} /> Geri
      </button>
      <PageTitle
        sub={`${range.format(week)} – ${range.format(addDays(week, 6))}`}
      >
        Haftayı kuralım
      </PageTitle>

      <GoogleProblem error={agenda.googleError} />
      <TheirsProblem
        error={agenda.theirs.error ?? theirMovies.error}
        retry={() => {
          agenda.theirs.retry()
          theirMovies.retry()
        }}
      />

      {isPending ? (
        <div className="mt-6">
          <SkeletonRows count={5} />
        </div>
      ) : failed ? (
        <div className="mt-6">
          <LoadFailure
            what="Haftan"
            error={failed}
            onRetry={() => {
              agenda.retry()
              queries.forEach((q) => void q.refetch())
            }}
          />
        </div>
      ) : slots.length + meals.length === 0 ? (
        <p className={`${cardClass} mt-6 text-ink-500`}>
          Bu hafta dolu görünüyor, ekleyecek bir önerim yok.
        </p>
      ) : (
        <>
          {slots.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold">Boş saatlerine</h2>
              <ul className="mt-3 space-y-2">
                {slots.map((slot) => (
                  <li key={slot.key}>
                    <ToggleRow
                      on={on(slot.key)}
                      label={slot.title}
                      onToggle={() => toggle(slot.key)}
                    >
                      <span className="block font-semibold">{slot.title}</span>
                      <span className="block text-[13px] text-ink-500">
                        {dayLabel.format(at(slot.date))}, {slot.time}
                      </span>
                      <span className="mt-0.5 block text-[13px] text-ink-500">
                        {slot.reason}
                      </span>
                      <span className="mt-2 block">
                        <Chip tone={slot.kind === 'movie' ? 'film' : slot.kind}>
                          {slot.kind === 'family'
                            ? 'Aile'
                            : slot.kind === 'me'
                              ? 'Sana ait'
                              : 'Film'}
                        </Chip>
                      </span>
                    </ToggleRow>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {meals.length > 0 && (
            <section className="mt-7">
              <h2 className="text-lg font-semibold">Akşam yemekleri</h2>
              <ul className="mt-3 space-y-2">
                {meals.map(({ date, dish }) => (
                  <li key={date} className="flex items-stretch gap-1.5">
                    <div className="min-w-0 flex-1">
                      <ToggleRow
                        on={on(date)}
                        label={`${dayLabel.format(at(date))}, ${dish.title}`}
                        onToggle={() => toggle(date)}
                      >
                        <span className="block text-[13px] text-ink-500">
                          {dayLabel.format(at(date))}
                        </span>
                        <span className="block font-semibold">
                          {dish.title}
                        </span>
                        <span className="block text-[13px] text-ink-500">
                          {dish.minutes} dk
                        </span>
                      </ToggleRow>
                    </div>
                    <button
                      onClick={() =>
                        setShift((s) => ({ ...s, [date]: (s[date] ?? 0) + 1 }))
                      }
                      aria-label={`${dayLabel.format(at(date))} yemeğini değiştir`}
                      className="flex w-12 shrink-0 items-center justify-center rounded-3xl bg-white text-ink-500 dark:bg-ink-900"
                    >
                      <RefreshCw size={17} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="sticky bottom-[calc(5.5rem+env(safe-area-inset-bottom))] mt-6 md:bottom-6">
            {error && (
              <p
                role="alert"
                className="mb-2 rounded-2xl bg-white p-3 text-sm text-red-600 dark:bg-ink-900 dark:text-red-400"
              >
                {error} Kaydedilenler haftanda duruyor; kalanlar için tekrar
                dene.
              </p>
            )}
            <Button
              onClick={() => void save()}
              isLoading={saving}
              disabled={!chosenSlots.length && !chosenMeals.length}
              className="min-h-14 w-full rounded-full text-base shadow-lg"
            >
              Haftayı kur
              {ingredientCount > 0 && `, markete ${ingredientCount} ürün`}
            </Button>
          </div>
        </>
      )}
    </PageTransition>
  )
}

function ToggleRow({
  on,
  label,
  onToggle,
  children,
}: {
  on: boolean
  label: string
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <button
      role="checkbox"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`flex w-full items-start gap-3 rounded-3xl bg-white p-4 text-left transition-opacity dark:bg-ink-900 ${on ? '' : 'opacity-50'}`}
    >
      <span className="min-w-0 flex-1">{children}</span>
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 ${
          on
            ? 'border-brand-600 bg-brand-600 text-white'
            : 'border-ink-300 dark:border-ink-600'
        }`}
      >
        {on && <Check size={16} strokeWidth={3} />}
      </span>
    </button>
  )
}
