import type { Tables } from '@/lib/database.types'
import type { WishOrder } from '@/features/purchases/order'
import { currentUserId, supabase } from '@/lib/supabase'

export type PricePoint = Tables<'price_points'>

export async function listPricePoints(): Promise<PricePoint[]> {
  const { data, error } = await supabase
    .from('price_points')
    .select('*')
    .eq('user_id', await currentUserId())
    .order('seen_at', { ascending: true })
  if (error) throw error
  return data
}

export async function addPricePoint(params: {
  itemId: string
  price: number
  currency: string
}): Promise<void> {
  const { error } = await supabase.from('price_points').insert({
    user_id: await currentUserId(),
    wishlist_item_id: params.itemId,
    price: params.price,
    currency: params.currency,
  })
  if (error) throw error
}

export interface ProductPreview {
  title: string | null
  price: number | null
  currency: string | null
  /** why there is no price, when there is none */
  reason: PriceFailure | null
}

export type PriceFailure = 'blocked' | 'no_price' | 'unreachable' | 'unsure'

export const PRICE_FAILURE_TEXT: Record<PriceFailure, string> = {
  blocked: 'Bu site otomatik bakmaya izin vermiyor. Fiyatı sen yaz.',
  no_price: 'Sayfada fiyat bulamadım. Fiyatı sen yaz.',
  unreachable: 'Sayfaya ulaşamadım. Linki kontrol et ya da fiyatı sen yaz.',
  unsure: 'Bulduğum fiyat çok farklı, emin olamadım. Doğrusunu sen yaz.',
}

export function priceFailureText(reason: string | null): string | null {
  return reason
    ? (PRICE_FAILURE_TEXT[reason as PriceFailure] ??
        PRICE_FAILURE_TEXT.no_price)
    : null
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('check-prices', {
    body,
  })
  if (error) {
    throw new Error('Fiyat servisine ulaşılamadı. Fiyatı elle yazabilirsin.')
  }
  return data as T
}

export const previewProduct = (url: string) =>
  call<ProductPreview>({ action: 'preview', url })
export const checkPrice = (itemId: string) =>
  call<ProductPreview>({ action: 'check', itemId })

export async function listWishOrders(): Promise<WishOrder[]> {
  const { data, error } = await supabase
    .from('wish_orders')
    .select('user_id, family_id, item_ids')
  if (error) throw error
  return data
}

export async function saveWishOrder(params: {
  familyId: string | null
  ids: string[]
}): Promise<void> {
  const { error } = await supabase
    .from('wish_orders')
    .upsert(
      params.familyId
        ? { family_id: params.familyId, item_ids: params.ids }
        : { user_id: await currentUserId(), item_ids: params.ids },
      { onConflict: params.familyId ? 'family_id' : 'user_id' },
    )
  if (error) throw error
}

/**
 * Money for somebody else's product. Their plan and its budget line move in
 * the same transaction, because from here neither can be written directly.
 */
export async function saveForFamily(input: {
  wishId: string
  amount: number
  contributedOn: string
  note: string | null
  /** what their plan asks for afterwards; null leaves it, 0 ends it */
  monthly: number | null
}): Promise<void> {
  const { error } = await supabase.rpc('save_for_family', {
    p_wish: input.wishId,
    p_amount: input.amount,
    p_contributed_on: input.contributedOn,
    p_note: input.note,
    p_monthly: input.monthly,
  })
  if (error) throw error
}

export async function takeBackFamilySaving(input: {
  id: string
  monthly: number | null
}): Promise<void> {
  const { error } = await supabase.rpc('take_back_family_saving', {
    p_id: input.id,
    p_monthly: input.monthly,
  })
  if (error) throw error
}
