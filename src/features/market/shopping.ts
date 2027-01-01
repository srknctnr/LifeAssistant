import { AISLES, aisleOf, type Aisle } from '@/features/market/aisles'

interface ShoppingRow {
  id: string
  name: string
  name_key: string
  meal_id: string | null
  done_at: string | null
}

interface MealRow {
  id: string
  title: string
  planned_on: string
}

export interface ShoppingLine {
  key: string
  name: string
  /** every row behind this line — ticking it ticks them all */
  ids: string[]
  /** the dinners that asked for it, in cooking order */
  reasons: string[]
  done: boolean
}

export interface ShoppingGroup {
  aisle: Aisle
  lines: ShoppingLine[]
}

/**
 * The list as you walk the shop with it.
 *
 * Two dinners wanting onions are two rows but one thing to put in the basket,
 * so rows sharing a name become one line that says who asked. A dinner that
 * has already been eaten stops asking: its unbought leftovers would otherwise
 * pile up under every new week.
 */
export function buildShoppingList(
  items: ShoppingRow[],
  meals: MealRow[],
  today: string,
): { groups: ShoppingGroup[]; open: number; done: number } {
  const mealById = new Map(meals.map((m) => [m.id, m]))
  const lines = new Map<string, ShoppingLine & { order: string }>()

  for (const item of items) {
    const meal = item.meal_id ? mealById.get(item.meal_id) : undefined
    if (item.meal_id && (!meal || meal.planned_on < today)) continue

    const line = lines.get(item.name_key) ?? {
      key: item.name_key,
      name: item.name,
      ids: [],
      reasons: [],
      done: true,
      order: '',
    }
    line.ids.push(item.id)
    // bought for Monday does not cover what Thursday added since
    line.done = line.done && item.done_at !== null
    if (meal && !line.reasons.includes(meal.title)) {
      line.reasons.push(meal.title)
    }
    lines.set(item.name_key, line)
  }

  const groups = AISLES.map((aisle) => ({
    aisle,
    lines: [...lines.values()]
      .filter((l) => aisleOf(l.name) === aisle)
      .sort(
        (a, b) =>
          Number(a.done) - Number(b.done) || a.name.localeCompare(b.name, 'tr'),
      ),
  })).filter((g) => g.lines.length > 0)

  const done = [...lines.values()].filter((l) => l.done).length
  return { groups, open: lines.size - done, done }
}
