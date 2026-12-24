import { HttpError } from 'ra-core'

/**
 * A failed Supabase request as an HttpError that keeps the response status, so a 401 still
 * reaches the auth provider.
 */
export function readFailure(error: { message: string }, status: number): HttpError {
  return new HttpError(error.message, status, error)
}
