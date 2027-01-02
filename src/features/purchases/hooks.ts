import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addPricePoint,
  checkPrice,
  listPricePoints,
  listWishOrders,
  previewProduct,
  saveWishOrder,
} from '@/features/purchases/api'
import { mergeOrder, orderOf, type WishOrder } from '@/features/purchases/order'

const pricesKey = ['price_points'] as const

export function usePricePoints() {
  return useQuery({ queryKey: pricesKey, queryFn: listPricePoints })
}

function usePriceInvalidation() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: pricesKey })
    void queryClient.invalidateQueries({ queryKey: ['wishlist_items'] })
  }
}

export function useAddPrice() {
  const invalidate = usePriceInvalidation()
  return useMutation({ mutationFn: addPricePoint, onSettled: invalidate })
}

export function useCheckPrice() {
  const invalidate = usePriceInvalidation()
  return useMutation({ mutationFn: checkPrice, onSettled: invalidate })
}

export function usePreviewProduct() {
  return useMutation({ mutationFn: previewProduct })
}

const ordersKey = ['wish_orders'] as const

/** the list's order, and the way to change it */
export function useWishOrder(familyId: string | null) {
  const queryClient = useQueryClient()
  const orders = useQuery({
    queryKey: ordersKey,
    queryFn: listWishOrders,
    // somebody else may have sorted the shared list
    refetchOnWindowFocus: true,
  })
  const save = useMutation({
    mutationFn: saveWishOrder,
    // the row stays where the finger left it while this is on its way
    onMutate: ({ familyId, ids }) => {
      queryClient.setQueryData<WishOrder[]>(ordersKey, (rows = []) => [
        ...rows.filter((r) => r.family_id !== familyId),
        { user_id: null, family_id: familyId, item_ids: ids },
      ])
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ordersKey }),
  })
  const order = orderOf(orders.data ?? [], familyId)
  return {
    orders,
    order,
    error: save.error,
    arrange: (visible: string[]) =>
      save.mutate({ familyId, ids: mergeOrder(order, visible) }),
  }
}
