import {
  ArrowLeft,
  CalendarRange,
  Home,
  ListChecks,
  MessageCircle,
  UserRound,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { motion } from 'motion/react'
import { Suspense, useEffect, useRef } from 'react'
import {
  Link,
  NavLink,
  Outlet,
  useLocation,
  useNavigate,
} from 'react-router-dom'

import { WidgetSync } from '@/app/lazy-pages'
import { ViewSwitch } from '@/features/family/ViewSwitch'
import { useReminders, useReminderSync } from '@/features/reminders/hooks'
import { dueReminderCount } from '@/features/reminders/reminder-sync'
import { todayISO } from '@/lib/dates'
import { isNativeApp } from '@/lib/native-app'
import { useAppBadge } from '@/lib/use-app-badge'
import { useOnline } from '@/lib/use-online'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}
const before: NavItem[] = [
  { to: '/', label: 'Bugün', icon: Home },
  { to: '/week', label: 'Hafta', icon: CalendarRange },
]
const after: NavItem[] = [
  { to: '/lists', label: 'Listeler', icon: ListChecks },
  { to: '/money', label: 'Para', icon: Wallet },
]

/** pages reached from Hesabın, outside the tabs: an installed app has no back button */
const SIDE_PAGES = ['/me', '/family', '/movies', '/calendar']
/** nothing on these changes with whose view it is */
const NO_VIEW = ['/me', '/family']

export function AppLayout() {
  const navigate = useNavigate()
  const online = useOnline()
  // here rather than on one page: a plan made in Hafta needs its reminder
  // whether or not Bugün is ever opened
  useReminderSync()
  // The installed icon carries the count, which is the one nudge that
  // survives the app being closed without a push server behind it.
  const reminders = useReminders()
  useAppBadge(dueReminderCount(reminders.data ?? [], todayISO()))

  const { pathname } = useLocation()
  // a new page starts at its top; the browser only does this for real loads
  const last = useRef(pathname)
  useEffect(() => {
    if (last.current !== pathname) window.scrollTo(0, 0)
    last.current = pathname
  }, [pathname])

  return (
    <div className="min-h-dvh md:flex">
      {isNativeApp && (
        <Suspense fallback={null}>
          <WidgetSync />
        </Suspense>
      )}
      <aside className="sticky top-0 hidden h-dvh w-60 flex-col px-4 py-6 md:flex">
        <div className="flex items-center gap-2.5 px-2">
          <img
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            className="h-8 w-8 rounded-lg"
          />
          <span className="font-display font-semibold">Life Assistant</span>
        </div>
        <Link
          to="/say"
          className="mt-7 flex min-h-12 items-center justify-center gap-2 rounded-full bg-brand-600 font-semibold text-white transition-colors hover:bg-brand-500"
        >
          <MessageCircle size={18} /> Söyle
        </Link>
        <nav aria-label="Ana gezinme" className="mt-4 space-y-1">
          {[...before, ...after].map((item) => (
            <SideLink key={item.to} {...item} />
          ))}
        </nav>
        <div className="mt-auto">
          <SideLink to="/me" label="Hesabın" icon={UserRound} />
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* One line for the whole app rather than a dozen identical error
            cards: when the network is gone every section fails at once, and
            the useful thing to say is why, once. */}
        {!online && (
          <div className="bg-amber-100 px-5 py-2 text-center text-sm font-medium text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
            Çevrimdışısın. Kayıtlı veriler görünür, yenilenmez.
          </div>
        )}
        <main className="relative mx-auto max-w-md px-5 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[calc(7.5rem+env(safe-area-inset-bottom))] md:max-w-2xl md:px-10 md:pt-10 md:pb-16">
          {pathname === '/' && (
            <Link
              to="/me"
              aria-label="Hesabın"
              className="absolute right-5 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink-600 md:hidden dark:bg-ink-900 dark:text-ink-300"
            >
              <UserRound size={20} />
            </Link>
          )}
          {SIDE_PAGES.includes(pathname) && (
            <button
              onClick={() => navigate(pathname === '/me' ? '/' : '/me')}
              className="-mt-2 mb-1 -ml-2 flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-ink-500 md:hidden"
            >
              <ArrowLeft size={17} /> {pathname === '/me' ? 'Bugün' : 'Hesabın'}
            </button>
          )}
          {!NO_VIEW.includes(pathname) &&
            !pathname.startsWith('/lists/urun/') && (
              <ViewSwitch
                className={pathname === '/' ? 'mr-14 md:mr-auto' : ''}
              />
            )}
          <Suspense
            fallback={
              <div className="mt-2 space-y-4">
                <div className="h-8 w-40 animate-pulse rounded-xl bg-ink-100 dark:bg-ink-800" />
                <div className="h-40 animate-pulse rounded-3xl bg-ink-100 dark:bg-ink-800" />
              </div>
            }
          >
            <Outlet />
          </Suspense>
        </main>
      </div>

      <nav
        aria-label="Alt gezinme"
        className="fixed inset-x-0 bottom-0 z-30 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg md:hidden dark:bg-ink-900/95"
      >
        <div className="mx-auto flex max-w-md items-stretch px-1">
          {before.map((item) => (
            <TabLink key={item.to} {...item} />
          ))}
          <NavLink
            to="/say"
            aria-label="Söyle"
            className="flex flex-1 items-center justify-center"
          >
            <motion.span
              whileTap={{ scale: 0.92 }}
              className="-mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-brand-600 text-white"
            >
              <MessageCircle size={24} />
            </motion.span>
          </NavLink>
          {after.map((item) => (
            <TabLink key={item.to} {...item} />
          ))}
        </div>
      </nav>
    </div>
  )
}

function TabLink({ to, label, icon: Icon }: NavItem) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className="flex min-h-16 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium text-ink-500 aria-[current=page]:text-brand-700 dark:text-ink-400 dark:aria-[current=page]:text-brand-300"
    >
      {({ isActive }) => (
        <>
          <Icon size={22} strokeWidth={isActive ? 2.4 : 1.9} />
          <span>{label}</span>
        </>
      )}
    </NavLink>
  )
}

function SideLink({ to, label, icon: Icon }: NavItem) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className="flex min-h-11 items-center gap-3 rounded-2xl px-3.5 text-sm font-medium text-ink-500 transition-colors hover:text-ink-800 aria-[current=page]:bg-white aria-[current=page]:text-brand-700 dark:text-ink-400 dark:hover:text-ink-100 dark:aria-[current=page]:bg-ink-900 dark:aria-[current=page]:text-brand-300"
    >
      <Icon size={19} />
      {label}
    </NavLink>
  )
}
