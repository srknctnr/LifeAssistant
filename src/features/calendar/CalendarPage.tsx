import {
  Bell,
  CalendarArrowDown,
  Check,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Clock,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { EmptyState } from '@/components/EmptyState'
import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Section } from '@/components/Section'
import { Segmented } from '@/components/Segmented'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { useAuth } from '@/features/auth/useAuth'
import type {
  CalendarEvent,
  CategoryEntry,
  LifeCategory,
} from '@/features/calendar/api'
import { CalendarGrid } from '@/features/calendar/CalendarGrid'
import { CategoryForm } from '@/features/calendar/CategoryForm'
import { busyDates, eventsOnDay } from '@/features/calendar/event-day'
import { buildIcs } from '@/features/calendar/ics'
import { EventForm } from '@/features/calendar/EventForm'
import {
  useCategoryEntries,
  useDeleteCategory,
  useEvents,
  useLifeCategories,
  useToggleEntry,
} from '@/features/calendar/hooks'
import {
  addMonths,
  isSameMonth,
  monthGrid,
} from '@/features/calendar/month-math'
import {
  DAY_INITIALS,
  addDays,
  startOfWeek,
  weekDays,
} from '@/features/calendar/week-math'
import { useTrips } from '@/features/travel/hooks'
import {
  tripDayMap,
  tripDayNumber,
  tripLength,
} from '@/features/travel/trip-dates'
import { useTheirEvents } from '@/features/family/scope'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import type { Reminder } from '@/features/reminders/api'
import {
  useReminders,
  useReminderSync,
  useSetReminderStatus,
} from '@/features/reminders/hooks'
import { formatClock, formatDate, toISODate, todayISO } from '@/lib/dates'
import { isNativeApp, tellApp } from '@/lib/native-app'

type CalendarView = 'week' | 'month'

const rangeLabel = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'short',
})
const monthLabel = new Intl.DateTimeFormat('tr-TR', {
  month: 'long',
  year: 'numeric',
})
const agendaDayLabel = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
  weekday: 'long',
})

