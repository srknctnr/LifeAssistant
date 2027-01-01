const FALLBACK = [50, 120, 250]

/** the amounts this person actually types, so one tap is usually enough */
export function usualAmounts(transactions: { amount: number }[]): number[] {
  const counts = new Map<number, number>()
  for (const t of transactions.slice(0, 60)) {
    counts.set(t.amount, (counts.get(t.amount) ?? 0) + 1)
  }
  const own = [...counts]
    .filter(([, n]) => n > 1)
    .sort((a, b) => b[1] - a[1])
    .map(([amount]) => amount)
  return [...new Set([...own, ...FALLBACK])].slice(0, 3).sort((a, b) => a - b)
}
