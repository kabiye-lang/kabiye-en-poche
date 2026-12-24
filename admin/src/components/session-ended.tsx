import { useEffect } from 'react'
import { useLogout } from 'react-admin'
import { useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useSessionEnded } from '@/hooks/use-session-ended'
import { confirmLeave, hasUnsavedWork } from '@/hooks/use-unsaved-work'

/** Shown when the session ended while the editor had unsaved work. The page stays until they leave it. */
export function SessionEnded() {
  const ended = useSessionEnded()
  const { pathname } = useLocation()
  const logout = useLogout()

  // The editor left the page, so there is no text to keep any more.
  useEffect(() => {
    if (ended && !hasUnsavedWork()) void logout()
  }, [ended, pathname, logout])

  if (!ended) return null
  return (
    <div
      role="alert"
      className="sticky top-16 z-40 mt-2 flex flex-wrap items-center gap-4 rounded-md border border-red-700 bg-white p-4 text-sm"
    >
      <p>Your session has ended and your changes are not saved. Copy your text before you sign in again.</p>
      <Button type="button" variant="outline" size="sm" onClick={() => confirmLeave() && void logout()}>
        Sign in again
      </Button>
    </div>
  )
}
