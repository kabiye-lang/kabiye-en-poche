import type { AuthProvider } from 'react-admin'

import { supabaseAuthProvider } from 'ra-supabase'

import { NO_ACCESS } from '@/hooks/use-require-admin'
import { isSessionEnded, setSessionEnded } from '@/hooks/use-session-ended'
import { hasUnsavedWork } from '@/hooks/use-unsaved-work'
import { PlainError } from '@/lib/error-message'
import { requireSession } from '@/lib/session'

import { supabase } from './supabase'

/**
 * Auth provider using Supabase Auth.
 *
 * For admin access, set app_metadata.user_role = 'ADMIN' on the user in Supabase Auth
 * (Dashboard → Authentication → Users → select user → Edit user → Raw user meta → add user_role).
 */
const baseAuthProvider = supabaseAuthProvider(supabase, {
  getIdentity: async (user) => {
    return {
      id: user.id,
      fullName: user.email ?? 'Admin',
    }
  },
  getPermissions: async (user) => {
    if (!user) {
      throw new Error()
    }
    return user.app_metadata
  },
})

/** The page stays while it holds text that is not saved. The `SessionEnded` message then does the sign-out. */
const keepsPage = () => hasUnsavedWork() || isSessionEnded()

export const authProvider: AuthProvider = {
  ...baseAuthProvider,
  login: async (params) => {
    await baseAuthProvider.login(params)
    const { user } = await requireSession()
    if (user.app_metadata.user_role !== 'ADMIN') {
      // Only this browser: the account can be in use in the app.
      await supabase.auth.signOut({ scope: 'local' })
      throw new PlainError(NO_ACCESS)
    }
    setSessionEnded(false)
  },
  logout: async (params) => {
    const redirectTo = await baseAuthProvider.logout(params)
    setSessionEnded(false)
    return redirectTo
  },
  checkError: async (error) => {
    // Not allowed is not signed out.
    if (error?.status === 403) return
    try {
      await baseAuthProvider.checkError(error)
    } catch (err) {
      if (!keepsPage()) throw err
      setSessionEnded(true)
    }
  },
  checkAuth: async (params) => {
    try {
      await baseAuthProvider.checkAuth(params)
    } catch (err) {
      if (!keepsPage()) throw err
      // Not when the session could only not be renewed, for example offline.
      await requireSession().catch((reason) => reason.status === 401 && setSessionEnded(true))
    }
  },
}
