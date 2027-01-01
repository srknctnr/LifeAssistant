import { describe, expect, it } from 'vitest'

import {
  buildTimeline,
  pickSuggestion,
  todayHeadline,
  type TimelineEntry,
} from '@/features/today/brief'

const entry = (
  title: string,
  time: string | null,
  kind: TimelineEntry['kind'] = 'event',
): TimelineEntry => ({
  key: title,
  id: title,
  title,
  time,
  kind,
  tone: 'plain',
})

describe('today', () => {
  const dinner = entry('Menemen', null, 'meal')
  const base = { missing: 0, weekEmpty: false, isWeekend: false }

  it('puts dinner in the evening and all-day things first', () => {
    const order = buildTimeline([
      entry('Sinema', '21:00'),
      dinner,
      entry('Doktor', '09:00'),
      entry('Roma', null, 'trip'),
    ]).map((e) => e.title)
    expect(order).toEqual(['Roma', 'Doktor', 'Menemen', 'Sinema'])
  })

  it('says the next thing, not the one that passed', () => {
    const timeline = buildTimeline([entry('Doktor', '09:00'), dinner])
    expect(todayHeadline({ ...base, timeline, now: '08:00' })).toContain(
      'Doktor',
    )
    expect(todayHeadline({ ...base, timeline, now: '10:00', missing: 2 })).toBe(
      'Akşama menemen var, 2 malzeme eksik.',
    )
  })

  it('offers one thing, and not one already waved away', () => {
    const input = {
      drops: [{ id: 'p', name: 'Süpürge', from: 100, to: 80, currency: 'TRY' }],
      behind: [{ id: 'g', name: 'Kulaklık', monthly: 1, months: 2 }],
      trip: null,
      hobby: null,
      watched: null,
    }
    const first = pickSuggestion({ ...input, dismissed: [] })
    expect(first?.to).toBe('/lists/urun/p')
    expect(pickSuggestion({ ...input, dismissed: [first!.key] })?.to).toBe(
      '/lists/urun/g',
    )
  })
})
