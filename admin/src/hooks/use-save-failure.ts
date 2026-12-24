import { useCallback } from 'react'
import { useAuthProvider } from 'react-admin'

import { setSessionEnded } from '@/hooks/use-session-ended'
import { errorMessage } from '@/lib/error-message'

/**
 * The sentence for a failure on a page that saves by hand. It also gives the failure to the
 * auth provider, as React-admin does for the data provider, so an ended session is noticed.
 */
export function useSaveFailure() {
  const authProvider = useAuthProvider()
  return useCallback(
    (err: unknown, write = true) => {
      // `checkError` refuses an ended session with no unsaved work. `SessionEnded` then signs out, once,
      // also when the data provider has reported this failure already.
      authProvider?.checkError(err).catch(() => setSessionEnded(true))
      return errorMessage(err, write)
    },
    [authProvider]
  )
}
