import { useId, type InputHTMLAttributes } from 'react'

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string
}

export function TextField({ label, id, ...props }: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="text-ink-700 dark:text-ink-300 block text-sm font-medium"
      >
        {label}
      </label>
      <input
        id={inputId}
        className="border-ink-200 text-ink-900 placeholder:text-ink-400 focus:border-brand-400 focus:ring-brand-100 dark:border-ink-700 dark:bg-ink-800 dark:text-ink-100 dark:placeholder:text-ink-500 dark:focus:border-brand-500 dark:focus:ring-brand-500/20 w-full rounded-xl border bg-white px-4 py-3 text-base transition focus:ring-4 focus:outline-none"
        {...props}
      />
    </div>
  )
}
