import { Suspense, type ReactNode } from 'react'
import {
  createBrowserRouter,
  Navigate,
  type RouteObject,
} from 'react-router-dom'

import {
  AuthPage,
  CalendarPage,
  FamilyPage,
  ListsPage,
  MePage,
  MoneyPage,
  MoviesPage,
  PlanWeekPage,
  ProductPage,
  ResetPasswordPage,
  SayPage,
  TodayPage,
  TripsPage,
  WeekPage,
} from '@/app/lazy-pages'
import { AppLayout } from '@/app/layouts/AppLayout'
import { SplashScreen } from '@/components/SplashScreen'
import { RequireAuth } from '@/features/auth/RequireAuth'

// Pages inside AppLayout suspend into the layout's skeleton fallback; the
// standalone auth pages get a full-screen one
function fullScreen(node: ReactNode) {
  return <Suspense fallback={<SplashScreen />}>{node}</Suspense>
}

export const routes: RouteObject[] = [
  { path: '/auth', element: fullScreen(<AuthPage />) },
  { path: '/reset-password', element: fullScreen(<ResetPasswordPage />) },
  {
    element: <RequireAuth />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: '/', element: <TodayPage /> },
          { path: '/week', element: <WeekPage /> },
          { path: '/week/plan', element: <PlanWeekPage /> },
          { path: '/say', element: <SayPage /> },
          { path: '/lists', element: <ListsPage /> },
          { path: '/lists/urun/:id', element: <ProductPage /> },
          { path: '/money', element: <MoneyPage /> },
          { path: '/me', element: <MePage /> },
          { path: '/trips', element: <TripsPage /> },
          { path: '/movies', element: <MoviesPage /> },
          { path: '/calendar', element: <CalendarPage /> },
          { path: '/family', element: <FamilyPage /> },
          // where these lived before; old bookmarks and home screen icons
          { path: '/budget', element: <Navigate to="/money" replace /> },
          {
            path: '/wishlist',
            element: <Navigate to="/lists?tab=buyuk" replace />,
          },
          { path: '*', element: <Navigate to="/" replace /> },
        ],
      },
    ],
  },
]

// '/LifeAssistant' on GitHub Pages, '/' elsewhere
const basename = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/'

export const router = createBrowserRouter(routes, { basename })