export function CalendarPage() {
  const categories = useLifeCategories()
  const entries = useCategoryEntries()
  const events = useEvents()
  const theirs = useTheirEvents()
  const trips = useTrips()
  useReminderSync()

  const [view, setView] = useState<CalendarView>('week')
  const [selected, setSelected] = useState(() => new Date())
  const [addEventOpen, setAddEventOpen] = useState(false)
  const [editEvent, setEditEvent] = useState<CalendarEvent | null>(null)
  const [addCategoryOpen, setAddCategoryOpen] = useState(false)
  const [editCategory, setEditCategory] = useState<LifeCategory | null>(null)

  // One selected day feeds every dated block on the page
  const weeks = view === 'week' ? [weekDays(selected)] : monthGrid(selected)
  const selectedISO = toISODate(selected)
  const categoryDays = weekDays(selected)
  const busy = busyDates([...(events.data ?? []), ...theirs.rows])
  const tripDays = tripDayMap(trips.data ?? [])
  const selectedTrip = tripDays.get(selectedISO)
  const selectedTripRow = (trips.data ?? []).find(
    (t) => t.id === selectedTrip?.tripId,
  )

  const isAway =
    view === 'week'
      ? toISODate(startOfWeek(selected)) !== toISODate(startOfWeek(new Date()))
      : !isSameMonth(selected, new Date())

  return (
    <PageTransition>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Takvim</h1>
          <p className="mt-2 text-sm text-ink-500 dark:text-ink-400">
            Planların, etkinliklerin ve yaşam kategorilerin.
          </p>
        </div>
        <IcsExportButton />
      </div>

      <TheirsProblem error={theirs.error} retry={theirs.retry} />

      <div className="mt-4">
        <Segmented<CalendarView>
          options={[
            { value: 'week', label: 'Hafta' },
            { value: 'month', label: 'Ay' },
          ]}
          value={view}
          onChange={setView}
        />
      </div>

      <motion.div
        layout
        className="mt-3 rounded-2xl bg-white p-4 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
      >
        <div className="mb-3 flex items-center justify-between">
          <button
            onClick={() =>
              setSelected(
                view === 'week'
                  ? addDays(selected, -7)
                  : addMonths(selected, -1),
              )
            }
            aria-label={view === 'week' ? 'Önceki hafta' : 'Önceki ay'}
            className="rounded-full p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-600 dark:hover:bg-ink-800 dark:hover:text-ink-300"
          >
            <ChevronLeft size={17} />
          </button>
          <button
            onClick={() => setSelected(new Date())}
            className={`text-sm font-medium ${
              isAway
                ? 'text-brand-600 dark:text-brand-400'
                : 'text-ink-700 dark:text-ink-200'
            }`}
          >
            {view === 'week'
              ? `${rangeLabel.format(weeks[0][0])} – ${rangeLabel.format(weeks[0][6])}`
              : monthLabel.format(selected)}
            {isAway && ' · bugüne dön'}
          </button>
          <button
            onClick={() =>
              setSelected(
                view === 'week' ? addDays(selected, 7) : addMonths(selected, 1),
              )
            }
            aria-label={view === 'week' ? 'Sonraki hafta' : 'Sonraki ay'}
            className="rounded-full p-1.5 text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-600 dark:hover:bg-ink-800 dark:hover:text-ink-300"
          >
            <ChevronRight size={17} />
          </button>
        </div>

        <CalendarGrid
          weeks={weeks}
          selectedISO={selectedISO}
          anchorMonth={view === 'month' ? selected.getMonth() : null}
          busy={busy}
          tripDays={tripDays}
          onSelect={setSelected}
        />
      </motion.div>

      <Section
        title={agendaDayLabel.format(selected)}
        onAdd={() => setAddEventOpen(true)}
      >
        {selectedTripRow && (
          <Link
            to="/trips"
            className="mb-2 flex items-center gap-2.5 rounded-xl bg-sky-50 px-3.5 py-2.5 text-sm transition-colors hover:bg-sky-100 dark:bg-sky-500/10 dark:hover:bg-sky-500/20"
          >
            <span className="text-base">
              {selectedTripRow.cover_emoji ?? '✈️'}
            </span>
            <span className="min-w-0 flex-1 truncate font-medium text-sky-800 dark:text-sky-200">
              {selectedTripRow.title}
            </span>
            <span className="shrink-0 text-xs text-sky-700/70 tabular-nums dark:text-sky-300/70">
              {tripDayNumber(selectedTripRow, selectedISO)}. gün /{' '}
              {tripLength(selectedTripRow)}
            </span>
          </Link>
        )}
        <DayPlans
          selectedISO={selectedISO}
          onEditEvent={(event) => setEditEvent(event)}
        />
      </Section>

      <Section title="Bu hafta" onAdd={() => setAddCategoryOpen(true)}>
        {categories.isError || entries.isError ? (
          <LoadFailure
            what="Kategorilerin"
            error={categories.error ?? entries.error}
            onRetry={() => {
              void categories.refetch()
              void entries.refetch()
            }}
          />
        ) : categories.isPending || entries.isPending ? (
          <SkeletonRows />
        ) : (categories.data ?? []).length === 0 ? (
          <EmptyState text="Henüz kategori yok. Spor, kitap, sosyalleşme… takip etmek istediğin ilk alanı ekle." />
        ) : (
          <ul className="space-y-2.5">
            <AnimatePresence initial={false}>
              {categories.data?.map((category) => (
                <CategoryCard
                  key={category.id}
                  category={category}
                  days={categoryDays}
                  entries={entries.data ?? []}
                  onEdit={() => setEditCategory(category)}
                />
              ))}
            </AnimatePresence>
          </ul>
        )}
      </Section>

      <AgendaSection selectedISO={selectedISO} />
      <SharingNote module="calendar" />

      <Sheet
        open={addEventOpen}
        onClose={() => setAddEventOpen(false)}
        title="Etkinlik ekle"
      >
        <EventForm
          defaultDate={selectedISO}
          onDone={() => setAddEventOpen(false)}
        />
      </Sheet>

      <Sheet
        open={editEvent !== null}
        onClose={() => setEditEvent(null)}
        title="Etkinliği düzenle"
      >
        {editEvent && (
          <EventForm event={editEvent} onDone={() => setEditEvent(null)} />
        )}
      </Sheet>

      <Sheet
        open={addCategoryOpen}
        onClose={() => setAddCategoryOpen(false)}
        title="Kategori ekle"
      >
        <CategoryForm onDone={() => setAddCategoryOpen(false)} />
      </Sheet>

      <Sheet
        open={editCategory !== null}
        onClose={() => setEditCategory(null)}
        title="Kategoriyi düzenle"
      >
        {editCategory && (
          <CategoryForm
            category={editCategory}
            onDone={() => setEditCategory(null)}
          />
        )}
      </Sheet>
    </PageTransition>
  )
}

