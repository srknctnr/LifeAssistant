// Reading a price off a product page. Pure, so the app's tests run it.
//
// Only what the page states for machines is read: schema.org data and the
// shop's own meta tags. Guessing from visible text would sooner or later pick
// up the instalment, the old price or a recommended product.

export interface PageProduct {
  title: string | null
  price: number | null
  currency: string | null
}

/** "12.499,00", "12,499.00", "12499.0", "12.499" → 12499 */
export function parsePrice(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  let text = String(value).replace(/[^\d.,]/g, '')
  if (!/\d/.test(text)) return null
  const comma = text.lastIndexOf(',')
  const dot = text.lastIndexOf('.')
  if (comma >= 0 && dot >= 0) {
    // the later one is the decimal mark
    text =
      comma > dot
        ? text.replaceAll('.', '').replace(',', '.')
        : text.replaceAll(',', '')
  } else {
    const mark = comma >= 0 ? ',' : '.'
    const parts = text.split(mark)
    // no currency has three decimals, so "12.499" is twelve thousand
    const thousands =
      parts.length > 2 || (parts.length === 2 && parts[1].length === 3)
    text = thousands ? parts.join('') : parts.join('.')
  }
  const price = Math.round(Number(text) * 100) / 100
  return Number.isFinite(price) && price > 0 && price < 1e9 ? price : null
}

export function currencyCode(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const text = value.trim().toUpperCase()
  if (text === 'TL' || text === '₺') return 'TRY'
  if (text === '€') return 'EUR'
  if (text === '$') return 'USD'
  return /^[A-Z]{3}$/.test(text) ? text : null
}

const ENTITIES: Record<string, string> = {
  amp: '&',
  quot: '"',
  apos: "'",
  lt: '<',
  gt: '>',
  nbsp: ' ',
}
function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, n) => safeChar(Number(n)))
    .replace(/&([a-z]+);/gi, (all, name) => ENTITIES[name.toLowerCase()] ?? all)
}
function safeChar(code: number): string {
  return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
}

type Json = Record<string, unknown>

function products(node: unknown, depth = 0): Json[] {
  if (depth > 6 || node === null || typeof node !== 'object') return []
  if (Array.isArray(node)) return node.flatMap((n) => products(n, depth + 1))
  const object = node as Json
  const types = [object['@type']].flat().map(String)
  if (types.some((t) => /(^|\/)Product(Group)?$/.test(t))) return [object]
  return [object['@graph'], object.mainEntity, object.itemListElement].flatMap(
    (n) => products(n, depth + 1),
  )
}

function offerOf(
  product: Json,
): { price: number; currency: string | null } | null {
  const offers = [product.offers].flat().filter(Boolean) as Json[]
  const variants = [product.hasVariant].flat().filter(Boolean) as Json[]
  const found = offers.flatMap((offer) => {
    const spec = [offer.priceSpecification].flat()[0] as Json | undefined
    const price =
      parsePrice(offer.price) ??
      parsePrice(offer.lowPrice) ??
      parsePrice(spec?.price)
    return price === null
      ? []
      : [
          {
            price,
            currency: currencyCode(offer.priceCurrency ?? spec?.priceCurrency),
          },
        ]
  })
  if (found.length) return found.sort((a, b) => a.price - b.price)[0]
  for (const variant of variants) {
    const inner = offerOf({ offers: variant.offers })
    if (inner) return inner
  }
  return null
}

const MAX_TAG = 10_000

/** the text of every JSON-LD script, in page order */
function jsonLd(html: string): string[] {
  const found: string[] = []
  const open = /<script\b([^<>]*)>/gi
  const close = /<\/script>/gi
  for (let m = open.exec(html); m; m = open.exec(html)) {
    close.lastIndex = open.lastIndex
    const end = close.exec(html)
    if (!end) break
    if (m[1].toLowerCase().includes('application/ld+json')) {
      found.push(html.slice(open.lastIndex, end.index))
    }
    open.lastIndex = close.lastIndex
  }
  return found
}

