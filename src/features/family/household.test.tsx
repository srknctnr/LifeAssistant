import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { setHousehold, useHousehold } from '@/features/family/household'

const state = vi.hoisted(() => ({ rows: [] as unknown[], isSuccess: true }))
vi.mock('@/features/auth/useAuth', () => ({
  useAuth: () => ({ session: { user: { id: 'me' } } }),
}))
vi.mock('@/features/family/hooks', () => ({
  useMemberships: () => ({ data: state.rows, isSuccess: state.isSuccess }),
}))

const row = (family_id: string, user_id: string) => ({
  family_id,
  user_id,
  families: { id: family_id, name: family_id },
})

describe('whose view it is', () => {
  beforeEach(() => {
    localStorage.clear()
    state.isSuccess = true
    state.rows = [row('home', 'me'), row('home', 'you'), row('alone', 'me')]
  })

  it('starts as mine and offers only groups with somebody in them', () => {
    const { result } = renderHook(useHousehold)
    expect(result.current.familyId).toBeNull()
    expect(result.current.groups.map((g) => g.id)).toEqual(['home'])
  })

  it('tells every page at once and outlives the visit', () => {
    const one = renderHook(useHousehold)
    const two = renderHook(useHousehold)
    act(() => setHousehold('home'))
    expect([one.result.current.familyId, two.result.current.familyId]).toEqual([
      'home',
      'home',
    ])
    one.unmount()
    expect(renderHook(useHousehold).result.current.familyId).toBe('home')
  })

  it('takes over an older choice, until "Ben" is chosen', () => {
    localStorage.setItem('la-money-view', 'home')
    const { result } = renderHook(useHousehold)
    expect(result.current.familyId).toBe('home')
    act(() => setHousehold(null))
    expect(result.current.familyId).toBeNull()
  })

  it('goes back to mine when I am no longer in the group', () => {
    setHousehold('left')
    expect(renderHook(useHousehold).result.current.familyId).toBeNull()
    state.isSuccess = false
    expect(renderHook(useHousehold).result.current.familyId).toBe('left')
  })
})
