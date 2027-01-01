import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addPricePoint,
  checkPrice,
  listPricePoints,
  previewProduct,
} from '@/features/purchases/api'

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
