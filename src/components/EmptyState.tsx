export function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-200 p-5 text-center text-sm text-ink-400 dark:border-ink-800">
      {text}
    </div>
  )
}
