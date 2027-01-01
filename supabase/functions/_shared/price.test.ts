import { describe, expect, it } from 'vitest'

import {
  isPlausible,
  isPrivateAddress,
  looksBlocked,
  parsePrice,
  publicUrl,
  readProduct,
} from './price.ts'

const ld = (data: unknown) =>
  `<html><head><title>Kulaklık | Mağaza</title><script type="application/ld+json">${JSON.stringify(data)}</script></head></html>`

describe('parsePrice', () => {
  it.each([
    ['12.499,00 TL', 12499],
    ['12,499.00', 12499],
    ['12499.0', 12499],
    ['12.499', 12499],
    ['1.249.900', 1249900],
    ['349,9', 349.9],
    [89.5, 89.5],
    ['', null],
    ['0', null],
    [undefined, null],
  ])('%s → %s', (input, expected) => {
    expect(parsePrice(input)).toBe(expected)
  })
})

describe('readProduct', () => {
  it('reads schema.org data, and the page’s product rather than the next one', () => {
    const html = ld({
      '@graph': [
        { '@type': 'BreadcrumbList' },
        {
          '@type': 'Product',
          name: 'Kulaklık &amp; Kılıf',
          offers: {
            '@type': 'Offer',
            price: '11.500,00',
            priceCurrency: 'TRY',
          },
        },
        { '@type': 'Product', name: 'Kablo', offers: { price: '90' } },
      ],
    })
    expect(readProduct(html)).toEqual({
      title: 'Kulaklık & Kılıf',
      price: 11500,
      currency: 'TRY',
    })
  })

  it('takes the lowest of several sellers', () => {
    const html = ld({
      '@type': ['Product'],
      name: 'X',
      offers: [{ price: 120 }, { lowPrice: '99.90', priceCurrency: 'TL' }],
    })
    expect(readProduct(html)).toMatchObject({ price: 99.9, currency: 'TRY' })
  })

  it('falls back to the shop’s meta tags, past a broken script', () => {
    const html = `<script type="application/ld+json">{oops</script>
      <meta content='Süpürge' property="og:title">
      <meta property="product:price:amount" content="8999.00"/>
      <meta property="product:price:currency" content="TRY"/>`
    expect(readProduct(html)).toEqual({
      title: 'Süpürge',
      price: 8999,
      currency: 'TRY',
    })
  })

  it('does not guess from visible text', () => {
    expect(readProduct('<title>A</title><b>12 x 1.200 TL</b>').price).toBeNull()
  })
})

describe('what is refused', () => {
  it('tells a wall from a page without a price', () => {
    expect(looksBlocked(403, '')).toBe(true)
    expect(looksBlocked(200, '<title>Just a moment...</title>')).toBe(true)
    expect(looksBlocked(200, '<h1>Ürün tükendi</h1>')).toBe(false)
  })

  it('does not believe a price that jumped out of range', () => {
    expect(isPlausible(1200, 12000)).toBe(false)
    expect(isPlausible(9000, 12000)).toBe(true)
    expect(isPlausible(5, null)).toBe(true)
  })

  it.each([
    'http://localhost/a',
    'http://127.0.0.1/',
    'http://2130706433/',
    'http://0x7f.1/',
    'http://[::1]/',
    'http://db.internal/',
    'https://shop.com:8443/',
    'https://user:pw@shop.com/',
    'file:///etc/passwd',
    'ftp://shop.com/',
    'kulaklık',
  ])('will not fetch %s', (url) => {
    expect(publicUrl(url)).toBeNull()
  })

  it('fetches an ordinary shop', () => {
    expect(publicUrl(' https://www.example.com/p?id=1 ')?.hostname).toBe(
      'www.example.com',
    )
  })

  it.each([
    '10.0.0.4',
    '172.20.1.1',
    '169.254.169.254',
    '100.100.1.1',
    '::1',
    'fd00::1',
    '::ffff:10.0.0.1',
  ])('%s is private', (ip) => expect(isPrivateAddress(ip)).toBe(true))
  it.each(['8.8.8.8', '172.32.0.1', '100.128.0.1', '2606:4700::1'])(
    '%s is public',
    (ip) => expect(isPrivateAddress(ip)).toBe(false),
  )
})

describe('a hostile page', () => {
  it.each([
    ['<meta '.repeat(400_000)],
    ['<script type=a '.repeat(200_000)],
    ['<script type="application/ld+json">'.repeat(80_000)],
    [`<meta ${'a'.repeat(2_000_000)}>`],
  ])('is read in a moment', (html) => {
    const started = performance.now()
    expect(readProduct(html).price).toBeNull()
    expect(performance.now() - started).toBeLessThan(1500)
  })
})