// The selected day's plans: its events first, then the reminders other
// modules put on that date (event reminders are excluded — the event itself
// is already listed above)
function DayPlans({
  selectedISO,
  onEditEvent,
}: {
  selectedISO: string
  onEditEvent: (event: CalendarEvent) => void
}) {
  const events = useEvents()
  const theirs = useTheirEvents()
  const reminders = useReminders()
  const setStatus = useSetReminderStatus()

  const dayEvents = eventsOnDay<CalendarEvent & { who?: string }>(
    [...(events.data ?? []), ...theirs.rows],
    selectedISO,
  )
  // An event is already listed as itself; so is the film night of a movie an
  // event owns (its movie reminder is on its way out of the sync)
  const ownedMovieIds = new Set(
    dayEvents.flatMap((e) => (e.movie_id ? [e.movie_id] : [])),
  )
  const dayReminders = (reminders.data ?? []).filter(
    (r) =>
      r.status === 'pending' &&
      r.due_on === selectedISO &&
      r.source_type !== 'event' &&
      !(
        r.source_type === 'movie' &&
        r.source_id &&
        ownedMovieIds.has(r.source_id)
      ),
  )
  const isPast = selectedISO < todayISO()

  if (events.isError || reminders.isError) {
    return (
      <LoadFailure
        what="Günün planı"
        error={events.error ?? reminders.error}
        onRetry={() => {
          void events.refetch()
          void reminders.refetch()
        }}
      />
    )
  }

  if (events.isPending || reminders.isPending) return <SkeletonRows count={1} />

  if (dayEvents.length + dayReminders.length === 0) {
    return <EmptyState text="Bu güne planın yok. Bir etkinlik ekle." />
  }

  return (
    <ul className="space-y-1.5">
      <AnimatePresence initial={false}>
        {dayEvents.map((event) => (
          <motion.li
            key={event.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className={`flex items-center gap-3 rounded-xl bg-white px-3.5 py-2.5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none ${
              isPast ? 'opacity-60' : ''
            }`}
          >
            <span className="shrink-0 rounded-lg bg-brand-50 p-2 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
              {event.kind === 'movie' ? (
                <Clapperboard size={15} />
              ) : (
                <Clock size={15} />
              )}
            </span>
            <button
              disabled={!!event.who}
              onClick={() => onEditEvent(event)}
              aria-label={event.who ? undefined : `${event.title}, düzenle`}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate text-sm font-medium">{event.title}</p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-ink-400">
                {event.starts_at ? formatClock(event.starts_at) : 'Gün boyu'}
                {event.who && <span>{event.who}</span>}
                {event.kind === 'movie' && !event.movie_id && !event.who && (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-600 dark:bg-amber-500/10 dark:text-amber-400">
                    film seçilmedi
                  </span>
                )}
                {event.note && <span className="truncate">{event.note}</span>}
              </p>
            </button>
          </motion.li>
        ))}
        {dayReminders.map((reminder) => (
          <motion.li
            key={reminder.id}
            layout
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, x: -16 }}
            className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
          >
            <Bell
              size={14}
              className="shrink-0 text-amber-500 dark:text-amber-400"
            />
            <p className="min-w-0 flex-1 truncate text-sm font-medium">
              {reminder.title}
            </p>
            <button
              aria-label={`${reminder.title} tamamlandı`}
              onClick={() =>
                setStatus.mutate({ id: reminder.id, status: 'done' })
              }
              className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:text-ink-600 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-400"
            >
              <Check size={15} strokeWidth={2.4} />
            </button>
          </motion.li>
        ))}
      </AnimatePresence>
    </ul>
  )
}

