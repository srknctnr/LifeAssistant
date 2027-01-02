import { Check, Plus, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type FormEvent } from 'react'

import { askDelete } from '@/components/confirm'
import { LoadFailure } from '@/components/LoadFailure'
import { SkeletonRows } from '@/components/SkeletonRows'
import { cardClass, pillAccent } from '@/components/styles'
import { HouseholdPicker } from '@/features/family/HouseholdPicker'
import {
  useAddShopping,
  useDeleteShopping,
  useMeals,
  useSetShoppingDone,
  useShoppingItems,
} from '@/features/market/hooks'
import { buildShoppingList } from '@/features/market/shopping'
import { todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'

export function MarketView() {
  const items = useShoppingItems()
  const meals = useMeals()
  const add = useAddShopping()
  const setDone = useSetShoppingDone()
  const remove = useDeleteShopping()
  const [text, setText] = useState('')

  const list = buildShoppingList(items.data ?? [], meals.data ?? [], todayISO())
  const doneIds = list.groups.flatMap((g) =>
    g.lines.filter((l) => l.done).flatMap((l) => l.ids),
  )
  const failure = add.error ?? setDone.error

  async function submit(event: FormEvent) {
    event.preventDefault()
    const names = text
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
    if (!names.length) return
    try {
      await add.mutateAsync(names)
      setText('')
    } catch {
      // the words stay in the box and the reason is printed below
    }
  }

  return (
    <div className="mt-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-500">
          {items.isSuccess &&
            (list.open
              ? `${list.open} ürün alınacak`
              : list.done
                ? 'Hepsi alındı'
                : 'Liste boş')}
        </p>
        <HouseholdPicker />
      </div>

      <form onSubmit={submit} className="mt-3 flex gap-2">
        <input
          aria-label="Markete ürün ekle"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Süt, ekmek, 6 yumurta…"
          enterKeyHint="done"
          className="min-h-12 min-w-0 flex-1 rounded-full border border-ink-200 bg-white px-5 text-base placeholder:text-ink-400 dark:border-ink-700 dark:bg-ink-900"
        />
        <button
          aria-label="Ekle"
          disabled={!text.trim() || add.isPending}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white disabled:opacity-40"
        >
          <Plus size={22} />
        </button>
      </form>
      {failure && (
        <p role="alert" className="mt-2 text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(failure)}
        </p>
      )}

      <div className="mt-5">
        {items.isError || meals.isError ? (
          <LoadFailure
            what="Market listesi"
            error={items.error ?? meals.error}
            onRetry={() => {
              void items.refetch()
              void meals.refetch()
            }}
          />
        ) : items.isPending || meals.isPending ? (
          <SkeletonRows />
        ) : list.groups.length === 0 ? (
          <p className="px-2 py-8 text-center text-sm text-ink-500">
            Yazdıkların ve haftanın yemeklerinin malzemeleri burada, markette
            gezdiğin sırayla durur.
          </p>
        ) : (
          <div className={`${cardClass} space-y-5`}>
            {list.groups.map((group) => (
              <section key={group.aisle} aria-label={group.aisle}>
                <h2 className="text-sm font-semibold text-ink-500">
                  {group.aisle}
                </h2>
                <ul>
                  <AnimatePresence initial={false}>
                    {group.lines.map((line) => (
                      <motion.li
                        key={line.key}
                        layout
                        exit={{ opacity: 0, x: -16 }}
                        className="flex items-center"
                      >
                        <button
                          role="checkbox"
                          aria-checked={line.done}
                          onClick={() =>
                            setDone.mutate({ ids: line.ids, done: !line.done })
                          }
                          className="flex min-h-12 min-w-0 flex-1 items-center gap-3 text-left"
                        >
                          <span
                            className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition-colors ${
                              line.done
                                ? 'border-brand-600 bg-brand-600 text-white'
                                : 'border-ink-300 dark:border-ink-600'
                            }`}
                          >
                            {line.done && <Check size={15} strokeWidth={3} />}
                          </span>
                          <span
                            className={`min-w-0 font-medium ${line.done ? 'text-ink-400 line-through' : ''}`}
                          >
                            {line.name}
                          </span>
                          {line.reasons.length > 0 && (
                            <span className="ml-auto max-w-[45%] truncate text-right text-[13px] text-ink-400">
                              {line.reasons.join(', ')}
                            </span>
                          )}
                        </button>
                        <button
                          aria-label={`${line.name} ürününü listeden çıkar`}
                          onClick={() =>
                            void askDelete({
                              title: `${line.name} listeden silinsin mi?`,
                              run: () => remove.mutateAsync(line.ids),
                            })
                          }
                          className="-mr-2 flex h-11 w-9 items-center justify-center text-ink-300 hover:text-red-500 dark:text-ink-600"
                        >
                          <X size={16} />
                        </button>
                      </motion.li>
                    ))}
                  </AnimatePresence>
                </ul>
              </section>
            ))}
          </div>
        )}
        {doneIds.length > 0 && (
          <button
            onClick={() =>
              void askDelete({
                title: `Alınan ${doneIds.length} ürün silinsin mi?`,
                detail: 'Alınacaklar listede kalır.',
                run: () => remove.mutateAsync(doneIds),
              })
            }
            className={`${pillAccent} mt-4 w-full`}
          >
            Alınanları temizle
          </button>
        )}
      </div>
    </div>
  )
}
