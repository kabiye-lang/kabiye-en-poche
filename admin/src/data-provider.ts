import type { Reviewed } from '@/lib/audio-review'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DataProvider, DeleteResult, Identifier, RaRecord, UpdateParams, UpdateResult } from 'react-admin'

import { supabaseDataProvider } from 'ra-supabase'

import { setSessionEnded } from '@/hooks/use-session-ended'
import {
  checkApproval,
  duplicateMessage,
  GUARDED_COLUMNS,
  isPlayable,
  matchesReviewed,
  normaliseAudio,
  reviewedSnapshot,
  sameLookup,
} from '@/lib/audio-review'
import { audioSearchFilter } from '@/lib/audio-search'
import { deleteTake, publishAudio, PublishError, unpublishAudio } from '@/lib/audio-upload'
import { assertOnline, errorCode, errorMessage, PlainError, plainError } from '@/lib/error-message'
import { readFailure } from '@/lib/read-failure'
import { requireSession } from '@/lib/session'

import { supabase } from './supabase'

const baseDataProvider = supabaseDataProvider({
  instanceUrl: import.meta.env.VITE_SUPABASE_URL,
  apiKey: import.meta.env.VITE_SUPABASE_ANON_KEY,
  supabaseClient: supabase,
})

const auditedDataProvider: DataProvider = {
  ...baseDataProvider,
  getList: async (resource, params) => {
    if (resource !== 'audios') return baseDataProvider.getList(resource, params)
    // `name` was the old search. A browser can still hold it, and no field shows it any more.
    const { q, name: _name, ...filter } = params.filter ?? {}
    const search = audioSearchFilter(q ?? '')
    // With no operator after the `@`, ra-data-postgrest sends the value as it is: `or=(…)`.
    if (search) filter['or@'] = `(${search})`
    return baseDataProvider.getList(resource, { ...params, filter })
  },
  create: async (resource, params) => {
    if (resource !== 'audios') return baseDataProvider.create(resource, params)
    const [data] = await auditedAudioWrites([{ status: 'pending' }], params.data)
    const created = await baseDataProvider.create(resource, { ...params, data }).catch((err) => rethrowReadable(err))
    if (isPlayable(created.data)) await publishIfPlayable(created.data.id)
    return created
  },
  update: async (resource, params) => {
    if (resource !== 'audios') return updateContent(resource, params)
    const [stored] = await storedAudios([params.id])
    if (!stored) throw new PlainError('Audio not found')
    // Every write, approving or not, requires the row to still be as the editor opened it.
    const reviewed = reviewedSnapshot(params.previousData, GUARDED_COLUMNS)
    if (!matchesReviewed(stored, reviewed)) throw new PlainError(CHANGED_SINCE_OPENED)
    // Only what the editor changed: resending what they merely saw could undo someone else's edit.
    const [data] = await auditedAudioWrites([stored], changedFields(params.data, params.previousData))
    if (!Object.keys(data).length) {
      // Saving an approved recording again is how an admin repeats a publication that failed.
      if (isPlayable(stored)) await publishIfPlayable(stored.id)
      return { data: stored } as UpdateResult
    }
    return { data: await writeAudio(stored, data, reviewed) } as UpdateResult
  },
  updateMany: async (resource, params) => {
    if (resource !== 'audios') return baseDataProvider.updateMany(resource, params)
    const rows = await storedAudios(params.ids)
    refuseMissing(params.ids, rows, 'Nothing was saved.')
    // What the reviewer saw of each row, from the list they selected in: { [id]: record }.
    const seen: Record<string, Record<string, unknown> | undefined> = params.meta?.reviewed ?? {}
    const reviewed = rows.map((row) => reviewedSnapshot(seen[String(row.id)], GUARDED_COLUMNS))
    const changed = rows.filter((row, i) => !matchesReviewed(row, reviewed[i]))
    if (changed.length) {
      throw new PlainError(`Not saved: ${names(changed)}. ${CHANGED_SINCE_OPENED} Nothing was saved.`)
    }
    // Every row is checked before the first write, so a refused bulk approval writes nothing.
    const writes = await auditedAudioWrites(rows, params.data)
    // One write per row, so a failure part-way leaves earlier rows saved: say which.
    for (const [i, row] of rows.entries()) {
      try {
        await writeAudio(row, writes[i], reviewed[i])
      } catch (err) {
        // A PublishError comes after the write: that row is saved.
        const done = err instanceof PublishError ? i + 1 : i
        rethrowReadable(
          err,
          followedBy(
            `Stopped at ${names([row])}: ${messageOf(err)}`,
            `Saved: ${names(rows.slice(0, done))}. Not saved: ${names(rows.slice(done))}.`
          )
        )
      }
    }
    return { data: rows.map((row) => row.id) }
  },
  delete: async (resource, params) => {
    if (resource === 'lessons') {
      return baseDataProvider.delete(resource, params).catch((err) => explainLessonInUse(err, params.id))
    }
    if (resource !== 'audios') return baseDataProvider.delete(resource, params)
    const [stored] = await storedAudios([params.id])
    if (!stored) throw new PlainError('Audio not found')
    await deleteAudio(stored)
    return { data: stored } as DeleteResult
  },
  deleteMany: async (resource, params) => {
    if (resource !== 'audios') return baseDataProvider.deleteMany(resource, params)
    const rows = await storedAudios(params.ids)
    refuseMissing(params.ids, rows, 'Nothing was deleted.')
    for (const [i, row] of rows.entries()) {
      try {
        await deleteAudio(row)
      } catch (err) {
        const done = err instanceof TakeNotDeletedError ? i + 1 : i
        rethrowReadable(
          err,
          followedBy(
            `Stopped at ${names([row])}: ${messageOf(err)}`,
            `Deleted: ${names(rows.slice(0, done))}. Not deleted: ${names(rows.slice(done))}.`
          )
        )
      }
    }
    return { data: rows.map((row) => row.id) }
  },
}

