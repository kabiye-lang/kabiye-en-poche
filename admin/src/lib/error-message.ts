/** An error whose message the admin wrote itself: it reaches the editor unchanged. */
export class PlainError extends Error {
  status?: number
  body?: unknown

  constructor(message: string, status?: number, body?: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

interface ServerError {
  name?: string
  message?: string
  status?: number
  code?: string
  body?: { code?: string }
}

/** The code of a failed request. ra-supabase puts the error in `body`; a Supabase client error carries `code` itself. */
export function errorCode(err: unknown): string | undefined {
  const error = err as ServerError | undefined
  return error?.body?.code ?? error?.code
}

const SENTENCES: Record<string, string> = {
  '42501': 'You are not allowed to do this.',
  PGRST116: 'This entry does not exist any more. Someone may have deleted it.',
  '22003': 'A number is too large or too small.',
  '23505': 'Another entry already has this value.',
  invalid_credentials: 'The email or the password is wrong.',
}

// The browsers' own words for a request without an answer. No code and no status exists for it.
const NO_ANSWER = /failed to fetch|load failed|networkerror/i

/**
 * What the editor reads after a failure. `write` is true when the request could change
 * something: without an answer, nobody knows whether it did.
 */
export function errorMessage(err: unknown, write = false): string {
  if (err instanceof PlainError) return err.message
  const error = (err ?? {}) as ServerError
  const raw = error.message || String(err)
  // Before the code: a visitor without a session gets 42501 too, with the status 401.
  if (error.status === 401 || error.name === 'AuthSessionMissingError') {
    return 'Your session has ended. Sign in again.'
  }
  if (error.status === 0 || NO_ANSWER.test(raw)) {
    if (write) return 'Could not reach the server. Check your connection, then check whether the change was saved.'
    return navigator.onLine === false ? 'You are offline.' : 'Could not reach the server. Check your connection.'
  }
  const code = error.status === 403 ? '42501' : errorCode(err)
  return SENTENCES[code ?? ''] ?? `Something went wrong\n${raw}`
}

/** The failure with a message for the editor. It keeps `status` and `body`, which the auth provider and `errorCode` read. */
export function plainError(err: unknown, write = false): PlainError {
  if (err instanceof PlainError) return err
  const { status, body } = (err ?? {}) as ServerError
  return new PlainError(errorMessage(err, write), status, body ?? err)
}

/** Refuse a write at once when the browser knows that it is offline. */
export function assertOnline() {
  if (navigator.onLine === false) throw new PlainError('You are offline. Nothing was saved.')
}
