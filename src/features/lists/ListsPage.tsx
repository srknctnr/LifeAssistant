import { useSearchParams } from 'react-router-dom'

import { PageTransition } from '@/components/PageTransition'
import { Segmented } from '@/components/Segmented'
import { PageTitle } from '@/components/ui'
import { useHousehold } from '@/features/family/household'
import { FilmAndHobbyView } from '@/features/keyif/KeyifView'
import { MarketView } from '@/features/market/MarketView'
import { BigPurchasesView } from '@/features/purchases/BigPurchasesView'

const TABS = [
  { value: 'market', label: 'Market' },
  { value: 'buyuk', label: 'Büyük alımlar' },
  { value: 'keyif', label: 'Film ve hobi' },
] as const

type Tab = (typeof TABS)[number]['value']

// The tab lives in the address, so a widget, a suggestion and the back button
// all land on the list they meant.
export function ListsPage() {
  const [params, setParams] = useSearchParams()
  const { familyId } = useHousehold()
  const tab: Tab =
    TABS.find((t) => t.value === params.get('tab'))?.value ?? 'market'
  return (
    <PageTransition>
      <PageTitle>Listeler</PageTitle>
      <div className="mt-4">
        <Segmented<Tab>
          options={[...TABS]}
          value={tab}
          onChange={(next) =>
            setParams(next === 'market' ? {} : { tab: next }, { replace: true })
          }
        />
      </div>
      {tab === 'market' ? (
        <MarketView />
      ) : tab === 'buyuk' ? (
        <BigPurchasesView key={familyId} />
      ) : (
        <FilmAndHobbyView />
      )}
    </PageTransition>
  )
}