const WRITES = ['create', 'update', 'updateMany', 'delete', 'deleteMany']

/** Every method, with a message for the editor on each failure. A write needs a network and a session to start. */
const withPlainErrors = (provider: DataProvider): DataProvider => ({
  ...provider,
  ...Object.fromEntries(
    Object.entries(provider)
      .filter(([, method]) => typeof method === 'function')
      .map(([name, method]) => [
        name,
        async (...args: unknown[]) => {
          const write = WRITES.includes(name)
          try {
            if (write) {
              assertOnline()
              await requireSession()
            }
            return await method(...args)
          } catch (err) {
            // React-admin looks for this name: a request that it stopped itself is no failure.
            if ((err as Error | undefined)?.name === 'AbortError') throw err
            const failure = plainError(err, write)
            // React-admin takes a write for a success when it signs the user out for it. With this,
            // the failure is shown, and `SessionEnded` does the sign-out.
            if (write && failure.status === 401) setSessionEnded(true)
            throw failure
          }
        },
      ])
  ),
})

export const dataProvider = withPlainErrors(auditedDataProvider)

export const CHANGED_SINCE_OPENED = 'This recording changed since you opened it. Reload and review it again.'

// The generated types do not list the review columns yet, and a resource name is any string,
// so these reads and writes use the client untyped.
const table = (resource: string) => (supabase as unknown as SupabaseClient).from(resource)
const audiosTable = () => table('audios')

/** The rows of a resource as stored now. */
async function storedRows(resource: string, ids: Identifier[]): Promise<RaRecord[]> {
  if (!ids.length) return []
  const { data, error, status } = await table(resource).select('*').in('id', ids.map(String))
  if (error) throw readFailure(error, status)
  return data ?? []
}

const storedAudios = (ids: Identifier[]) => storedRows('audios', ids)

