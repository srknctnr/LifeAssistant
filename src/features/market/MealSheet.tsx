import { useState } from 'react'

import { askDelete } from '@/components/confirm'
import { Button } from '@/components/Button'
import { Sheet } from '@/components/Sheet'
import { TextField } from '@/components/TextField'
import type { Meal } from '@/features/market/api'
import { DISHES, recentDishes, type Dish } from '@/features/market/dishes'
import { useDeleteMeal, useMeals, usePlanMeal } from '@/features/market/hooks'
import { saveErrorMessage } from '@/lib/errors'
import { foldTr } from '@/lib/turkish'

const label = new Intl.DateTimeFormat('tr-TR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

/** the dinner of one day: pick one, or write your own */
export function MealSheet({
  date,
  onClose,
}: {
  date: string | null
  onClose: () => void
}) {
  const meals = useMeals()
  const current = meals.data?.find((m) => m.planned_on === date)
  return (
    <Sheet
      open={date !== null}
      onClose={onClose}
      title={date ? `${label.format(new Date(`${date}T12:00:00`))} akşamı` : ''}
    >
      {date && (
        <MealForm
          key={date}
          date={date}
          current={current}
          history={meals.data ?? []}
          onDone={onClose}
        />
      )}
    </Sheet>
  )
}

function MealForm({
  date,
  current,
  history,
  onDone,
}: {
  date: string
  current: Meal | undefined
  history: Meal[]
  onDone: () => void
}) {
  const plan = usePlanMeal()
  const remove = useDeleteMeal()
  const [title, setTitle] = useState(current?.title ?? '')
  const [ingredients, setIngredients] = useState(
    current?.ingredients.join(', ') ?? '',
  )
  const [minutes, setMinutes] = useState<number | null>(
    current?.minutes ?? null,
  )

  const own = recentDishes(history)
  const known = new Set(own.map((d) => foldTr(d.title)))
  const all = [...own, ...DISHES.filter((d) => !known.has(foldTr(d.title)))]
  const query = foldTr(title.trim())
  const exact = all.some((d) => foldTr(d.title) === query)
  const options =
    query && !exact ? all.filter((d) => foldTr(d.title).includes(query)) : all
  const failure = plan.error

  function choose(dish: Dish) {
    setTitle(dish.title)
    setIngredients(dish.ingredients.join(', '))
    setMinutes(dish.minutes)
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        plan.mutate(
          {
            date,
            title: title.trim(),
            ingredients: ingredients
              .split(',')
              .map((i) => i.trim())
              .filter(Boolean),
            minutes,
          },
          { onSuccess: onDone },
        )
      }}
    >
      <TextField
        label="Ne pişsin?"
        value={title}
        placeholder="Yaz ya da aşağıdan seç"
        onChange={(e) => setTitle(e.target.value)}
      />
      <div className="-mx-1 flex max-h-44 flex-wrap gap-2 overflow-y-auto px-1 pb-1">
        {options.slice(0, 18).map((dish) => (
          <button
            key={dish.title}
            type="button"
            aria-pressed={foldTr(dish.title) === query}
            onClick={() => choose(dish)}
            className={`min-h-11 rounded-full px-3.5 text-sm font-medium ${
              foldTr(dish.title) === query
                ? 'bg-brand-600 text-white'
                : 'bg-ink-100 dark:bg-ink-800'
            }`}
          >
            {dish.title} <span className="opacity-70">{dish.minutes} dk</span>
          </button>
        ))}
      </div>
      <TextField
        label="Malzemeler (virgülle ayır)"
        value={ingredients}
        placeholder="Domates, biber, yumurta"
        onChange={(e) => setIngredients(e.target.value)}
      />
      <p className="text-sm text-ink-500">
        Malzemeler market listesine eklenir. Evde olanı oradan işaretlersin.
      </p>
      {failure && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {saveErrorMessage(failure)}
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        isLoading={plan.isPending}
        disabled={!title.trim()}
      >
        {current ? 'Değiştir' : 'Plana koy'}
      </Button>
      {current && (
        <button
          type="button"
          disabled={remove.isPending}
          onClick={async () => {
            const gone = await askDelete({
              title: `${current.title} plandan silinsin mi?`,
              detail:
                'Yalnız bu yemek için eklenen malzemeler de listeden çıkar.',
              run: () => remove.mutateAsync(current.id),
            })
            if (gone) onDone()
          }}
          className="min-h-11 w-full text-sm font-semibold text-red-600 dark:text-red-400"
        >
          Bu akşamı boşalt
        </button>
      )}
    </form>
  )
}