function CategoryCard({
  category,
  days,
  entries,
  onEdit,
}: {
  category: LifeCategory
  days: Date[]
  entries: CategoryEntry[]
  onEdit: () => void
}) {
  const { session } = useAuth()
  const toggle = useToggleEntry()
  const deleteCategory = useDeleteCategory()
  const today = todayISO()

  const entryByDate = new Map(
    entries
      .filter((e) => e.category_id === category.id)
      .map((e) => [e.done_on, e]),
  )
  const weekCount = days.filter((d) => entryByDate.has(toISODate(d))).length
  const targetMet =
    category.weekly_target !== null && weekCount >= category.weekly_target

  return (
    <motion.li
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -16 }}
      className="rounded-2xl bg-white p-4 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
    >
      <div className="flex items-center gap-2">
        <button onClick={onEdit} className="min-w-0 flex-1 text-left">
          <p className="truncate font-medium">
            {category.emoji ? `${category.emoji} ` : ''}
            {category.name}
          </p>
        </button>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold tabular-nums ${
            targetMet
              ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-400'
              : 'bg-ink-100 text-ink-500 dark:bg-ink-800 dark:text-ink-400'
          }`}
        >
          {weekCount}
          {category.weekly_target ? `/${category.weekly_target}` : ''}
          {targetMet ? ' 🎉' : ''}
        </span>
        <button
          aria-label={`${category.name} kategorisini sil`}
          onClick={() =>
            void askDelete({
              title: `${category.name} silinsin mi?`,
              detail: 'Bugüne kadarki bütün işaretleri de silinir.',
              run: () => deleteCategory.mutateAsync(category.id),
            })
          }
          className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-red-50 hover:text-red-500 dark:text-ink-600 dark:hover:bg-red-500/10 dark:hover:text-red-400"
        >
          <Trash2 size={15} />
        </button>
      </div>

      <div className="mt-3 flex justify-between">
        {days.map((day, index) => {
          const iso = toISODate(day)
          const isFuture = iso > today
          const isToday = iso === today
          const existing = entryByDate.get(iso)
          const done = Boolean(existing)
          return (
            <div key={iso} className="flex flex-col items-center gap-1">
              <span className="text-[10px] font-medium text-ink-400">
                {DAY_INITIALS[index]}
              </span>
              <button
                aria-label={`${category.name} · ${formatDate(day)} ${done ? 'yapıldı' : 'yapılmadı'}`}
                disabled={
                  isFuture ||
                  !session ||
                  (toggle.isPending && toggle.variables?.date === iso)
                }
                onClick={() =>
                  session &&
                  toggle.mutate({
                    userId: session.user.id,
                    categoryId: category.id,
                    date: iso,
                    existing,
                  })
                }
                className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                  done
                    ? 'bg-brand-600 text-white'
                    : 'bg-ink-100 text-ink-500 hover:bg-ink-200 dark:bg-ink-800 dark:text-ink-400 dark:hover:bg-ink-700'
                } ${isToday ? 'ring-2 ring-brand-400 ring-offset-2 ring-offset-white dark:ring-offset-ink-900' : ''} ${
                  isFuture ? 'opacity-35' : ''
                }`}
              >
                {done ? <Check size={15} strokeWidth={2.6} /> : day.getDate()}
              </button>
            </div>
          )
        })}
      </div>
    </motion.li>
  )
}

