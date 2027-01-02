import { motion } from 'motion/react'

interface SwitchProps {
  checked: boolean
  onChange: (checked: boolean) => void
  label: string
}

export function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-4 py-1 text-left"
    >
      <span className="text-sm font-medium text-ink-700 dark:text-ink-300">
        {label}
      </span>
      <span
        className={`flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors ${
          checked ? 'bg-brand-600' : 'bg-ink-200 dark:bg-ink-700'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 500, damping: 32 }}
          className={`h-5 w-5 rounded-full bg-white shadow ${
            checked ? 'ml-auto' : ''
          }`}
        />
      </span>
    </button>
  )
}
