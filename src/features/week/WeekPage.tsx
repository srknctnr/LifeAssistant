import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  CookingPot,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { LoadFailure } from '@/components/LoadFailure'
import { PageTransition } from '@/components/PageTransition'
import { Sheet } from '@/components/Sheet'
import { SkeletonRows } from '@/components/SkeletonRows'
import { pillAccent, pillPrimary } from '@/components/styles'
import { Chip, PageTitle } from '@/components/ui'
import type { CalendarEvent } from '@/features/calendar/api'
import { EventForm } from '@/features/calendar/EventForm'
import { addDays, startOfWeek, weekDays } from '@/features/calendar/week-math'
import { SharingNote } from '@/features/family/SharingNote'
import { TheirsProblem } from '@/features/family/TheirsProblem'
import { GoogleProblem } from '@/features/google/GoogleProblem'
import { MealSheet } from '@/features/market/MealSheet'
import { agendaFor } from '@/features/today/agenda'
import { named } from '@/features/today/brief'
import { useAgenda } from '@/features/today/useAgenda'
import { toISODate, todayISO } from '@/lib/dates'

const dayName = new Intl.DateTimeFormat('tr-TR', { weekday: 'short' })
const range = new Intl.DateTimeFormat('tr-TR', {
  day: 'numeric',
  month: 'long',
})

export function WeekPage() {
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState(() => new Date())
  const days = weekDays(anchor)
  const today = todayISO()
  const agenda = useAgenda(toISODate(days[0]), toISODate(days[6]))
  const [addOn, setAddOn] = useState<string | null>(null)
  const [edit, setEdit] = useState<CalendarEvent | null>(null)
  const [mealDay, setMealDay] = useState<string | null>(null)

  const isThisWeek = days.some((d) => toISODate(d) === today)
  const isOver = toISODate(days[6]) < today

  return (
    <PageTransition>
      <PageTitle
        sub={
          <button
            onClick={() => setAnchor(new Date())}
            className="min-h-8 font-medium"
          >
            {range.format(days[0])} – {range.format(days[6])}
            {!isThisWeek && (
              <span className="text-brand-700 dark:text-brand-300">
                {' '}
                · bugüne dön
              </span>
            )}
          </button>
        }
        action={
          <div className="flex">
            <NavButton
              label="Önceki hafta"
              onClick={() => setAnchor(addDays(anchor, -7))}
            >
              <ChevronLeft size={20} />
            </NavButton>
            <NavButton
              label="Sonraki hafta"
              onClick={() => setAnchor(addDays(anchor, 7))}
            >
              <ChevronRight size={20} />
            </NavButton>
          </div>
        }
      >
        Hafta
      </PageTitle>

      <div className="mt-4 flex flex-wrap gap-2">
        {!isOver && (
          <Link
            to={`/week/plan?week=${toISODate(startOfWeek(anchor))}`}
            className={pillPrimary}
          >
            <Sparkles size={16} /> Haftayı kur
          </Link>
        )}
        <Link to="/calendar" className={pillAccent}>
          <CalendarDays size={16} /> Ay
        </Link>
      </div>

      <GoogleProblem error={agenda.googleError} />
      <TheirsProblem error={agenda.theirs.error} retry={agenda.theirs.retry} />

      <div className="mt-5">
        {agenda.isPending ? (
          <SkeletonRows count={7} />
        ) : agenda.error ? (
          <LoadFailure
            what="Haftan"
            error={agenda.error}
            onRetry={agenda.retry}
          />
        ) : (
          <ol className="space-y-2">
            {days.map((day) => {
              const iso = toISODate(day)
              const entries = agendaFor(iso, agenda.sources)
              const meal = entries.find((e) => e.kind === 'meal')
              const plans = entries.filter((e) => e.kind !== 'meal')
              const isToday = iso === today
              return (
                <li
                  key={iso}
                  className={`flex gap-3 rounded-3xl bg-white py-2 pr-2 pl-4 dark:bg-ink-900 ${
                    iso < today ? 'opacity-60' : ''
                  }`}
                >
                  <div
                    className={`w-10 shrink-0 pt-2.5 text-center ${isToday ? 'text-brand-700 dark:text-brand-300' : ''}`}
                  >
                    <p className="text-[13px] font-medium">
                      {dayName.format(day)}
                    </p>
                    <p className="font-display text-xl leading-tight font-bold tabular-nums">
                      {day.getDate()}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <button
                      onClick={() => setMealDay(iso)}
                      className={`flex min-h-11 w-full items-center gap-2 text-left ${meal ? 'font-medium' : 'text-ink-500'}`}
                    >
                      <CookingPot size={16} className="shrink-0 text-ink-400" />
                      <span className="truncate">
                        {meal?.title ?? 'Yemek seç'}
                      </span>
                    </button>
                    {plans.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pb-2">
                        {plans.map((entry) => (
                          <button
                            key={entry.key}
                            disabled={entry.kind === 'google' || !!entry.who}
                            onClick={() =>
                              entry.kind === 'trip'
                                ? navigate('/trips')
                                : setEdit(
                                    agenda.events.data?.find(
                                      (e) => e.id === entry.id,
                                    ) ?? null,
                                  )
                            }
                            className="max-w-full"
                          >
                            <Chip tone={entry.tone}>
                              {entry.time && (
                                <span className="tabular-nums opacity-75">
                                  {entry.time}
                                </span>
                              )}
                              <span className="truncate">{named(entry)}</span>
                            </Chip>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => setAddOn(iso)}
                    aria-label={`${range.format(day)} gününe plan ekle`}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-400 hover:bg-ink-50 dark:hover:bg-ink-800"
                  >
                    <Plus size={18} />
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2 px-1 text-sm text-ink-500">
        <Chip tone="family">Aile</Chip>
        <Chip tone="me">Sana ait</Chip>
        <Chip tone="film">Film</Chip>
        {agenda.sources.google.length > 0 && <Chip tone="google">Google</Chip>}
      </div>

      <SharingNote module="calendar" />

      <Sheet
        open={addOn !== null}
        onClose={() => setAddOn(null)}
        title="Plan ekle"
      >
        {addOn && (
          <EventForm defaultDate={addOn} onDone={() => setAddOn(null)} />
        )}
      </Sheet>
      <Sheet
        open={edit !== null}
        onClose={() => setEdit(null)}
        title="Planı düzenle"
      >
        {edit && <EventForm event={edit} onDone={() => setEdit(null)} />}
      </Sheet>
      <MealSheet date={mealDay} onClose={() => setMealDay(null)} />
    </PageTransition>
  )
}

function NavButton({
  label,
  onClick,
  children,
}: {
  label: string
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      aria-label={label}
      className="flex h-11 w-11 items-center justify-center rounded-full text-ink-500 hover:bg-white dark:hover:bg-ink-900"
    >
      {children}
    </button>
  )
}
