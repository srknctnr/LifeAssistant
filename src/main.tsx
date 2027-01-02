import '@/styles/index.css'

import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'

import { router } from '@/app/router'
import { ConfirmHost } from '@/components/ConfirmHost'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { keepUpToDate } from '@/lib/app-update'
import { acceptAppLinks } from '@/lib/native-app'
import { queryClient } from '@/lib/query-client'
import { applyTheme, getInitialTheme } from '@/lib/theme'

applyTheme(getInitialTheme())
keepUpToDate()
acceptAppLinks((path) => void router.navigate(path))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
        <ConfirmHost />
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
)