/**
 * True when two column values hold the same content. An edit form adds undefined keys and
 * empty objects (`note: {}`) to JSON values nobody touched, and Postgres returns the keys of
 * a JSON value in its own order: neither is a change.
 */
function sameContent(a: unknown, b: unknown): boolean {
  const tidy = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(tidy)
    if (!value || typeof value !== 'object') return value
    const entries = Object.entries(value).map(([key, member]) => [key, tidy(member)] as const)
    const isEmpty = (member: unknown) =>
      member === undefined ||
      (!!member && typeof member === 'object' && !Array.isArray(member) && !Object.keys(member).length)
    return Object.fromEntries(entries.filter(([, member]) => !isEmpty(member)).sort(([x], [y]) => (x < y ? -1 : 1)))
  }
  return JSON.stringify(tidy(a ?? null)) === JSON.stringify(tidy(b ?? null))
}

/**
 * Save a row of any resource but audios. Refused when someone else changed one of the same
 * fields since the editor opened the page. Only the fields the editor changed are sent, so a
 * change to another field stays.
 * This is a check, not a lock: a save that lands between the read and the write is replaced.
 */
async function updateContent(resource: string, params: UpdateParams): Promise<UpdateResult> {
  const { id, previousData } = params
  // The id is never sent, so a save that edits it would drop the new id and still report success.
  const newId = params.data.id
  if (newId !== undefined && String(newId) !== String(id)) {
    throw new PlainError('The ID cannot be changed. Nothing was saved.')
  }
  if (!previousData) return baseDataProvider.update(resource, params)
  const data = Object.fromEntries(
    Object.entries(changedFields(params.data, previousData)).filter(
      ([field, value]) => !sameContent(value, previousData[field])
    )
  )
  const changed = Object.keys(data)
  if (!changed.length) return baseDataProvider.update(resource, { ...params, data })
  const [stored] = await storedRows(resource, [id])
  if (!stored) {
    throw new PlainError('This page was deleted by someone else. Nothing was saved. Copy your text before you leave.')
  }
  const conflicts = changed.filter(
    (field) => !sameContent(stored[field], previousData[field]) && !sameContent(stored[field], data[field])
  )
  if (conflicts.length) {
    const fields = conflicts.map((field) => field.replace(/_/g, ' ')).join(', ')
    throw new PlainError(
      `Not saved: someone else changed ${fields} while this page was open. Copy your text, reload the page, then make your change again.`
    )
  }
  return baseDataProvider.update(resource, { ...params, data })
}

/** How many rows of a resource belong to a lesson, or null when that cannot be read. */
async function countInLesson(resource: string, lessonId: Identifier): Promise<number | null> {
  const { count, error } = await table(resource)
    .select('*', { count: 'exact', head: true })
    .eq('lesson_id', String(lessonId))
  return error ? null : count
}

/** Rethrow a failed lesson delete. When the database refused it for the lesson's content, say what is left in it. */
async function explainLessonInUse(err: unknown, lessonId: Identifier): Promise<never> {
  if (errorCode(err) !== '23503') throw err
  const [sections, activities] = await Promise.all([
    countInLesson('lesson_contents', lessonId),
    countInLesson('lesson_activities', lessonId),
  ])
  if (sections === null || activities === null || sections + activities === 0) {
    rethrowReadable(err, 'This lesson is still used by other content. Delete that first.')
  }
  const left = `${sections} ${sections === 1 ? 'section' : 'sections'} and ${activities} ${activities === 1 ? 'activity' : 'activities'}`
  rethrowReadable(err, `This lesson still has ${left}. Delete them first.`)
}

const names = (rows: RaRecord[]) => rows.map((r) => `"${r.name ?? r.id}"`).join(', ') || 'none'
const messageOf = (err: unknown) => errorMessage(err, true)
/** Adds a sentence, on a new line when the message ends with the words of the server. */
const followedBy = (message: string, more: string) => `${message}${message.includes('\n') ? '\n' : ' '}${more}`

