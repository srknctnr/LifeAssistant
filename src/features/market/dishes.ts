export interface Dish {
  title: string
  minutes: number
  ingredients: string[]
}

const d = (title: string, minutes: number, ingredients: string): Dish => ({
  title,
  minutes,
  ingredients: ingredients.split(', '),
})

// A starting cookbook, not a recipe database. Once the user has planned a few
// dinners of their own, those come first (see recentDishes) and carry the
// ingredients they actually bought.
export const DISHES: Dish[] = [
  d('Mercimek çorbası', 35, 'Kırmızı mercimek, Soğan, Havuç, Limon'),
  d('Fırında tavuk ve patates', 60, 'Tavuk but, Patates, Biber, Domates'),
  d('Izgara somon ve salata', 25, 'Somon, Marul, Limon, Salatalık'),
  d('Kıymalı makarna', 30, 'Makarna, Kıyma, Domates salçası, Soğan'),
  d('Menemen', 20, 'Yumurta, Domates, Biber, Ekmek'),
  d('Karnıyarık ve pilav', 70, 'Patlıcan, Kıyma, Domates, Pirinç'),
  d('Nohutlu pilav', 40, 'Nohut, Pirinç, Yoğurt, Turşu'),
  d('Tavuk sote', 30, 'Tavuk göğsü, Biber, Mantar, Pirinç'),
  d('Zeytinyağlı taze fasulye', 50, 'Taze fasulye, Domates, Soğan, Yoğurt'),
  d('Köfte ve patates', 45, 'Kıyma, Patates, Maydanoz, Ekmek'),
  d('Ispanaklı yumurta', 25, 'Ispanak, Yumurta, Soğan, Yoğurt'),
  d('Mantarlı erişte', 30, 'Erişte, Mantar, Krema, Kaşar'),
  d(
    'Etli kuru fasulye',
    90,
    'Kuru fasulye, Kuşbaşı et, Domates salçası, Pirinç',
  ),
  d('Fırında sebze', 50, 'Kabak, Patlıcan, Biber, Yoğurt'),
  d('Hamsi tava', 30, 'Hamsi, Mısır unu, Roka, Limon'),
  d('Bulgur pilavı ve cacık', 30, 'Bulgur, Domates, Yoğurt, Salatalık'),
  d('Tavuklu salata', 20, 'Tavuk göğsü, Marul, Domates, Mısır'),
  d('Kabak mücver', 35, 'Kabak, Yumurta, Dereotu, Yoğurt'),
  d('Ev yapımı pizza', 60, 'Un, Maya, Kaşar, Sucuk, Domates salçası'),
  d('Tavuk çorbası ve peynirli tost', 30, 'Tavuk göğsü, Havuç, Ekmek, Kaşar'),
  d('Kısır', 30, 'İnce bulgur, Maydanoz, Domates salçası, Marul'),
  d('Patates oturtma', 60, 'Patates, Kıyma, Soğan, Domates'),
  d('Mercimek köftesi', 45, 'Kırmızı mercimek, İnce bulgur, Maydanoz, Marul'),
  d('Tavuk fajita', 30, 'Tavuk göğsü, Biber, Lavaş, Yoğurt'),
]

/** own dinners first, newest wording wins, each title once */
export function recentDishes(
  meals: {
    title: string
    minutes: number | null
    ingredients: string[]
    planned_on: string
  }[],
): Dish[] {
  const seen = new Map<string, Dish>()
  for (const m of [...meals].sort((a, b) =>
    b.planned_on.localeCompare(a.planned_on),
  )) {
    const key = m.title.trim().toLocaleLowerCase('tr')
    if (!seen.has(key)) {
      seen.set(key, {
        title: m.title,
        minutes: m.minutes ?? 40,
        ingredients: m.ingredients,
      })
    }
  }
  return [...seen.values()]
}
