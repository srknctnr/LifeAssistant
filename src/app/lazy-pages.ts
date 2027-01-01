import { lazy } from 'react'

// Route-level code splitting: every page ships as its own chunk, keeping the
// initial bundle flat as modules grow

// only the packaged app has widgets to feed
export const WidgetSync = lazy(() =>
  import('@/features/widget/WidgetSync').then((m) => ({
    default: m.WidgetSync,
  })),
)
export const AuthPage = lazy(() =>
  import('@/features/auth/AuthPage').then((m) => ({ default: m.AuthPage })),
)
export const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({
    default: m.ResetPasswordPage,
  })),
)
export const TodayPage = lazy(() =>
  import('@/features/today/TodayPage').then((m) => ({ default: m.TodayPage })),
)
export const WeekPage = lazy(() =>
  import('@/features/week/WeekPage').then((m) => ({ default: m.WeekPage })),
)
export const PlanWeekPage = lazy(() =>
  import('@/features/week/PlanWeekPage').then((m) => ({
    default: m.PlanWeekPage,
  })),
)
export const SayPage = lazy(() =>
  import('@/features/assistant/SayPage').then((m) => ({ default: m.SayPage })),
)
export const ListsPage = lazy(() =>
  import('@/features/lists/ListsPage').then((m) => ({ default: m.ListsPage })),
)
export const ProductPage = lazy(() =>
  import('@/features/purchases/ProductPage').then((m) => ({
    default: m.ProductPage,
  })),
)
export const MoneyPage = lazy(() =>
  import('@/features/budget/MoneyPage').then((m) => ({ default: m.MoneyPage })),
)
export const MePage = lazy(() =>
  import('@/features/me/MePage').then((m) => ({ default: m.MePage })),
)
export const TripsPage = lazy(() =>
  import('@/features/travel/TripsPage').then((m) => ({ default: m.TripsPage })),
)
export const MoviesPage = lazy(() =>
  import('@/features/movies/MoviesPage').then((m) => ({
    default: m.MoviesPage,
  })),
)
export const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({
    default: m.CalendarPage,
  })),
)
export const FamilyPage = lazy(() =>
  import('@/features/family/FamilyPage').then((m) => ({
    default: m.FamilyPage,
  })),
)