function refuseMissing(ids: Identifier[], rows: RaRecord[], outcome: string) {
  const missing = ids.filter((id) => !rows.some((row) => String(row.id) === String(id)))
  if (missing.length) throw new PlainError(`Audio not found: ${missing.join(', ')}. ${outcome}`)
}

/**
 * Copy the file of a recording to the public bucket when its stored row is playable. The
 * database refuses the copy when another admin rejected, changed or deleted the row
 * meanwhile. Saving again cannot publish it then, so the error says that the row changed.
 */
async function publishIfPlayable(id: Identifier) {
  let row: RaRecord | undefined
  try {
    row = (await storedAudios([id]))[0]
    if (row && isPlayable(row)) await publishAudio(row.storage_path)
  } catch (err) {
    console.error('Failed to publish the audio:', err)
    if (row && (await noLongerPlayable(row))) throw new PlainError(CHANGED_SINCE_OPENED)
    throw new PublishError()
  }
}

/** True when the row is gone or not playable at the same path any more. False when that cannot be read. */
async function noLongerPlayable(row: RaRecord): Promise<boolean> {
  try {
    const [now] = await storedAudios([row.id])
    return !now || !isPlayable(now) || now.storage_path !== row.storage_path
  } catch (err) {
    console.error('Failed to read the audio again:', err)
    return false
  }
}

/** Publish the recording again if its row is still playable after a failed write, then rethrow that failure. */
async function republishAndRethrow(id: Identifier, err: unknown): Promise<never> {
  try {
    await publishIfPlayable(id)
  } catch (publishErr) {
    if (publishErr instanceof PublishError) rethrowReadable(err, followedBy(messageOf(err), publishErr.message))
  }
  throw err
}

/** Remove the public copy. After a failure the file can be gone all the same, so publish it again. */
async function unpublishStored(stored: RaRecord) {
  try {
    await unpublishAudio(stored.storage_path)
  } catch (err) {
    await republishAndRethrow(stored.id, err)
  }
}

/** True only when a read shows that the row is gone. */
async function isDeleted(id: Identifier): Promise<boolean> {
  try {
    return !(await storedAudios([id])).length
  } catch (err) {
    console.error('Failed to read the audio again:', err)
    return false
  }
}

/** The row is deleted, its private file is not. */
class TakeNotDeletedError extends PlainError {}

/**
 * Delete one recording: the public copy, then the row, then the private file. The private
 * file goes last, so a row never stays without its recording.
 */
async function deleteAudio(stored: RaRecord) {
  if (isPlayable(stored)) await unpublishStored(stored)
  try {
    await baseDataProvider.delete('audios', { id: stored.id, previousData: stored })
  } catch (err) {
    // The row can be deleted although the answer was lost: then the private file goes too.
    if (!(await isDeleted(stored.id))) await republishAndRethrow(stored.id, err)
  }
  try {
    await deleteTake(stored.storage_path)
  } catch (err) {
    console.error('Failed to delete the private file:', err)
    throw new TakeNotDeletedError(
      `Deleted, but the private file ${stored.storage_path} is still in the audio-takes bucket. Remove it in the Supabase dashboard.`
    )
  }
}

/** The fields of `data` that differ from what the editor opened. The id never moves. */
function changedFields(data: Record<string, unknown>, opened: Record<string, unknown> | undefined) {
  const { id: _id, ...fields } = data
  if (!opened) return fields
  return Object.fromEntries(
    Object.entries(fields).filter(([key, value]) => JSON.stringify(value) !== JSON.stringify(opened[key]))
  )
}

/**
 * Write one audio row. The UPDATE only matches while the row still holds the status and
 * reviewed columns the editor saw, so a change made after the checks (another admin's
 * approval, a replaced file) is never written over unchecked.
 */
