import { Check, Mic, Square } from 'lucide-react'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { Button } from '@/components/Button'
import { PageTransition } from '@/components/PageTransition'
import { Segmented } from '@/components/Segmented'
import { cardClass, pillAccent } from '@/components/styles'
import { TextField } from '@/components/TextField'
import { PageTitle } from '@/components/ui'
import {
  EXAMPLE_SENTENCE,
  parseSentence,
  type DraftKind,
} from '@/features/assistant/parse-sentence'
import {
  addLabel,
  isSpread,
  missingIn,
  toCards,
  type SayCard,
} from '@/features/assistant/say-cards'
import { useSpeech } from '@/features/assistant/useSpeech'
import { useAuth } from '@/features/auth/useAuth'
import { CategoryPicker } from '@/features/budget/CategoryPicker'
import {
  useCreateExpenseItem,
  useCreateTransaction,
} from '@/features/budget/hooks'
import { fillPlan } from '@/features/budget/installments'
import { useCreateEvent } from '@/features/calendar/hooks'
import { useHousehold } from '@/features/family/household'
import { useMyShareMode } from '@/features/family/hooks'
import { resolveFamilyVisibility } from '@/features/family/share-utils'
import { useAddShopping } from '@/features/market/hooks'
import { formatDate, todayISO } from '@/lib/dates'
import { saveErrorMessage } from '@/lib/errors'
import { formatMoney, parseAmountInput } from '@/lib/money'

const KIND_LABEL: Record<DraftKind, string> = {
  event: 'Takvime',
  'movie-night': 'Film gecesi',
  spend: 'Harcama',
  'plan-expense': 'Planlı gider',
  shop: 'Market',
}
const SEEN_AT: Record<DraftKind, string> = {
  event: '/week',
  'movie-night': '/week',
  spend: '/money',
  'plan-expense': '/money',
  shop: '/lists',
}
const TIMES = ['19:00', '20:00', '21:00']

/**
 * Say it once, file it in several places. Nothing is written until the
 * button, every card can be corrected or left out, and a card that has been
 * saved cannot be saved again, whatever happens to the ones after it.
 */
