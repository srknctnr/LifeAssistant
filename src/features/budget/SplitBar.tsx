import { motion } from 'motion/react'

import { formatMoney } from '@/lib/money'

export function SplitBar({ parts }: { parts: [string, number, string][] }) {
  const total = parts.reduce((sum, [, v]) => sum + Math.max(0, v), 0)
  if (total <= 0) return null
  return (
    <>
      <div className="mt-4 flex h-4 gap-0.5 overflow-hidden rounded-full">
        {parts.map(([label, value, color]) =>
          value > 0 ? (
            <motion.span
              key={label}
              className={color}
              initial={{ width: 0 }}
              animate={{ width: `${(value / total) * 100}%` }}
              transition={{ type: 'spring', stiffness: 110, damping: 24 }}
            />
          ) : null,
        )}
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
        {parts.map(([label, value, color]) => (
          <div key={label} className="flex items-center gap-2">
            <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${color}`} />
            <dt className="truncate text-ink-500">{label}</dt>
            <dd className="ml-auto font-medium tabular-nums">
              {formatMoney(Math.round(value))}
            </dd>
          </div>
        ))}
      </dl>
    </>
  )
}