async function updateReviewed(id: Identifier, data: Record<string, unknown>, reviewed: Reviewed) {
  let query = audiosTable().update(data).eq('id', String(id))
  for (const [column, value] of Object.entries(reviewed)) {
    query = value === null ? query.is(column, null) : query.eq(column, value)
  }
  const { data: rows, error, status } = await query.select()
  if (error) rethrowReadable(readFailure(error, status))
  if (!rows?.length) throw new PlainError(CHANGED_SINCE_OPENED)
  return rows[0] as RaRecord
}

/**
 * Write one audio row and keep the public bucket in step with it. The order fails on the
 * private side: the public copy goes before the row stops being playable, and comes after
 * the row is playable.
 */
async function writeAudio(stored: RaRecord, data: Record<string, unknown>, reviewed: Reviewed) {
  const next: Record<string, unknown> = { ...stored, ...data }
  if (isPlayable(stored) && (!isPlayable(next) || next.storage_path !== stored.storage_path)) {
    await unpublishStored(stored)
  }
  let saved: RaRecord
  try {
    saved = await updateReviewed(stored.id, data, reviewed)
  } catch (err) {
    // Also when no copy was removed: the write can be saved although its answer was lost.
    return republishAndRethrow(stored.id, err)
  }
  if (isPlayable(saved)) await publishIfPlayable(saved.id)
  return saved
}

const DERIVED_COLUMNS = ['kbp_text', 'kbp_key', 'lexeme_id'] as const

/**
 * Audio writes go through here on every path. The patch is merged onto each stored
 * row, the merged row is normalised (kbp_key derived, a sentence loses its lexeme id)
 * and, when it ends approved, validated. A caller's kbp_key is ignored.
 */
async function auditedAudioWrites(rows: Record<string, unknown>[], rawPatch: Record<string, unknown>) {
  // A patch never moves a row: the stored id is kept, so duplicate checks exclude the right row.
  const { id: _patchId, kbp_key: _callerKey, ...patch } = rawPatch
  const merged = rows.map((row) => {
    const next = normaliseAudio({ ...row, ...patch, id: row.id })
    // A new file is an unreviewed recording, whatever status the patch asks for.
    if ('storage_path' in patch && patch.storage_path !== row.storage_path) next.status = 'pending'
    return next
  })
  const approved = merged.filter((row) => row.status === 'approved')
  for (const [i, row] of approved.entries()) {
    const twin = approved.slice(0, i).find((other) => sameLookup(other, row))
    if (twin) throw new PlainError(duplicateMessage(twin.name, row))
  }
  const blockers = await Promise.all(approved.map((row) => checkApproval(row)))
  const blocked = blockers.findIndex(Boolean)
  if (blocked >= 0) {
    const name = approved[blocked].name
    throw new PlainError(name ? `${String(name)}: ${blockers[blocked]}` : String(blockers[blocked]))
  }
  // Send the derived columns only when the patch is about them or normalisation changes
  // them: re-sending values read earlier could undo another admin's edit.
  const touchesText = ['kbp_text', 'kind', 'lexeme_id'].some((column) => column in patch)
  return merged.map((row, i) => {
    const write: Record<string, unknown> = { ...patch }
    if (row.status !== (patch.status ?? rows[i].status)) write.status = row.status
    for (const column of DERIVED_COLUMNS) {
      if (touchesText || row[column] !== (rows[i][column] ?? null)) write[column] = row[column]
    }
    return write
  })
}

/**
 * The admin message for a failed write. The database refuses an invalid approved row
 * on its own (23505 unique, 23514 check), so a write that slipped past the checks above
 * still gets a plain explanation.
 */
function readableWriteError(err: unknown): string {
  const code = errorCode(err)
  if (code === '23505') return 'Another approved recording already covers this word/form.'
  if (code === '23514') return 'Approved recordings need kind, text and, for a word, a lexeme.'
  return messageOf(err)
}

/** Rethrow with the admin message, keeping the HTTP status so a 401 still reaches the auth provider. */
function rethrowReadable(err: unknown, message = readableWriteError(err)): never {
  const { status, body } = (err ?? {}) as { status?: number; body?: unknown }
  throw new PlainError(message, status, body)
}
