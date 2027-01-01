import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { googleProblemKey } from '@/features/google/mirror'

/** says out loud when the copy in Google fell behind, or could not be read */
export function GoogleProblem({ error }: { error?: Error | null }) {
  // written by mirror.ts; never fetched
  const problem = useQuery<string | null>({
    queryKey: googleProblemKey,
    queryFn: () => null,
    enabled: false,
    initialData: null,
  })
  const text = problem.data ?? error?.message
  if (!text) return null
  return (
    <p
      role="alert"
      className="mt-4 rounded-2xl bg-amber-100 px-4 py-3 text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
    >
      Google Takvim: {text}{' '}
      <Link to="/me" className="font-semibold underline">
        Ayarlara git
      </Link>
    </p>
  )
}
