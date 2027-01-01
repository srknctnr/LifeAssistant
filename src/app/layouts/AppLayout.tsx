import {
  CalendarDays,
  Clapperboard,
  Home,
  LogOut,
  Plus,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

import { QuickEntryForm, QuickTransactionForm } from '@/app/lazy-pages'
import { Segmented } from '@/components/Segmented'
import { Sheet } from '@/components/Sheet'
import { ThemeToggle } from '@/components/ThemeToggle'
import { useAuth } from '@/features/auth/useAuth'
import { useReminders } from '@/features/reminders/hooks'
import { dueReminderCount } from '@/features/reminders/reminder-sync'
import { todayISO } from '@/lib/dates'
import { useAppBadge } from '@/lib/use-app-badge'
import { useOnline } from '@/lib/use-online'

const navItems = [
  { to: '/', label: 'Özet', icon: Home },
  { to: '/budget', label: 'Bütçe', icon: Wallet },
  { to: '/wishlist', label: 'İstekler', icon: Sparkles },
  { to: '/movies', label: 'Filmler', icon: Clapperboard },
  { to: '/calendar', label: 'Takvim', icon: CalendarDays },
  { to: '/family', label: 'Gruplar', icon: Users },
]

type AddMode = 'spend' | 'sentence'

export function AppLayout() {
  const { signOut } = useAuth()
  const online = useOnline()
  // The installed icon carries the count, which is the one nudge that
  // survives the app being closed without a push server behind it.
  const reminders = useReminders()
  useAppBadge(dueReminderCount(reminders.data ?? [], todayISO()))
  // Logging a spend is the thing done most often and it used to be the
  // deepest: six tabs, no add button anywhere, and the only way in was a
  // section header on the budget page below two cards. It lives in the layout
  // so it is one touch from wherever you happen to be.
  const [spendOpen, setSpendOpen] = useState(false)
  // The spend form stays the default tab: logging a spend is still the most
  // frequent thing anyone does here, and it should not cost an extra tap to
  // reach just because the sheet grew a second way in.
  const [addMode, setAddMode] = useState<AddMode>('spend')

  const signOutButton = (
    <button
      onClick={() => void signOut()}
      aria-label="Çıkış yap"
      className="text-ink-400 hover:bg-ink-100 hover:text-ink-600 dark:hover:bg-ink-800 dark:hover:text-ink-300 rounded-full p-2 transition-colors"
    >
      <LogOut size={18} />
    </button>
  )

  return (
    <div className="min-h-dvh md:flex">
      <aside className="border-ink-200/70 dark:border-ink-800/70 sticky top-0 hidden h-dvh w-60 flex-col border-r px-4 py-6 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            className="h-8 w-8 rounded-lg"
          />
          <span className="font-semibold tracking-tight">Life Assistant</span>
        </div>

        <button
          onClick={() => setSpendOpen(true)}
          className="bg-brand-600 mt-7 flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-semibold text-white transition-transform hover:-translate-y-0.5"
        >
          <Plus size={17} />
          Hızlı ekle
        </button>

        <nav aria-label="Ana gezinme" className="mt-4 space-y-1">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="text-ink-500 hover:text-ink-800 aria-[current=page]:text-brand-600 dark:text-ink-400 dark:hover:text-ink-200 dark:aria-[current=page]:text-brand-400 relative flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors"
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-desktop"
                      className="bg-brand-50 dark:bg-brand-500/10 absolute inset-0 rounded-xl"
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 32,
                      }}
                    />
                  )}
                  <Icon size={19} className="relative" />
                  <span className="relative">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex items-center justify-between px-2">
          <ThemeToggle />
          {signOutButton}
        </div>
      </aside>

      <div className="flex-1">
        {/* One line for the whole app rather than a dozen identical error
            cards: when the network is gone every section fails at once, and
            the useful thing to say is why, once. */}
        {!online && (
          <div className="bg-amber-100 px-5 py-2 text-center text-xs font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-300">
            Çevrimdışısın — kayıtlı veriler görünür, yenilenmez.
          </div>
        )}

        <header className="mx-auto flex max-w-md items-center justify-between px-5 pt-6 md:hidden">
          <div className="flex items-center gap-2.5">
            <img
              src={`${import.meta.env.BASE_URL}logo.svg`}
              alt=""
              className="h-7 w-7 rounded-lg"
            />
            <span className="text-sm font-semibold tracking-tight">
              Life Assistant
            </span>
          </div>
          <div className="flex items-center gap-0.5">
            <ThemeToggle />
            {signOutButton}
          </div>
        </header>

        {/* the bottom padding has to clear the FAB, not just the nav bar:
            76px of offset + the 56px button + a little room, plus the safe
            area, or the last control on a long page sits under it */}
        <main className="mx-auto max-w-md px-5 pt-6 pb-[calc(9rem+env(safe-area-inset-bottom))] md:max-w-3xl md:px-10 md:pt-10 md:pb-16">
          <Suspense
            fallback={
              <div className="mt-2 space-y-4">
                <div className="bg-ink-100 dark:bg-ink-800 h-8 w-40 animate-pulse rounded-xl" />
                <div className="bg-ink-100 dark:bg-ink-800 h-40 animate-pulse rounded-3xl" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* sits just above the bottom bar and below the Sheet's overlay (z-40),
          so opening the form covers it like everything else */}
      <motion.button
        onClick={() => setSpendOpen(true)}
        aria-label="Hızlı ekle"
        whileTap={{ scale: 0.92 }}
        className="bg-brand-600 fixed right-5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 flex h-14 w-14 items-center justify-center rounded-full text-white md:hidden"
      >
        <Plus size={26} />
      </motion.button>

      <Sheet
        open={spendOpen}
        onClose={() => setSpendOpen(false)}
        title="Hızlı ekle"
      >
        <div className="mb-4">
          <Segmented<AddMode>
            options={[
              { value: 'spend', label: 'Harcama' },
              { value: 'sentence', label: 'Cümleyle' },
            ]}
            value={addMode}
            onChange={setAddMode}
          />
        </div>
        <Suspense
          fallback={
            <div className="space-y-4">
              <div className="bg-ink-100 dark:bg-ink-800 h-12 animate-pulse rounded-xl" />
              <div className="bg-ink-100 dark:bg-ink-800 h-12 animate-pulse rounded-xl" />
            </div>
          }
        >
          {addMode === 'spend' ? (
            <QuickTransactionForm onDone={() => setSpendOpen(false)} />
          ) : (
            <QuickEntryForm onDone={() => setSpendOpen(false)} />
          )}
        </Suspense>
      </Sheet>

      <nav
        aria-label="Alt gezinme"
        className="border-ink-200/70 dark:border-ink-800/70 dark:bg-ink-950/80 fixed inset-x-0 bottom-0 border-t bg-white/80 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden"
      >
        <div className="mx-auto flex max-w-md items-stretch justify-around">
          {navItems.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className="text-ink-400 aria-[current=page]:text-brand-600 dark:text-ink-500 dark:aria-[current=page]:text-brand-400 relative flex flex-1 flex-col items-center gap-1 py-3 text-xs font-medium transition-colors"
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-mobile"
                      className="bg-brand-600 dark:bg-brand-400 absolute -top-px h-0.5 w-10 rounded-full"
                      transition={{
                        type: 'spring',
                        stiffness: 400,
                        damping: 30,
                      }}
                    />
                  )}
                  <Icon size={22} strokeWidth={isActive ? 2.4 : 2} />
                  <span>{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