/** attributes of every <tag …>, lower-cased names, decoded values */
function tags(html: string, name: string): Record<string, string>[] {
  // [^<>] rather than [^>]: on a page of unclosed tags the latter rescans the
  // rest of the document from every one of them, for seconds
  const found = html.match(new RegExp(`<${name}\\b[^<>]*>`, 'gi')) ?? []
  return found.map((tag) => {
    if (tag.length > MAX_TAG) return {}
    const attributes: Record<string, string> = {}
    for (const m of tag.matchAll(
      /([a-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi,
    )) {
      attributes[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '')
    }
    return attributes
  })
}

export function readProduct(html: string): PageProduct {
  const meta = tags(html, 'meta')
  const metaOf = (...names: string[]) => {
    for (const name of names) {
      const hit = meta.find(
        (m) => (m.property ?? m.name ?? m.itemprop)?.toLowerCase() === name,
      )
      if (hit?.content?.trim()) return hit.content.trim()
    }
    return null
  }
  const title =
    metaOf('og:title') ??
    decode(html.match(/<title\b[^<>]*>([^<]*)/i)?.[1] ?? '')
      .replace(/\s+/g, ' ')
      .trim()

  for (const script of jsonLd(html)) {
    let data: unknown
    try {
      data = JSON.parse(script.trim())
    } catch {
      continue
    }
    // the first product is the page's own; the rest are recommendations
    const product = products(data)[0]
    const offer = product && offerOf(product)
    if (offer) {
      const name = typeof product.name === 'string' ? decode(product.name) : ''
      return { title: cleanTitle(name || title), ...offer }
    }
  }

  const price = parsePrice(
    metaOf('product:price:amount', 'og:price:amount', 'price'),
  )
  if (price !== null) {
    return {
      title: cleanTitle(title),
      price,
      currency: currencyCode(
        metaOf('product:price:currency', 'og:price:currency', 'pricecurrency'),
      ),
    }
  }

  for (const tag of ['span', 'div', 'p', 'data', 'ins', 'b', 'strong']) {
    const hit = tags(html, tag).find((t) => t.itemprop === 'price' && t.content)
    const value = parsePrice(hit?.content)
    if (value !== null) {
      return {
        title: cleanTitle(title),
        price: value,
        currency: currencyCode(metaOf('pricecurrency')),
      }
    }
  }
  return { title: cleanTitle(title), price: null, currency: null }
}

function cleanTitle(title: string): string | null {
  const short = title
    .split(/\s+[|–—]\s+/)[0]
    .trim()
    .slice(0, 120)
  return short || null
}

/** a wall put up for robots, as opposed to a page without a price */
export function looksBlocked(status: number, html: string): boolean {
  if ([401, 403, 429, 451, 503].includes(status)) return true
  return (
    html.length < 60_000 &&
    /captcha|cf-chl|challenge-platform|just a moment|access denied|are you a robot|robot olmad/i.test(
      html,
    )
  )
}

/** a price that moved this much is more likely a misread than a sale */
export function isPlausible(price: number, known: number | null): boolean {
  return !known || (price >= known * 0.35 && price <= known * 3)
}

const PRIVATE_V4 =
  /^(0|10|127|169\.254|192\.168|192\.0\.0|198\.1[89]|172\.(1[6-9]|2\d|3[01])|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])|22[4-9]|2[3-5]\d)\./

export function isPrivateAddress(address: string): boolean {
  const ip = address.toLowerCase().replace(/^\[|\]$/g, '')
  if (ip.includes(':')) {
    const mapped = ip.match(/::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return PRIVATE_V4.test(mapped[1])
    return /^(::|f[cd]|fe[89ab]|ff|64:ff9b|2002:)/.test(ip)
  }
  return PRIVATE_V4.test(ip)
}

/**
 * The address comes from a person and is fetched by a server, so it may only
 * point at the public web: named hosts, standard ports, no credentials.
 */
export function publicUrl(value: unknown): URL | null {
  if (typeof value !== 'string' || value.length > 2000) return null
  let url: URL
  try {
    url = new URL(value.trim())
  } catch {
    return null
  }
  const host = url.hostname.toLowerCase().replace(/\.$/, '')
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  if (url.port || url.username || url.password) return null
  // any bare address, v4 or v6: shops have names
  if (/^[\d.]+$/.test(host) || host.startsWith('[')) return null
  if (!host.includes('.')) return null
  if (/\.(local|localhost|internal|lan|home|arpa|test|invalid)$/.test(host)) {
    return null
  }
  return url
}
