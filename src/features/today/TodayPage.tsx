import { CookingPot, ShoppingBasket, Sparkles, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { GoogleProblem } from '@/features/google/GoogleProblem'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import {
  cardClass,
  pillPrimary,
  pillSoft,
  toneLabel,
} from '@/components/styles'
import { Chip } from '@/components/ui'
import { TransactionForm } from '@/features/budget/TransactionForm'
import type { CalendarEvent } from '@/features/calendar/api'
import { EventForm } from '@/features/calendar/EventForm'
import {
  useCategoryEntries,
  useLifeCategories,
} from '@/features/calendar/hooks'
import { addDays, startOfWeek, weekDays } from '@/features/calendar/week-math'
import { useScopedMoney } from '@/features/family/scope'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { useShoppingItems } from '@/features/market/hooks'
import { MealSheet } from '@/features/market/MealSheet'
import { buildShoppingList } from '@/features/market/shopping'
import { useMovies } from '@/features/movies/hooks'
import { usePricePoints } from '@/features/purchases/hooks'
import { priceTrend } from '@/features/purchases/plan'
import { RemindersSection } from '@/features/reminders/RemindersSection'
import { agendaFor } from '@/features/today/agenda'
import { named, pickSuggestion, todayHeadline } from '@/features/today/brief'
import { MoneyToday } from '@/features/today/MoneyToday'
import { useAgenda } from '@/features/today/useAgenda'
import { useDismissed } from '@/features/today/useDismissed'
import { daysUntil, tripPhase } from '@/features/travel/trip-dates'
import { goalPace } from '@/features/wishlist/goal-math'
import {
  useContributions,
  useGoals,
  useWishlistItems,
} from '@/features/wishlist/hooks'
import { clockNow, toISODate, todayISO } from '@/lib/dates'

const dayLabel = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})
const WEEK_MS = 7 * 86_400_000

