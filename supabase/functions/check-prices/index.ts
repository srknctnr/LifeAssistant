import type { SupabaseClient } from 'npm:@supabase/supabase-js@2'

import { admin, callerId, json, serve, UserError } from '../_shared/http.ts'
import {
  isPlausible,
  isPrivateAddress,
  looksBlocked,
  publicUrl,
  readProduct,
  type PageProduct,
} from '../_shared/price.ts'

type Reason = 'blocked' | 'no_price' | 'unreachable' | 'unsure'
interface Result extends PageProduct {
  reason: Reason | null
}

interface Item {
  id: string
  user_id: string
  product_url: string | null
  estimated_amount: number
  currency: string
  status: string
}

const MAX_BYTES = 3_000_000
const TIMEOUT_MS = 12_000
const CRON_BUDGET_MS = 100_000
const FIELDS = 'id, user_id, product_url, estimated_amount, currency, status'

const nothing = (reason: Reason): Result => ({
  title: null,
  price: null,
  currency: null,
  reason,
})

async function resolvesPublic(host: string): Promise<boolean> {
  const answers = await Promise.allSettled([
    Deno.resolveDns(host, 'A'),
    Deno.resolveDns(host, 'AAAA'),
  ])
  const addresses = answers.flatMap((a) =>
    a.status === 'fulfilled' ? a.value : [],
  )
  // no answer is not a yes: an address nobody vouched for is not opened
  return addresses.length > 0 && !addresses.some(isPrivateAddress)
}

async function readLimited(response: Response): Promise<string> {
  const reader = response.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < MAX_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.length
  }
  await reader.cancel().catch(() => {})
  const all = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    all.set(chunk, at)
    at += chunk.length
  }
  const charset = response.headers
    .get('content-type')
    ?.match(/charset=["']?([\w-]+)/i)?.[1]
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(all)
  } catch {
    return new TextDecoder().decode(all)
  }
}

/**
 * One plain request that says what it is. A shop that answers "no robots" is
 * taken at its word; the app then asks the user to type the price.
 */
async function look(address: unknown): Promise<Result> {
  let url = publicUrl(address)
  if (!url) return nothing('unreachable')
  const signal = AbortSignal.timeout(TIMEOUT_MS)
  try {
    for (let hop = 0; hop < 5; hop++) {
      if (!(await resolvesPublic(url.hostname))) return nothing('unreachable')
      const response: Response = await fetch(url, {
        // followed by hand, so every hop passes the same check as the first
        redirect: 'manual',
        signal,
        headers: {
          'User-Agent': 'WishlistPriceCheck/1.0',
          Accept: 'text/html,application/xhtml+xml',
          'Accept-Language': 'tr-TR,tr;q=0.9,en;q=0.5',
        },
      })
      if (response.status >= 300 && response.status < 400) {
        await response.body?.cancel()
        const next = response.headers.get('location')
        url = next ? publicUrl(new URL(next, url).href) : null
        if (!url) return nothing('unreachable')
        continue
      }
      const html = await readLimited(response)
      const product = response.ok ? readProduct(html) : null
      if (product?.price) return { ...product, reason: null }
      if (looksBlocked(response.status, html)) return nothing('blocked')
      if (!response.ok) return nothing('unreachable')
      return { ...nothing('no_price'), title: product?.title ?? null }
    }
    return nothing('unreachable')
  } catch {
    return nothing('unreachable')
  }
}

async function check(db: SupabaseClient, item: Item): Promise<Result> {
  // Stamped before looking. If a page ever takes the whole run down with it,
  // it must not be first in line again tomorrow and stop everyone's prices.
  const { error: stampError } = await db
    .from('wishlist_items')
    .update({ price_checked_at: new Date().toISOString() })
    .eq('id', item.id)
  if (stampError) throw stampError

  let result = await look(item.product_url)

  const { data: last, error } = await db
    .from('price_points')
    .select('price')
    .eq('wishlist_item_id', item.id)
    .eq('currency', item.currency)
    .order('seen_at', { ascending: false })
    .limit(1)
    .maybeSingle()
  if (error) throw error
  const known = Number(last?.price ?? item.estimated_amount)

  if (
    result.price &&
    ((result.currency && result.currency !== item.currency) ||
      !isPlausible(result.price, known))
  ) {
    result = { ...result, reason: 'unsure' }
  }

  const found = result.reason === null ? result.price : null
  if (found && found !== Number(last?.price)) {
    const { error: insertError } = await db.from('price_points').insert({
      user_id: item.user_id,
      wishlist_item_id: item.id,
      price: found,
      currency: item.currency,
      source: 'auto',
    })
    if (insertError) throw insertError
  }
  const { error: updateError } = await db
    .from('wishlist_items')
    .update({
      price_checked_at: new Date().toISOString(),
      price_check_error: result.reason,
      // A wish simply costs what it costs now. Once it is a plan, the number
      // the plan was made with stands until its owner changes it.
      ...(found && item.status === 'active' && { estimated_amount: found }),
    })
    .eq('id', item.id)
  if (updateError) throw updateError
  return result
}

/** compares without telling, by how long it took, how much was right */
async function sameSecret(a: string, b: string): Promise<boolean> {
  const digest = async (s: string) =>
    new Uint8Array(
      await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)),
    )
  const [x, y] = await Promise.all([digest(a), digest(b)])
  return x.every((byte, i) => byte === y[i])
}

serve(async (req) => {
  const db = admin()
  const cron = req.headers.get('x-cron-secret')
  if (cron !== null) {
    const secret = Deno.env.get('CRON_SECRET')
    if (!secret || !(await sameSecret(cron, secret))) {
      throw new UserError('Yetkisiz.', 401)
    }
    const started = Date.now()
    const stale = new Date(started - 20 * 3_600_000).toISOString()
    const { data, error } = await db
      .from('wishlist_items')
      .select(FIELDS)
      .in('status', ['active', 'converted'])
      .not('product_url', 'is', null)
      .or(`price_checked_at.is.null,price_checked_at.lt.${stale}`)
      .order('price_checked_at', { ascending: true, nullsFirst: true })
      .limit(60)
    if (error) throw error
    let checked = 0
    for (const item of data as Item[]) {
      // what does not fit today is first in line tomorrow
      if (Date.now() - started > CRON_BUDGET_MS) break
      try {
        await check(db, item)
        checked += 1
      } catch (failure) {
        console.error('check failed', item.id, failure)
      }
    }
    return json({ checked, due: data.length })
  }

  const userId = await callerId(req, db)
  const input = await req.json().catch(() => ({}))
  if (input.action === 'preview') return json(await look(input.url))
  if (input.action === 'check') {
    const { data, error } = await db
      .from('wishlist_items')
      .select(FIELDS)
      .eq('id', String(input.itemId))
      // the service role sees everyone's rows; this line is the permission
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    if (!data?.product_url) throw new UserError('Bu ürünün linki yok.', 404)
    return json(await check(db, data as Item))
  }
  throw new UserError('Bilinmeyen işlem.')
})
