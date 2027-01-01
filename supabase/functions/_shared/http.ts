import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'

// The app is a static page on another origin, and the packaged Android app is
// a third one. Nothing here relies on cookies: every call carries the user's
// own token, so an open origin gives a stranger's page nothing.
export const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, 'Content-Type': 'application/json' },
  })
}

/** an error whose text is meant for the person using the app */
export class UserError extends Error {
  status: number
  constructor(message: string, status = 400) {
    super(message)
    this.status = status
  }
}

export function admin(): SupabaseClient {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false } },
  )
}

/** who is calling, according to the auth server and not to the request */
export async function callerId(
  req: Request,
  client: SupabaseClient,
): Promise<string> {
  const token = req.headers.get('Authorization')?.replace(/^Bearer\s+/i, '')
  if (!token) throw new UserError('Oturum bulunamadı.', 401)
  const { data, error } = await client.auth.getUser(token)
  if (error || !data.user) {
    throw new UserError('Oturumun sona ermiş. Yeniden giriş yap.', 401)
  }
  return data.user.id
}

export function serve(handler: (req: Request) => Promise<Response>): void {
  Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
    try {
      return await handler(req)
    } catch (error) {
      if (error instanceof UserError) {
        return json({ error: error.message }, error.status)
      }
      console.error(error)
      return json({ error: 'Beklenmeyen bir sorun oldu.' }, 500)
    }
  })
}
