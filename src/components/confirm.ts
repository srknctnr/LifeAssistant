/** What is about to be deleted, and the work that deletes it. */
export interface DeleteRequest {
  /** the question's subject: "Kira silinsin mi?" */
  title: string
  /** what goes with it, or how to get it back */
  detail?: string
  /** the button that does it */
  action?: string
  run: () => Promise<unknown>
}

interface Pending extends DeleteRequest {
  settle: (done: boolean) => void
}

let pending: Pending | null = null
const listeners = new Set<() => void>()

function set(next: Pending | null) {
  pending = next
  listeners.forEach((l) => l())
}

export const confirmStore = {
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => listeners.delete(listener)
  },
  get: () => pending,
}

/**
 * The one way anything is deleted here. True once it is gone, false when the
 * user thought better of it.
 *
 * Every delete used to decide for itself: some asked for a second tap on the
 * same spot, which a double tap answers by accident, and the small bins asked
 * nothing at all. A family member was removed that way. The dialog runs the
 * work itself, so a delete that fails says so instead of closing.
 */
export function askDelete(request: DeleteRequest): Promise<boolean> {
  pending?.settle(false)
  return new Promise((resolve) => {
    set({
      ...request,
      settle(done) {
        set(null)
        resolve(done)
      },
    })
  })
}
