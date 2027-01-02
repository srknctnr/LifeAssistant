import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { askDelete, confirmStore } from './confirm'
import { ConfirmHost } from './ConfirmHost'
import { Sheet } from './Sheet'

afterEach(() => act(() => confirmStore.get()?.settle(false)))

function ask(run: () => Promise<unknown>) {
  let answer!: Promise<boolean>
  act(() => {
    answer = askDelete({ title: 'Ece gruptan çıkarılsın mı?', run })
  })
  return answer
}

describe('askDelete', () => {
  it('deletes nothing until the answer is yes', async () => {
    const run = vi.fn(() => Promise.resolve())
    render(<ConfirmHost />)
    const answer = ask(run)

    expect(screen.getByRole('alertdialog')).toHaveAccessibleName(
      'Ece gruptan çıkarılsın mı?',
    )
    // Enter on an unread question must not be the delete
    expect(screen.getByRole('button', { name: 'Vazgeç' })).toHaveFocus()
    expect(run).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Vazgeç' }))
    expect(await answer).toBe(false)
    expect(run).not.toHaveBeenCalled()
  })

  it('runs the delete once, however fast it is tapped', async () => {
    const run = vi.fn(() => Promise.resolve())
    render(<ConfirmHost />)
    const answer = ask(run)
    const button = screen.getByRole('button', { name: 'Sil' })
    fireEvent.click(button)
    fireEvent.click(button)
    expect(await answer).toBe(true)
    expect(run).toHaveBeenCalledTimes(1)
  })

  it('stays open and says why when the delete fails', async () => {
    render(<ConfirmHost />)
    void ask(() => Promise.reject(new Error('yetkin yok')))
    fireEvent.click(screen.getByRole('button', { name: 'Sil' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('yetkin yok')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Sil' })).toBeEnabled(),
    )
  })

  it('closes on Escape without closing the sheet under it', async () => {
    const closeSheet = vi.fn()
    render(
      <>
        <Sheet open onClose={closeSheet} title="Düzenle">
          <p>form</p>
        </Sheet>
        <ConfirmHost />
      </>,
    )
    const answer = ask(() => Promise.resolve())
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' })
    expect(await answer).toBe(false)
    expect(closeSheet).not.toHaveBeenCalled()
  })
})
