import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useHousehold } from '@/features/family/household'
import {
  addShoppingItems,
  deleteMeal,
  deleteShoppingItems,
  listMeals,
  listShoppingItems,
  planMeal,
  setShoppingDone,
  type PlanMealInput,
  type ShoppingItem,
} from '@/features/market/api'

const mealsKey = ['meals'] as const
const shoppingKey = ['shopping_items'] as const

export function useMeals() {
  const { familyId } = useHousehold()
  return useQuery({
    queryKey: mealsKey,
    queryFn: listMeals,
    select: (rows) => rows.filter((m) => m.family_id === familyId),
  })
}

export function useShoppingItems() {
  const { familyId } = useHousehold()
  return useQuery({
    queryKey: shoppingKey,
    queryFn: listShoppingItems,
    select: (rows) => rows.filter((i) => i.family_id === familyId),
    // Two people in two aisles of the same shop. Polling only while the list
    // is shared and on screen; a socket for this would be one more thing to
    // keep alive on a phone in a pocket.
    refetchInterval: familyId ? 20_000 : false,
  })
}

function useMarketInvalidation() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: mealsKey })
    void queryClient.invalidateQueries({ queryKey: shoppingKey })
  }
}

export function usePlanMeal() {
  const { familyId } = useHousehold()
  const invalidate = useMarketInvalidation()
  return useMutation({
    mutationFn: (input: Omit<PlanMealInput, 'familyId'>) =>
      planMeal({ ...input, familyId }),
    onSettled: invalidate,
  })
}

export function useDeleteMeal() {
  const invalidate = useMarketInvalidation()
  return useMutation({ mutationFn: deleteMeal, onSettled: invalidate })
}

export function useAddShopping() {
  const { familyId } = useHousehold()
  const invalidate = useMarketInvalidation()
  return useMutation({
    mutationFn: (names: string[]) => addShoppingItems({ names, familyId }),
    onSettled: invalidate,
  })
}

// Optimistic: ticked in a shop, one-handed, on a bad connection. A refusal
// puts the tick back and the page says why.
export function useSetShoppingDone() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: setShoppingDone,
    onMutate: async ({ ids, done }) => {
      await queryClient.cancelQueries({ queryKey: shoppingKey })
      const before = queryClient.getQueryData<ShoppingItem[]>(shoppingKey)
      queryClient.setQueryData<ShoppingItem[]>(shoppingKey, (rows) =>
        rows?.map((r) =>
          ids.includes(r.id)
            ? { ...r, done_at: done ? new Date().toISOString() : null }
            : r,
        ),
      )
      return { before }
    },
    onError: (_error, _input, context) =>
      queryClient.setQueryData(shoppingKey, context?.before),
    onSettled: () => queryClient.invalidateQueries({ queryKey: shoppingKey }),
  })
}

export function useDeleteShopping() {
  const invalidate = useMarketInvalidation()
  return useMutation({ mutationFn: deleteShoppingItems, onSettled: invalidate })
}
