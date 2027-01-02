import { useState } from 'react'

import { Button } from '@/components/Button'
import { TextField } from '@/components/TextField'
import { priceFailureText, type ProductPreview } from '@/features/purchases/api'
import { useAddPrice, usePreviewProduct } from '@/features/purchases/hooks'
import type { WishlistItem } from '@/features/wishlist/api'
import { WishForm } from '@/features/wishlist/WishForm'

/**
 * Link first, because that is what someone holding a product page has. The
 * page is read once to fill the form; whatever could not be read is simply
 * left for the user to type, and the product can be added with no link at all.
 */
export function AddByLink({
  onDone,
}: {
  onDone: (added?: WishlistItem) => void
}) {
  const preview = usePreviewProduct()
  const addPrice = useAddPrice()
  const [url, setUrl] = useState('')
  const [found, setFound] = useState<ProductPreview | null>(null)
  const [manual, setManual] = useState(false)

  if (found || manual) {
    const foreign = found?.currency && found.currency !== 'TRY'
    return (
      <>
        {found?.reason && (
          <p className="mb-4 rounded-2xl bg-amber-100 p-3.5 text-sm text-amber-900 dark:bg-amber-500/15 dark:text-amber-200">
            {priceFailureText(found.reason)}
          </p>
        )}
        {foreign && found.price && (
          <p className="mb-4 text-sm text-ink-500">
            Sayfadaki fiyat {found.price} {found.currency}. Türk lirası
            karşılığını sen yaz.
          </p>
        )}
        <WishForm
          defaults={{
            name: found?.title ?? undefined,
            amount: foreign ? null : found?.price,
            url: found ? url.trim() : undefined,
          }}
          onDone={(saved) => {
            // the first price on record; without it the first change would
            // have nothing to be compared with
            if (saved) {
              addPrice.mutate({
                itemId: saved.id,
                price: saved.estimated_amount,
                currency: saved.currency,
              })
            }
            onDone(saved)
          }}
        />
      </>
    )
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        preview.mutate(url.trim(), { onSuccess: setFound })
      }}
    >
      <TextField
        label="Ürün linki"
        type="url"
        inputMode="url"
        placeholder="https://…"
        required
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      {preview.isError && (
        <p role="alert" className="text-sm text-red-600 dark:text-red-400">
          {preview.error.message}
        </p>
      )}
      <Button type="submit" className="w-full" isLoading={preview.isPending}>
        Fiyatına bak
      </Button>
      <button
        type="button"
        onClick={() => {
          if (url.trim()) {
            setFound({ title: null, price: null, currency: null, reason: null })
          } else setManual(true)
        }}
        className="min-h-11 w-full text-sm font-semibold text-brand-700 dark:text-brand-300"
      >
        Fiyatı kendim yazacağım
      </button>
    </form>
  )
}
