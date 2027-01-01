import { useState } from 'react'

const KEY = 'la-dismissed'

function read(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(value)
      ? value.filter((v): v is string => typeof v === 'string')
      : []
  } catch {
    return []
  }
}

/** suggestions waved away; the last fifty, so it never grows without end */
export function useDismissed() {
  const [dismissed, setDismissed] = useState(read)
  return {
    dismissed,
    dismiss: (key: string) => {
      const next = [...dismissed, key].slice(-50)
      setDismissed(next)
      try {
        localStorage.setItem(KEY, JSON.stringify(next))
      } catch {
        // stays dismissed for this visit
      }
    },
  }
}
