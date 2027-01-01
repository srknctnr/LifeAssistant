import { ArrowLeft } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { TripsView } from '@/features/travel/TripsView'

export function TripsPage() {
  const navigate = useNavigate()
  return (
    <PageTransition>
      <button
        onClick={() => navigate('/lists?tab=buyuk')}
        className="-ml-2 flex min-h-11 items-center gap-1.5 px-2 text-sm font-medium text-ink-500"
      >
        <ArrowLeft size={17} /> Listeler
      </button>
      <TripsView />
    </PageTransition>
  )
}
