export function EmptyState({ text }: { text: string }) {
  return (
    <div className="border-ink-200 text-ink-400 dark:border-ink-800 rounded-2xl border border-dashed p-5 text-center text-sm">
      {text}
    </div>
  )
}