// The connective tissue: reminders from every module (movie nights, savings
// contributions, manual ones) land here as a date-grouped agenda. The
// selected day is skipped — it already has its own list above.
function AgendaSection({ selectedISO }: { selectedISO: string }) {
  const reminders = useReminders()
  const setStatus = useSetReminderStatus()
  const today = todayISO()
  const horizon = toISODate(addDays(new Date(), 30))

  const upcoming = (reminders.data ?? [])
    .filter(
      (r) =>
        r.status === 'pending' &&
        r.due_on <= horizon &&
        r.due_on !== selectedISO,
    )
    .sort((a, b) => a.due_on.localeCompare(b.due_on))

  const grouped = new Map<string, Reminder[]>()
  for (const reminder of upcoming) {
    const list = grouped.get(reminder.due_on) ?? []
    list.push(reminder)
    grouped.set(reminder.due_on, list)
  }

  return (
    <Section title="Ajanda · 30 gün">
      {reminders.isPending ? (
        <SkeletonRows count={1} />
      ) : upcoming.length === 0 ? (
        <EmptyState text="Önümüzdeki 30 günde planlı bir şey yok. 🙌" />
      ) : (
        <div className="space-y-4">
          {[...grouped.entries()].map(([date, list]) => (
            <div key={date}>
              <p
                className={`mb-1.5 text-xs font-semibold ${
                  date < today
                    ? 'text-red-500 dark:text-red-400'
                    : date === today
                      ? 'text-brand-600 dark:text-brand-400'
                      : 'text-ink-400'
                }`}
              >
                {agendaDayLabel.format(new Date(date))}
                {date < today ? ' · gecikti' : date === today ? ' · bugün' : ''}
              </p>
              <ul className="space-y-1.5">
                {list.map((reminder) => (
                  <li
                    key={reminder.id}
                    className="flex items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 shadow-sm shadow-ink-200/60 dark:bg-ink-900 dark:shadow-none"
                  >
                    <Bell
                      size={14}
                      className="shrink-0 text-amber-500 dark:text-amber-400"
                    />
                    <p className="min-w-0 flex-1 truncate text-sm font-medium">
                      {reminder.title}
                    </p>
                    <button
                      aria-label={`${reminder.title} tamamlandı`}
                      onClick={() =>
                        setStatus.mutate({ id: reminder.id, status: 'done' })
                      }
                      className="rounded-full p-1.5 text-ink-300 transition-colors hover:bg-emerald-50 hover:text-emerald-600 dark:text-ink-600 dark:hover:bg-emerald-500/10 dark:hover:text-emerald-400"
                    >
                      <Check size={15} strokeWidth={2.4} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Section>
  )
}

/**
 * Hands the calendar over as a .ics file.
 *
 * The way out for anyone who has not connected Google: .ics is the format
 * every calendar app imports, with no account and no server involved.
 *
 * ponytail: export, not live sync. Editing an entry here means exporting
 * again; the same UID means a re-import updates rather than duplicates. Live
 * sync is features/google.
 */
function IcsExportButton() {
  const events = useEvents()
  const reminders = useReminders()
  const ready = events.isSuccess && reminders.isSuccess

  function download() {
    const file = buildIcs({
      events: events.data ?? [],
      // a reminder that has been dealt with is not a plan
      reminders: (reminders.data ?? []).filter((r) => r.status === 'pending'),
      stamp: new Date(),
    })
    const name = `life-assistant-${todayISO()}.ics`
    // a WebView has no downloads; the app hands the file to the calendar
    if (isNativeApp) {
      tellApp({ type: 'calendar', name, text: file })
      return
    }
    const url = URL.createObjectURL(
      new Blob([file], { type: 'text/calendar;charset=utf-8' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <button
      onClick={download}
      disabled={!ready}
      className="shrink-0 rounded-xl border border-ink-200 px-3 py-2 text-xs font-semibold text-ink-600 transition-colors hover:bg-ink-100 disabled:opacity-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
    >
      <CalendarArrowDown size={14} className="mr-1.5 inline" />
      .ics indir
    </button>
  )
}
