import { useId, useState } from 'react'

import type { PricePointLike } from '@/features/purchases/plan'
import { formatDate } from '@/lib/dates'
import { formatMoney } from '@/lib/money'

const W = 320
const H = 120
const PAD = 10

/**
 * Price over time as steps, because a price holds until the day it changes; a
 * slope between two checks would draw prices nobody was ever offered. One
 * series, so no legend. The same numbers are in the list underneath.
 */
export function PriceChart({
  points,
  currency,
}: {
  points: PricePointLike[]
  currency: string
}) {
  const id = useId()
  const [active, setActive] = useState<number | null>(null)
  const sorted = [...points].sort((a, b) => a.seen_at.localeCompare(b.seen_at))
  if (sorted.length < 2) return null

  const times = sorted.map((p) => Date.parse(p.seen_at))
  const prices = sorted.map((p) => p.price)
  const min = Math.min(...prices)
  const max = Math.max(...prices)
  const span = max - min || max * 0.1 || 1
  const range = times[times.length - 1] - times[0] || 1
  const x = (i: number) => PAD + ((times[i] - times[0]) / range) * (W - 2 * PAD)
  const y = (i: number) => PAD + ((max - prices[i]) / span) * (H - 2 * PAD)
  const path = sorted
    .map((_, i) => (i ? `H${x(i)}V${y(i)}` : `M${x(0)} ${y(0)}`))
    .join('')
  const shown = active ?? sorted.length - 1

  function pick(clientX: number, box: DOMRect) {
    const at = ((clientX - box.left) / box.width) * W
    let best = 0
    sorted.forEach((_, i) => {
      if (Math.abs(x(i) - at) < Math.abs(x(best) - at)) best = i
    })
    setActive(best)
  }

  return (
    <figure className="mt-4">
      <figcaption id={id} className="text-sm">
        <span className="font-semibold tabular-nums">
          {formatMoney(prices[shown], currency)}
        </span>{' '}
        <span className="text-ink-500">
          {formatDate(sorted[shown].seen_at)}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-labelledby={id}
        className="mt-2 w-full touch-pan-y"
        onPointerMove={(e) =>
          pick(e.clientX, e.currentTarget.getBoundingClientRect())
        }
        onPointerDown={(e) =>
          pick(e.clientX, e.currentTarget.getBoundingClientRect())
        }
        onPointerLeave={() => setActive(null)}
      >
        <line
          x1={PAD}
          x2={W - PAD}
          y1={H - 1}
          y2={H - 1}
          className="stroke-ink-200 dark:stroke-ink-700"
        />
        {active !== null && (
          <line
            x1={x(shown)}
            x2={x(shown)}
            y1={0}
            y2={H}
            className="stroke-ink-300 dark:stroke-ink-600"
          />
        )}
        <path
          d={path}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          className="stroke-brand-500"
        />
        <circle
          cx={x(shown)}
          cy={y(shown)}
          r={5}
          strokeWidth={2}
          className="fill-brand-500 stroke-white dark:stroke-ink-900"
        />
      </svg>
      <div className="flex justify-between text-[13px] text-ink-500">
        <span>{formatDate(sorted[0].seen_at)}</span>
        <span>{formatDate(sorted[sorted.length - 1].seen_at)}</span>
      </div>
    </figure>
  )
}
