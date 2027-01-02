/** my own rows still stand when the family's could not be read */
export function TheirsProblem({
  error,
  retry,
}: {
  error: unknown
  retry: () => void
}) {
  if (!error) return null
  return (
    <p
      role="alert"
      className="mt-4 rounded-2xl bg-amber-100 px-4 py-2 text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-200"
    >
      Ailenin kayıtları yüklenemedi, yalnız seninkiler görünüyor.{' '}
      <button onClick={retry} className="min-h-11 font-semibold underline">
        Tekrar dene
      </button>
    </p>
  )
}
