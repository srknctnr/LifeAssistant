import { motion } from 'motion/react'
import { useId } from 'react'

interface SegmentedProps<T extends string> {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  const id = useId()

  return (
    <div className="flex rounded-xl bg-ink-100 p-1 dark:bg-ink-800">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={`relative min-w-0 flex-1 rounded-lg px-1 py-2 text-sm font-medium transition-colors ${
            value === option.value
              ? 'text-ink-900 dark:text-ink-50'
              : 'text-ink-500 dark:text-ink-400'
          }`}
        >
          {value === option.value && (
            <motion.span
              layoutId={`segmented-${id}`}
              className="absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-ink-700"
              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
            />
          )}
          <span className="relative block truncate">{option.label}</span>
        </button>
      ))}
    </div>
  )
}
