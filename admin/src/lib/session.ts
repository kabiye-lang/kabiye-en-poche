import { HttpError } from 'ra-core'

import { supabase } from '@/supabase'

/**
 * The session, or a 401 when there is none. Without one, the client sends its requests as a
 * visitor, and the database then answers as if the row did not exist.
 */
export async function requireSession() {
  const { data, error } = await supabase.auth.getSession()
  // The session is still there, but it could not be renewed now.
  if (error?.name === 'AuthRetryableFetchError') throw error
  if (!data.session?.access_token) throw new HttpError('Not authenticated', 401)
  return data.session
}
