import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

import { routes } from '@/app/router'
import { AuthProvider } from '@/features/auth/AuthProvider'

vi.mock('@/lib/supabase', () => {
  const session = {
    user: { id: 'user-1', email: 'test@example.com' },
    access_token: 'fake-token',
  }
  return {
    currentUserId: () => Promise.resolve('user-1'),
    supabase: {
      auth: {
        getSession: () => Promise.resolve({ data: { session } }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe: () => {} } },
        }),
        signOut: () => Promise.resolve({ error: null }),
      },
      // every read answers "nothing yet", whatever it chains
      from: () => {
        const builder: Record<string, unknown> = {
          then: (resolve: (v: unknown) => unknown) =>
            resolve({ data: [], error: null }),
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
        }
        for (const method of [
          'select',
          'eq',
          'order',
          'gte',
          'in',
          'limit',
          'is',
          'or',
        ]) {
          builder[method] = () => builder
        }
        return builder
      },
    },
  }
})

function renderAt(path: string) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

describe('app routes (authenticated)', () => {
  it.each([
    ['/week', 'Hafta'],
    ['/week/plan', 'Haftayı kuralım'],
    ['/say', 'Söyle'],
    ['/lists', 'Listeler'],
    ['/money', 'Para'],
    ['/me', 'Hesabın'],
    ['/movies', 'Filmler'],
    ['/calendar', 'Takvim'],
    ['/family', 'Gruplarım'],
    // addresses from before the redesign
    ['/budget', 'Para'],
    ['/wishlist', 'Listeler'],
  ])('%s shows %s', async (path, name) => {
    renderAt(path)
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
  })

  it('opens on today, with an empty account invited to enter an income', async () => {
    renderAt('/')
    expect(
      await screen.findByText('Bugün ne harcayabileceğini söyleyeyim'),
    ).toBeInTheDocument()
  })

  it('opens the spend form from the home screen shortcut', async () => {
    renderAt('/?add=harcama')
    expect(
      await screen.findByRole('dialog', { name: 'Harcama gir' }),
    ).toBeInTheDocument()
  })
})