export function TodayPage() {
  const today = todayISO()
  const now = new Date()
  const navigate = useNavigate()
  const weekEnd = toISODate(addDays(startOfWeek(now), 13))
  const agenda = useAgenda(today, weekEnd)
  const shopping = useShoppingItems()
  const money = useScopedMoney()
  const [params, setParams] = useSearchParams()
  // ?add=harcama is the home screen shortcut and the widget's "+" button
  const [spendTapped, setSpendOpen] = useState(false)
  // read every time: the widget can ask while this page is already open
  const spendOpen = spendTapped || params.get('add') === 'harcama'
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null)
  const [mealDay, setMealDay] = useState<string | null>(null)

  function closeSpend() {
    setSpendOpen(false)
    if (params.has('add')) setParams({}, { replace: true })
  }

  const timeline = agendaFor(today, agenda.sources)
  const tomorrow = toISODate(addDays(now, 1))
  const ahead = agendaFor(tomorrow, agenda.sources)
  const list = buildShoppingList(
    shopping.data ?? [],
    agenda.sources.meals,
    today,
  )
  const dinner = agenda.sources.meals.find((m) => m.planned_on === today)
  const missing = (shopping.data ?? []).filter(
    (i) => i.meal_id === dinner?.id && !i.done_at,
  ).length
  // an unread list is not an empty one
  const missingKnown = shopping.isSuccess

  // At the weekend the week worth planning is the next one; before that, it is
  // whatever is left of this one.
  const isWeekend = [0, 6].includes(now.getDay())
  const planWeek = isWeekend ? addDays(startOfWeek(now), 7) : now
  const planDays = weekDays(planWeek)
    .map(toISODate)
    .filter((d) => d >= today)
  const weekEmpty = !agenda.sources.meals.some((m) =>
    planDays.includes(m.planned_on),
  )

  return (
    <PageTransition>
      <p className="text-sm font-medium text-ink-500 first-letter:uppercase">
        {dayLabel.format(now)}
      </p>
      <h1 className="mt-1 text-[1.75rem] leading-[1.15] font-bold tracking-tight text-balance">
        {agenda.isPending
          ? 'Günaydın.'
          : agenda.error
            ? 'Planın yüklenemedi.'
            : todayHeadline({
                timeline,
                now: clockNow(now),
                missing: missingKnown ? missing : null,
                weekEmpty,
                isWeekend,
              })}
      </h1>

      <div className="mt-4 flex flex-wrap gap-2">
        {weekEmpty && !agenda.error && !agenda.isPending && (
          <Link
            to={`/week/plan?week=${toISODate(planWeek)}`}
            className={pillPrimary}
          >
            <Sparkles size={16} />
            {isWeekend ? 'Haftayı kur' : 'Haftanın kalanını kur'}
          </Link>
        )}
        {list.open > 0 && (
          <Link to="/lists" className={pillSoft}>
            <ShoppingBasket size={16} /> Market, {list.open} ürün
          </Link>
        )}
      </div>

      <GoogleProblem error={agenda.googleError} />
      <TheirsProblem error={agenda.theirs.error} retry={agenda.theirs.retry} />
      <MoneyToday money={money} onOther={() => setSpendOpen(true)} />

      <section className="mt-6" aria-label="Bugünün planı">
        {agenda.isPending ? (
          <SkeletonRows />
        ) : agenda.error ? (
          <LoadFailure
            what="Günün planı"
            error={agenda.error}
            onRetry={agenda.retry}
          />
        ) : (
          <ol
            className={`${cardClass} divide-y divide-ink-100 py-1.5 dark:divide-ink-800`}
          >
            {timeline.map((entry) => (
              <li key={entry.key}>
                <button
                  disabled={entry.kind === 'google' || !!entry.who}
                  onClick={() => {
                    if (entry.kind === 'meal') setMealDay(today)
                    else if (entry.kind === 'trip') navigate('/trips')
                    else
                      setEditEvent(
                        agenda.events.data?.find((e) => e.id === entry.id) ??
                          null,
                      )
                  }}
                  className="flex min-h-14 w-full items-center gap-4 py-2.5 text-left"
                >
                  <span className="w-12 shrink-0 text-sm font-medium text-ink-500 tabular-nums">
                    {entry.time ?? (entry.kind === 'meal' ? 'Akşam' : 'Gün')}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {entry.title}
                    </span>
                    {(entry.detail ||
                      (entry.kind === 'meal' && missing > 0)) && (
                      <span className="block truncate text-[13px] text-ink-500">
                        {[
                          entry.detail,
                          entry.kind === 'meal' && missing
                            ? `${missing} malzeme eksik`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </span>
                    )}
                  </span>
                  {(entry.who || toneLabel[entry.tone]) && (
                    <Chip tone={entry.tone}>
                      {entry.who ?? toneLabel[entry.tone]}
                    </Chip>
                  )}
                </button>
              </li>
            ))}
            {!dinner && (
              <li>
                <button
                  onClick={() => setMealDay(today)}
                  className="flex min-h-14 w-full items-center gap-4 text-left font-medium text-brand-700 dark:text-brand-300"
                >
                  <span className="flex w-12 shrink-0">
                    <CookingPot size={18} />
                  </span>
                  Akşama ne pişsin?
                </button>
              </li>
            )}
          </ol>
        )}
        {ahead.length > 0 && !agenda.error && (
          <Link
            to="/week"
            className="mt-3 block px-2 text-sm leading-relaxed text-ink-500"
          >
            <span className="font-semibold text-ink-800 dark:text-ink-200">
              Yarın:
            </span>{' '}
            {ahead
              .map((e) => (e.time ? `${e.time} ${named(e)}` : named(e)))
              .join(', ')}
          </Link>
        )}
      </section>

      <SuggestionCard
        trips={agenda.sources.trips}
        events={agenda.events.data ?? []}
      />
      <RemindersSection />
      <SharingNote onlyMine />

      <Sheet open={spendOpen} onClose={closeSpend} title="Harcama gir">
        <TransactionForm
          owners={money.owners?.length ? money.owners : undefined}
          onDone={closeSpend}
        />
      </Sheet>
      <Sheet
        open={editEvent !== null}
        onClose={() => setEditEvent(null)}
        title="Planı düzenle"
      >
        {editEvent && (
          <EventForm event={editEvent} onDone={() => setEditEvent(null)} />
        )}
      </Sheet>
      <MealSheet date={mealDay} onClose={() => setMealDay(null)} />
    </PageTransition>
  )
}

function SuggestionCard({
  trips,
  events,
}: {
  events: CalendarEvent[]
  trips: { title: string; starts_on: string; ends_on: string }[]
}) {
  const goals = useGoals()
  const contributions = useContributions()
  const wishes = useWishlistItems()
  const prices = usePricePoints()
  const hobbies = useLifeCategories()
  const entries = useCategoryEntries()
  const movies = useMovies()
  const { dismissed, dismiss } = useDismissed()

  // everything or nothing: a suggestion from half the data is a guess
  if (
    !goals.isSuccess ||
    !contributions.isSuccess ||
    !hobbies.isSuccess ||
    !entries.isSuccess
  ) {
    return null
  }

  const drops = (wishes.data ?? [])
    .filter((w) => w.status === 'active' || w.status === 'converted')
    .flatMap((w) => {
      const points = (prices.data ?? []).filter(
        (p) => p.wishlist_item_id === w.id,
      )
      const trend = priceTrend(points)
      if (!trend || trend.previous === null || trend.change >= 0) return []
      // news for a week, then it is simply the price
      const since = points
        .filter((p) => p.price === trend.current)
        .map((p) => p.seen_at)
        .sort()[0]
      if (Date.now() - Date.parse(since) > WEEK_MS) return []
      return [
        {
          id: w.id,
          name: w.name,
          from: trend.previous,
          to: trend.current,
          currency: w.currency,
        },
      ]
    })

  const behind = goals.data
    .filter((g) => g.status === 'active')
    .flatMap((g) => {
      const saved = contributions.data
        .filter((c) => c.savings_goal_id === g.id)
        .reduce((sum, c) => sum + c.amount, 0)
      const pace = goalPace({
        targetDate: g.wishlist_items?.target_date,
        monthlyAmount: g.monthly_amount,
        targetAmount: g.target_amount,
        saved,
      })
      return pace && pace.monthsBehind > 0
        ? [
            {
              id: g.wishlist_item_id,
              name: g.wishlist_items?.name ?? 'Hedefin',
              monthly: g.monthly_amount,
              months: pace.monthsBehind,
            },
          ]
        : []
    })

  const next = trips
    .filter((t) => tripPhase(t) === 'upcoming' && daysUntil(t.starts_on) <= 10)
    .sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0]

  // from Thursday on; before that the week still has room without being told
  const week = weekDays(new Date()).map(toISODate)
  const late = (new Date().getDay() + 6) % 7 >= 3
  const hobby = late
    ? hobbies.data
        .filter((h) => h.weekly_target)
        .map((h) => ({
          name: h.name,
          missing:
            h.weekly_target! -
            entries.data.filter(
              (e) => e.category_id === h.id && week.includes(e.done_on),
            ).length -
            // booked and still ahead counts as room already made
            events.filter(
              (e) =>
                e.category_id === h.id &&
                week.includes(e.starts_on) &&
                e.starts_on >= todayISO(),
            ).length,
        }))
        .filter((h) => h.missing > 0)
        .sort((a, b) => b.missing - a.missing)[0]
    : undefined

  const weekAgo = toISODate(addDays(new Date(), -7))
  const lastNight = events
    .filter(
      (e) =>
        e.kind === 'movie' &&
        e.starts_on < todayISO() &&
        e.starts_on >= weekAgo,
    )
    .flatMap((e) =>
      (movies.data ?? []).filter(
        (m) => m.id === e.movie_id && m.status === 'to_watch',
      ),
    )[0]

  const suggestion = pickSuggestion({
    drops,
    behind,
    trip: next ? { title: next.title, days: daysUntil(next.starts_on) } : null,
    hobby: hobby ?? null,
    watched: lastNight ?? null,
    dismissed,
  })
  if (!suggestion) return null

  return (
    <section
      aria-label="Öneri"
      className="mt-5 flex items-start gap-3 rounded-3xl bg-brand-100 p-5 dark:bg-brand-500/15"
    >
      <div className="min-w-0 flex-1">
        <p className="font-medium text-pretty text-brand-900 dark:text-brand-100">
          {suggestion.text}
        </p>
        <Link
          to={suggestion.to}
          className="mt-1 inline-flex min-h-11 items-center font-semibold text-brand-700 dark:text-brand-300"
        >
          {suggestion.action}
        </Link>
      </div>
      <button
        onClick={() => dismiss(suggestion.key)}
        aria-label="Öneriyi kapat"
        className="-mt-2 -mr-2 flex h-11 w-11 items-center justify-center text-brand-700 dark:text-brand-300"
      >
        <X size={17} />
      </button>
    </section>
  )
}
