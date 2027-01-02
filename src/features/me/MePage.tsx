import {
  CalendarDays,
  ChevronRight,
  Clapperboard,
  LogOut,
  Plane,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'

import { askDelete } from '@/components/confirm'
import { PageTransition } from '@/components/PageTransition'
import { cardClass, pillAccent, pillPrimary } from '@/components/styles'
import { Switch } from '@/components/Switch'
import { PageTitle } from '@/components/ui'
import { useAuth } from '@/features/auth/useAuth'
import { useEvents } from '@/features/calendar/hooks'
import { HouseholdPicker } from '@/features/family/HouseholdPicker'
import { GoogleProblem } from '@/features/google/GoogleProblem'
import {
  isGoogleConfigured,
  preloadGoogle,
  useConnectGoogle,
  useDisconnectGoogle,
  useGoogleStatus,
} from '@/features/google/hooks'
import { mirrorAll } from '@/features/google/mirror'
import { todayISO } from '@/lib/dates'
import { isNativeApp } from '@/lib/native-app'
import { useTheme } from '@/lib/theme'

const LINKS: { to: string; label: string; sub: string; icon: LucideIcon }[] = [
  {
    to: '/family',
    label: 'Gruplar ve ortak kasa',
    sub: 'Evdekiler, arkadaşlar, kim kime borçlu',
    icon: Users,
  },
  {
    to: '/calendar',
    label: 'Ay görünümü',
    sub: 'Takvim, ajanda ve dışa aktarma',
    icon: CalendarDays,
  },
  {
    to: '/movies',
    label: 'Filmler',
    sub: 'İzleme listen, puanların, öneriler',
    icon: Clapperboard,
  },
  {
    to: '/trips',
    label: 'Geziler',
    sub: 'Gün gün plan ve bavul listesi',
    icon: Plane,
  },
]

export function MePage() {
  const { session, signOut } = useAuth()
  const { theme, toggle } = useTheme()
  return (
    <PageTransition>
      <PageTitle sub={session?.user.email}>Hesabın</PageTitle>

      <ul
        className={`${cardClass} mt-5 divide-y divide-ink-100 py-1.5 dark:divide-ink-800`}
      >
        {LINKS.map(({ to, label, sub, icon: Icon }) => (
          <li key={to}>
            <Link to={to} className="flex min-h-16 items-center gap-4 py-2.5">
              <Icon
                size={20}
                className="shrink-0 text-brand-700 dark:text-brand-300"
              />
              <span className="min-w-0 flex-1">
                <span className="block font-medium">{label}</span>
                <span className="block truncate text-[13px] text-ink-500">
                  {sub}
                </span>
              </span>
              <ChevronRight size={18} className="shrink-0 text-ink-400" />
            </Link>
          </li>
        ))}
      </ul>

      <section className={`${cardClass} mt-3`}>
        <h2 className="font-semibold">Market ve yemekler kiminle?</h2>
        <p className="mt-1 mb-3 text-sm text-ink-500">
          Bir grup seçersen listeyi ve yemek planını oradakiler de görür ve
          işaretler.
        </p>
        <HouseholdPicker />
      </section>

      <GoogleCard />

      <section className={`${cardClass} mt-3`}>
        <Switch
          checked={theme === 'dark'}
          onChange={toggle}
          label="Koyu görünüm"
        />
      </section>

      <button
        onClick={() => void signOut()}
        className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 font-semibold text-ink-500"
      >
        <LogOut size={17} /> Çıkış yap
      </button>
    </PageTransition>
  )
}

function GoogleCard() {
  const status = useGoogleStatus()
  const events = useEvents()
  const queryClient = useQueryClient()
  const connect = useConnectGoogle()
  const disconnect = useDisconnectGoogle()
  useEffect(() => {
    if (!isNativeApp) preloadGoogle()
  }, [])

  const connected = status.data?.connected
  const failure = connect.error ?? status.error
  return (
    <section className={`${cardClass} mt-3`}>
      <h2 className="font-semibold">Google Takvim</h2>
      <p className="mt-1 text-sm text-pretty text-ink-500">
        {!isGoogleConfigured
          ? 'Bağlantı henüz kurulmadı. Kurulum adımları projedeki docs/kurulum.md dosyasında.'
          : connected
            ? 'Bağlı. Planların Google’a düşer, oradaki işlerin de haftanda görünür.'
            : isNativeApp
              ? 'Bağlamak için uygulamayı bir kez Chrome’da aç. Bağladıktan sonra burada da çalışır.'
              : 'Bağlarsan film gecelerin ve planların telefonundaki takvime düşer, oradaki işlerin de haftanda görünür.'}
      </p>
      {isGoogleConfigured && (connected || !isNativeApp) && (
        <button
          disabled={
            status.isPending || connect.isPending || disconnect.isPending
          }
          onClick={() =>
            connected
              ? void askDelete({
                  title: 'Google Takvim bağlantısı kesilsin mi?',
                  detail:
                    'Yeni planların artık oraya düşmez. İstediğinde yeniden bağlayabilirsin.',
                  action: 'Kes',
                  run: () => disconnect.mutateAsync(),
                })
              : connect.mutate(undefined, {
                  // plans made before the connection belong there too
                  onSuccess: () => {
                    const ahead = (events.data ?? []).filter(
                      (e) => e.starts_on >= todayISO(),
                    )
                    if (ahead.length) mirrorAll(queryClient, ahead)
                  },
                })
          }
          className={`${connected ? pillAccent : pillPrimary} mt-4`}
        >
          {connect.isPending
            ? 'Bekleniyor…'
            : connected
              ? 'Bağlantıyı kes'
              : 'Google Takvim’i bağla'}
        </button>
      )}
      {failure && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {failure.message}
        </p>
      )}
      <GoogleProblem />
    </section>
  )
}
