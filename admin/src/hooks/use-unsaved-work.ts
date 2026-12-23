import { useCallback, useEffect, useState } from 'react'

/** One key for each form or recording that is not saved. */
const pending = new Set<object>()

export const hasUnsavedWork = () => pending.size > 0
export const discardUnsavedWork = () => pending.clear()

/** True when nothing would be lost, or when the editor agrees to lose it. */
export function confirmLeave(): boolean {
  if (!hasUnsavedWork()) return true
  if (!window.confirm('You have changes that are not saved. Leave this page and lose them?')) return false
  discardUnsavedWork()
  return true
}

/**
 * Registers unsaved work while `active` is true. The returned function takes it off the
 * list after a save, at once: call it before the redirect. The key then stays off until
 * `active` has been false again, because the effect runs only when `active` changes.
 */
export function useUnsavedWork(active: boolean): () => void {
  const [key] = useState(() => ({}))
  const release = useCallback(() => {
    pending.delete(key)
  }, [key])

  useEffect(() => {
    if (!active) return
    pending.add(key)
    return release
  }, [active, key, release])

  return release
}

/**
 * `mutationOptions` for the delete button of an edit page: with the row gone, its changes are
 * moot. React-admin resets the form after a delete, but react-hook-form 7.91 leaves it dirty.
 * onSettled runs before the redirect, and it keeps React-admin's own notification and redirect.
 */
export const discardAfterDelete = {
  onSettled: (_data: unknown, error: unknown) => {
    if (!error) discardUnsavedWork()
  },
}
