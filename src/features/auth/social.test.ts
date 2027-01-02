import { afterEach, describe, expect, it, vi } from 'vitest'

import { enabledProviders, returnedProblem } from '@/features/auth/social'

vi.mock('@/lib/supabase', () => ({ supabase: { auth: {} } }))
afterEach(() => vi.unstubAllGlobals())

const answer = (body: unknown, ok = true) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(() => Promise.resolve({ ok, json: () => Promise.resolve(body) })),
  )

describe('enabledProviders', () => {
  it('offers only what is switched on, and only what we know', async () => {
    answer({ external: { email: true, google: true, apple: false, x: true } })
    expect(await enabledProviders()).toEqual(['google'])
  })
  it('does not take an error for an answer', async () => {
    answer({}, false)
    await expect(enabledProviders()).rejects.toThrow()
  })
})

describe('returnedProblem', () => {
  it('reads the error from either part of the address', () => {
    expect(returnedProblem('', '#error=access_denied')).toMatch(/yarıda/)
    expect(returnedProblem('?error=server_error', '')).toMatch(/tamamlanamadı/)
    expect(
      returnedProblem('', '#error=access_denied&error_code=otp_expired'),
    ).toMatch(/süresi/)
  })
  it('says nothing on an ordinary visit', () => {
    expect(returnedProblem('', '')).toBeNull()
    expect(returnedProblem('?code=abc', '#access_token=x')).toBeNull()
  })
})
