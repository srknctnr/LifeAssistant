import {
  addDays,
  fromGoogle,
  googleId,
  toGoogle,
  type GoogleItem,
  type PlanEvent,
} from '../_shared/google-events.ts'
import { admin, callerId, json, serve, UserError } from '../_shared/http.ts'

const API = 'https://www.googleapis.com/calendar/v3/calendars/primary/events'
const TOKEN = 'https://oauth2.googleapis.com/token'
const DATE = /^\d{4}-\d{2}-\d{2}$/
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const MAX_PUSH = 200

const LOST = 'Google bağlantısı düşmüş. Hesabın sayfasından yeniden bağla.'

function client() {
  const id = Deno.env.get('GOOGLE_CLIENT_ID')
  const secret = Deno.env.get('GOOGLE_CLIENT_SECRET')
  if (!id || !secret) {
    throw new UserError('Google bağlantısı sunucuda kurulmamış.', 503)
  }
  return { client_id: id, client_secret: secret }
}

async function tokenRequest(params: Record<string, string>) {
  const response = await fetch(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({ ...client(), ...params }),
  })
  const body = await response.json().catch(() => ({}))
  return { ok: response.ok, body }
}

serve(async (req) => {
  const db = admin()
  const userId = await callerId(req, db)
  const input = await req.json().catch(() => ({}))

  const account = async () => {
    const { data, error } = await db
      .from('google_accounts')
      .select('refresh_token')
      .eq('user_id', userId)
      .maybeSingle()
    if (error) throw error
    return data as { refresh_token: string } | null
  }
  const forget = async () => {
    const { error } = await db
      .from('google_accounts')
      .delete()
      .eq('user_id', userId)
    if (error) throw error
  }
  const accessToken = async () => {
    const row = await account()
    if (!row) throw new UserError('Google Takvim bağlı değil.', 409)
    const { ok, body } = await tokenRequest({
      grant_type: 'refresh_token',
      refresh_token: row.refresh_token,
    })
    if (ok) return body.access_token as string
    // only this answer means the key is dead; an outage must not cost the
    // user their connection
    if (body.error === 'invalid_grant') {
      await forget()
      throw new UserError(LOST, 409)
    }
    throw new UserError('Google şu an yanıt vermiyor. Biraz sonra dene.', 502)
  }
  const google = (token: string, url: string, init: RequestInit = {}) =>
    fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
    })

  switch (input.action) {
    case 'status':
      return json({ connected: (await account()) !== null })

    case 'connect': {
      if (typeof input.code !== 'string') throw new UserError('Kod eksik.')
      const { ok, body } = await tokenRequest({
        grant_type: 'authorization_code',
        code: input.code,
        // what the popup flow of Google Identity Services uses
        redirect_uri: 'postmessage',
      })
      if (!ok) {
        console.error('google connect', body.error)
        throw new UserError('Google bağlantıyı kabul etmedi. Tekrar dene.', 502)
      }
      if (!String(body.scope ?? '').includes('calendar.events')) {
        throw new UserError(
          'Takvim izni işaretlenmemiş. Tekrar bağlanıp takvim kutusunu işaretle.',
        )
      }
      if (!body.refresh_token) {
        // Google hands the lasting key out once per consent
        throw new UserError(
          'Google kalıcı izin vermedi. myaccount.google.com/permissions adresinden bu uygulamayı kaldırıp yeniden bağla.',
        )
      }
      const { error } = await db
        .from('google_accounts')
        .upsert({ user_id: userId, refresh_token: body.refresh_token })
      if (error) throw error
      return json({ connected: true })
    }

    case 'disconnect': {
      const row = await account()
      await forget()
      if (row) {
        await fetch('https://oauth2.googleapis.com/revoke', {
          method: 'POST',
          body: new URLSearchParams({ token: row.refresh_token }),
        }).catch(() => {})
      }
      return json({ connected: false })
    }

    case 'list': {
      if (!DATE.test(input.from) || !DATE.test(input.to)) {
        throw new UserError('Tarih aralığı hatalı.')
      }
      const token = await accessToken()
      const items: GoogleItem[] = []
      let page: string | undefined
      do {
        // A day wider on each side: the bounds are instants in UTC and the
        // days are the user's. fromGoogle trims to the exact range.
        const query = new URLSearchParams({
          timeMin: `${addDays(input.from, -1)}T00:00:00Z`,
          timeMax: `${addDays(input.to, 2)}T00:00:00Z`,
          timeZone: String(input.timeZone || 'Europe/Istanbul'),
          singleEvents: 'true',
          orderBy: 'startTime',
          maxResults: '250',
          ...(page && { pageToken: page }),
        })
        const response = await google(token, `${API}?${query}`)
        if (!response.ok) {
          console.error('google list', response.status)
          throw new UserError('Google Takvim okunamadı.', 502)
        }
        const body = await response.json()
        items.push(...(body.items ?? []))
        page = body.nextPageToken
      } while (page && items.length < 1000)
      return json({ events: fromGoogle(items, input.from, input.to) })
    }

    case 'push': {
      const events: PlanEvent[] = Array.isArray(input.events)
        ? input.events.slice(0, MAX_PUSH)
        : []
      if (events.some((e) => !UUID.test(e.id) || !DATE.test(e.starts_on))) {
        throw new UserError('Plan bilgisi hatalı.')
      }
      const token = await accessToken()
      const zone = String(input.timeZone || 'Europe/Istanbul')
      let pushed = 0
      for (const event of events) {
        const body = JSON.stringify(toGoogle(event, zone))
        // Update first: it also brings back a copy deleted on Google's side,
        // whose id can never be inserted again.
        let response = await google(token, `${API}/${googleId(event.id)}`, {
          method: 'PUT',
          body,
        })
        if (response.status === 404) {
          response = await google(token, API, { method: 'POST', body })
        }
        if (!response.ok) {
          console.error('google push', response.status)
          throw new UserError('Plan Google Takvim’e yazılamadı.', 502)
        }
        pushed += 1
      }
      return json({ pushed })
    }

    case 'remove': {
      if (!UUID.test(String(input.id))) throw new UserError('Plan hatalı.')
      const response = await google(
        await accessToken(),
        `${API}/${googleId(input.id)}`,
        { method: 'DELETE' },
      )
      // already gone is what was asked for
      if (!response.ok && response.status !== 404 && response.status !== 410) {
        throw new UserError('Plan Google Takvim’den silinemedi.', 502)
      }
      return json({ removed: true })
    }

    default:
      throw new UserError('Bilinmeyen işlem.')
  }
})
