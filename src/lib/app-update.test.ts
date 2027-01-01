import { beforeEach, describe, expect, it } from 'vitest'

import { isSafeToReload } from '@/lib/app-update'

describe('isSafeToReload', () => {
  beforeEach(() => {
    document.body.innerHTML = '<input placeholder="Ne lazım?" />'
  })

  it('reloads a page that is only being read', () => {
    expect(isSafeToReload(document, '/LifeAssistant/')).toBe(true)
  })

  it('never throws away something half-written', () => {
    document.querySelector('input')!.value = 'süt'
    expect(isSafeToReload(document, '/lists')).toBe(false)
  })

  it('leaves an open form and an unsaved week alone', () => {
    expect(isSafeToReload(document, '/LifeAssistant/week/plan')).toBe(false)
    expect(isSafeToReload(document, '/say')).toBe(false)
    document.body.innerHTML = '<div role="dialog"></div>'
    expect(isSafeToReload(document, '/')).toBe(false)
  })
})