export function SayPage() {
  const { session } = useAuth()
  const [params] = useSearchParams()
  const createEvent = useCreateEvent()
  const createTransaction = useCreateTransaction()
  const createExpense = useCreateExpenseItem()
  const addShopping = useAddShopping()
  const calendarShare = useMyShareMode('calendar')
  const budgetShare = useMyShareMode('budget')
  const inFamily = useHousehold().familyId !== null

  const [text, setText] = useState(params.get('text') ?? '')
  const [cards, setCards] = useState<SayCard[]>(() =>
    toCards(parseSentence(params.get('text') ?? '')),
  )
  const [off, setOff] = useState<string[]>([])
  const [saved, setSaved] = useState<string[]>([])
  const [editing, setEditing] = useState<string | null>(null)
  const [settled, setSettled] = useState<string[]>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Once something is saved the sentence is closed: re-reading it would bring
  // the saved card back as if it were new.
  const locked = saved.length > 0 || saving

  function read(next: string) {
    if (locked) return
    setText(next)
    setCards(toCards(parseSentence(next)))
    setOff([])
    setEditing(null)
    setSettled([])
    setError(null)
  }
  const speech = useSpeech(read)

  function startOver() {
    setText('')
    setCards([])
    setOff([])
    setSaved([])
    setSettled([])
    setEditing(null)
    setError(null)
  }

  const patch = (key: string, change: Partial<SayCard>) =>
    setCards((all) => all.map((c) => (c.key === key ? { ...c, ...change } : c)))
  const waiting = cards.filter(
    (c) => !off.includes(c.key) && !saved.includes(c.key),
  )
  const finished = saved.length > 0 && waiting.length === 0

  /** nothing was recognised: let the person say where it goes */
  function fileAs(kind: 'event' | 'shop') {
    const title = text.trim()
    setCards([
      {
        key: kind,
        kind,
        title,
        date: kind === 'event' ? todayISO() : null,
        time: null,
        amount: null,
        category: null,
        installments: null,
        timeKind: null,
        products: kind === 'shop' ? [title] : [],
      },
    ])
  }

  async function write(card: SayCard) {
    const user_id = session!.user.id
    const date = card.date ?? todayISO()
    const title = card.title.trim()
    if (isSpread(card)) {
      return createExpense.mutateAsync({
        user_id,
        name: title,
        amount: card.amount!,
        period: 'once',
        expense_date: date,
        installments: fillPlan(card.amount!, card.installments!, []).amounts,
        category: card.category,
        is_family_visible: resolveFamilyVisibility(budgetShare, inFamily),
      })
    }
    switch (card.kind) {
      case 'event':
      case 'movie-night':
        return createEvent.mutateAsync({
          user_id,
          kind: card.kind === 'movie-night' ? 'movie' : 'general',
          time_kind: card.timeKind,
          title,
          starts_on: date,
          starts_at: card.time,
          is_family_visible: resolveFamilyVisibility(
            calendarShare,
            card.timeKind === 'family' || (inFamily && card.timeKind !== 'me'),
          ),
        })
      case 'spend':
        return createTransaction.mutateAsync({
          user_id,
          amount: card.amount!,
          category: card.category,
          note: title || null,
          spent_on: date,
          is_family_visible: resolveFamilyVisibility(budgetShare, inFamily),
        })
      case 'plan-expense':
        return createExpense.mutateAsync({
          user_id,
          name: title,
          amount: card.amount!,
          period: 'once',
          expense_date: date,
          category: card.category,
          is_family_visible: resolveFamilyVisibility(budgetShare, inFamily),
        })
      case 'shop':
        return addShopping.mutateAsync(
          title
            .split(',')
            .map((p) => p.trim())
            .filter(Boolean),
        )
    }
  }

  async function save() {
    if (!session) return
    const blocked = waiting.find((c) => missingIn(c))
    if (blocked) {
      setEditing(blocked.key)
      setError(missingIn(blocked))
      return
    }
    setSaving(true)
    setError(null)
    setEditing(null)
    let done = 0
    try {
      for (const card of waiting) {
        await write(card)
        done += 1
        setSaved((keys) => [...keys, card.key])
      }
    } catch (failure) {
      setError(
        `${done ? 'Bir kısmı eklendi, kalanı olmadı. ' : ''}${saveErrorMessage(failure)}`,
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <PageTransition>
      <PageTitle sub="Tek cümlede birkaç iş olabilir. Ben ayırırım, sen onaylarsın.">
        Söyle
      </PageTitle>

      <div className="mt-5 rounded-[1.75rem] bg-ink-900 p-5 text-white dark:bg-ink-800">
        <textarea
          aria-label="Cümlen"
          rows={4}
          value={text}
          readOnly={locked}
          onChange={(e) => read(e.target.value)}
          placeholder={EXAMPLE_SENTENCE}
          className="w-full resize-none bg-transparent font-display text-2xl leading-snug font-semibold text-balance placeholder:text-ink-300 focus:outline-none"
        />
        <div className="mt-2 flex items-center justify-between gap-3">
          {locked || text ? (
            <button
              onClick={startOver}
              disabled={saving}
              className="min-h-11 rounded-full bg-white/15 px-4 text-sm font-semibold"
            >
              {saved.length ? 'Yeni cümle' : 'Temizle'}
            </button>
          ) : (
            <button
              onClick={() => read(EXAMPLE_SENTENCE)}
              className="min-h-11 rounded-full bg-white/15 px-4 text-sm font-semibold"
            >
              Örneği dene
            </button>
          )}
          {speech.supported && !locked && (
            <button
              onClick={speech.toggle}
              aria-label={speech.listening ? 'Dinlemeyi bitir' : 'Konuş'}
              aria-pressed={speech.listening}
              className={`flex h-14 w-14 items-center justify-center rounded-full ${speech.listening ? 'animate-pulse bg-amber-400 text-ink-900' : 'bg-brand-500 text-white'}`}
            >
              {speech.listening ? <Square size={20} /> : <Mic size={24} />}
            </button>
          )}
        </div>
        {speech.error && (
          <p role="alert" className="mt-3 text-sm text-amber-300">
            {speech.error}
          </p>
        )}
      </div>

      {text.trim() && cards.length === 0 && !speech.listening && (
        <div className={`${cardClass} mt-4`}>
          <p className="font-medium">Bunu nereye koyacağımı anlayamadım.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={() => fileAs('event')} className={pillAccent}>
              Takvime koy
            </button>
            <button onClick={() => fileAs('shop')} className={pillAccent}>
              Markete ekle
            </button>
          </div>
        </div>
      )}

      <ul className="mt-4 space-y-2.5">
        {cards.map((card) => {
          const isSaved = saved.includes(card.key)
          const isOff = off.includes(card.key)
          const asksTime =
            (card.kind === 'event' || card.kind === 'movie-night') &&
            !card.time &&
            !settled.includes(card.key) &&
            !isSaved &&
            !isOff
          return (
            <motion.li
              layout="position"
              key={card.key}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: isOff ? 0.5 : 1, y: 0 }}
              className={cardClass}
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-medium text-ink-500">
                    {isSpread(card) ? 'Taksitli ödeme' : KIND_LABEL[card.kind]}
                  </p>
                  <p className="font-semibold text-pretty">
                    {card.title || 'Adsız'}
                  </p>
                  <p className="text-sm text-ink-500 tabular-nums">
                    {describe(card)}
                  </p>
                </div>
                {isSaved ? (
                  <Link
                    to={SEEN_AT[card.kind]}
                    className="flex min-h-11 items-center gap-1 text-sm font-semibold text-brand-700 dark:text-brand-300"
                  >
                    <Check size={16} /> Eklendi
                  </Link>
                ) : (
                  <button
                    role="checkbox"
                    aria-checked={!isOff}
                    aria-label={`${card.title || KIND_LABEL[card.kind]} eklensin`}
                    onClick={() =>
                      setOff((keys) =>
                        isOff
                          ? keys.filter((k) => k !== card.key)
                          : [...keys, card.key],
                      )
                    }
                    className="-m-2 flex h-11 w-11 items-center justify-center"
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${isOff ? 'border-ink-300 dark:border-ink-600' : 'border-brand-600 bg-brand-600 text-white'}`}
                    >
                      {!isOff && <Check size={16} strokeWidth={3} />}
                    </span>
                  </button>
                )}
              </div>

              {asksTime && (
                <div className="mt-3">
                  <p className="text-sm font-medium">Saat kaçta?</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {TIMES.map((time) => (
                      <button
                        key={time}
                        onClick={() => patch(card.key, { time })}
                        className={`${pillAccent} tabular-nums`}
                      >
                        {time}
                      </button>
                    ))}
                    <button
                      onClick={() => setSettled((k) => [...k, card.key])}
                      className={pillAccent}
                    >
                      Gün boyu
                    </button>
                  </div>
                </div>
              )}

              {!isSaved && !isOff && (
                <button
                  onClick={() =>
                    setEditing(editing === card.key ? null : card.key)
                  }
                  aria-expanded={editing === card.key}
                  className="mt-1 min-h-11 text-sm font-semibold text-ink-500"
                >
                  {editing === card.key ? 'Kapat' : 'Düzelt'}
                </button>
              )}
              {editing === card.key && !isSaved && (
                <CardFields
                  card={card}
                  onChange={(change) => patch(card.key, change)}
                />
              )}
            </motion.li>
          )
        })}
      </ul>

      {error && (
        <p
          role="alert"
          className="mt-4 text-sm font-medium text-red-600 dark:text-red-400"
        >
          {error}
        </p>
      )}
      {waiting.length > 0 && (
        <Button
          onClick={() => void save()}
          isLoading={saving}
          className="mt-4 min-h-14 w-full rounded-full text-base"
        >
          {addLabel(waiting.length)}
        </Button>
      )}
      {finished && (
        <p role="status" className="mt-4 text-center text-sm text-ink-500">
          Hepsi yerinde.
        </p>
      )}
    </PageTransition>
  )
}

function describe(card: SayCard): string {
  if (card.kind === 'shop') {
    return card.products.length > 1
      ? `${card.products.length} ürün listeye`
      : 'Listeye'
  }
  const date = formatDate(card.date ?? todayISO())
  if (card.kind === 'event' || card.kind === 'movie-night') {
    return `${date}, ${card.time ?? 'gün boyu'}`
  }
  if (isSpread(card) && card.amount && card.installments! >= 2) {
    const { amounts } = fillPlan(card.amount, card.installments!, [])
    return `${formatMoney(card.amount)}, ${amounts.length} ay, ayda ${formatMoney(amounts[amounts.length - 1])}. İlk ödeme ${date}`
  }
  return `${card.amount ? formatMoney(card.amount) : 'Tutar yok'}, ${date}`
}

function CardFields({
  card,
  onChange,
}: {
  card: SayCard
  onChange: (change: Partial<SayCard>) => void
}) {
  const [amount, setAmount] = useState(
    card.amount ? String(card.amount).replace('.', ',') : '',
  )
  const isPlan = card.kind === 'event' || card.kind === 'movie-night'
  const isMoney = card.kind === 'spend' || card.kind === 'plan-expense'
  return (
    <div className="mt-2 space-y-3">
      <TextField
        label={card.kind === 'shop' ? 'Ürünler (virgülle ayır)' : 'Ad'}
        value={card.title}
        onChange={(e) =>
          onChange({
            title: e.target.value,
            ...(card.kind === 'shop' && {
              products: e.target.value
                .split(',')
                .map((p) => p.trim())
                .filter(Boolean),
            }),
          })
        }
      />
      {isMoney && (
        <>
          <TextField
            label="Tutar (₺)"
            inputMode="decimal"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              onChange({ amount: parseAmountInput(e.target.value) })
            }}
          />
          <TextField
            label="Kaç taksit? (tek seferse boş bırak)"
            inputMode="numeric"
            value={card.installments ? String(card.installments) : ''}
            onChange={(e) =>
              onChange({
                installments:
                  Number(e.target.value.replace(/\D/g, '').slice(0, 3)) || null,
              })
            }
          />
          <CategoryPicker
            value={card.category ?? ''}
            onChange={(category) => onChange({ category: category || null })}
          />
        </>
      )}
      {card.kind !== 'shop' && (
        <div className={isPlan ? 'grid grid-cols-2 gap-3' : ''}>
          <TextField
            label="Tarih"
            type="date"
            value={card.date ?? todayISO()}
            onChange={(e) => onChange({ date: e.target.value || null })}
          />
          {isPlan && (
            <TextField
              label="Saat"
              type="time"
              value={card.time ?? ''}
              onChange={(e) => onChange({ time: e.target.value || null })}
            />
          )}
        </div>
      )}
      {isPlan && (
        <Segmented<'none' | 'family' | 'me'>
          options={[
            { value: 'none', label: 'Plan' },
            { value: 'family', label: 'Aile' },
            { value: 'me', label: 'Sana ait' },
          ]}
          value={card.timeKind ?? 'none'}
          onChange={(v) => onChange({ timeKind: v === 'none' ? null : v })}
        />
      )}
    </div>
  )
}
