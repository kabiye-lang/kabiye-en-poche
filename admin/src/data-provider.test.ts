import { HttpError } from 'react-admin'

import { beforeEach, describe, expect, it, vi } from 'vitest'

type Row = Record<string, unknown>

// A small in-memory stand-in for the Supabase client the audio paths read and write
// through. Writes land in `written`, and in the tables only when `applyWrites` is set.
const db = vi.hoisted(() => ({
  tables: {} as Record<string, Row[]>,
  written: [] as { id: unknown; data: Row }[],
  // The write to this row id fails with this Postgres error and HTTP status. With `saved`,
  // the write is stored and only its answer is lost.
  failOn: null as {
    id: string
    error: { message: string; code?: string }
    status: number
    saved?: boolean
  } | null,
  // Reads of this table fail with this status, after `skip` reads succeed.
  failRead: null as { table: string; status: number; skip: number } | null,
  // Runs just before a write is matched, to change the table between the checks and the write.
  beforeWrite: null as (() => void) | null,
  applyWrites: false,
  // Every row write, row delete and storage call, in order.
  calls: [] as string[],
  // The calls that fail, by their text in `calls`, with the error they give.
  failCalls: {} as Record<string, { message: string; statusCode?: string }>,
  // What the base provider throws on every row delete.
  deleteError: null as Error | null,
}))

vi.mock('@/supabase', () => {
  const query = (table: string) => {
    let patch: Row | null = null
    const filters: ((row: Row) => boolean)[] = []
    let count = Infinity
    const where = (keep: (row: Row) => boolean) => {
      filters.push(keep)
      return builder
    }
    const matching = () => (db.tables[table] ?? []).filter((row) => filters.every((keep) => keep(row)))
    const run = () => {
      if (patch) {
        db.beforeWrite?.()
        const rows = matching()
        const fail = db.failOn
        const failed = fail && rows.some((row) => row.id === fail.id)
        if (failed && !fail.saved) return { data: null, error: fail.error, status: fail.status }
        const saved = rows.map((row) => ({ ...row, ...patch }))
        for (const row of rows) {
          db.written.push({ id: row.id, data: patch })
          db.calls.push(`update ${row.id}`)
          if (db.applyWrites) Object.assign(row, patch)
        }
        if (failed) return { data: null, error: fail.error, status: fail.status }
        return { data: saved, error: null, status: 200 }
      }
      const failRead = db.failRead
      if (failRead?.table === table && failRead.skip-- <= 0) {
        return { data: null, error: { message: 'JWT expired' }, status: failRead.status }
      }
      return { data: matching().slice(0, count), count: matching().length, error: null, status: 200 }
    }
    const builder = {
      select: () => builder,
      update: (data: Row) => {
        patch = data
        return builder
      },
      eq: (column: string, value: unknown) => where((row) => row[column] === value),
      filter: (column: string, _op: 'eq', value: unknown) => where((row) => row[column] === value),
      neq: (column: string, value: unknown) => where((row) => row[column] !== value),
      is: (column: string, value: null) => where((row) => (row[column] ?? null) === value),
      in: (column: string, values: unknown[]) => where((row) => values.includes(row[column])),
      limit: (n: number) => {
        count = n
        return builder
      },
      then: (resolve: (value: ReturnType<typeof run>) => unknown) => resolve(run()),
    }
    return builder
  }
  const storageCall = async (call: string) => {
    db.calls.push(call)
    return db.failCalls[call] ? { data: null, error: db.failCalls[call] } : { data: {}, error: null }
  }
  const storage = {
    from: (bucket: string) => ({
      copy: (from: string, to: string, options: { destinationBucket: string }) =>
        storageCall(`copy ${bucket}/${from} to ${options.destinationBucket}/${to}`),
      remove: (paths: string[]) => storageCall(`remove ${bucket}/${paths.join()}`),
    }),
  }
  const auth = { getSession: async () => ({ data: { session: { access_token: 'token' } }, error: null }) }
  return { supabase: { from: query, storage, auth } }
})

const baseUpdate = vi.hoisted(() =>
  vi.fn(async (_resource: string, params: { id: unknown; data: Row }) => ({ data: { ...params.data, id: params.id } }))
)

const baseGetList = vi.hoisted(() => vi.fn(async (_resource: string, _params: object) => ({ data: [], total: 0 })))

vi.mock('ra-supabase', () => ({
  supabaseDataProvider: () => ({
    getList: baseGetList,
    update: baseUpdate,
    create: async (_resource: string, params: { data: Row }) => {
      db.written.push({ id: 'new', data: params.data })
      return { data: { id: 'new', ...params.data } }
    },
    delete: async (resource: string, params: { id: string }) => {
      const call = `delete ${params.id}`
      db.calls.push(call)
      if (db.deleteError) throw db.deleteError
      if (db.failCalls[call]) throw new Error(db.failCalls[call].message)
      db.tables[resource] = db.tables[resource].filter((row) => row.id !== params.id)
      return { data: { id: params.id } }
    },
  }),
}))

const { CHANGED_SINCE_OPENED, dataProvider } = await import('./data-provider')
const { PublishError } = await import('@/lib/audio-upload')

const SESSION_ENDED = 'Your session has ended. Sign in again.'
const NOT_ALLOWED = 'You are not allowed to do this.'
const NO_ANSWER = 'Could not reach the server. Check your connection, then check whether the change was saved.'

const entry = (headword: string, homograph: number | null) => ({
  headword,
  entry_data: { headword, homograph_number: homograph },
})

const audio = (row: Row): Row => ({
  name: `audio ${row.id}`,
  storage_path: `${row.id}.wav`,
  kind: null,
  kbp_text: null,
  kbp_key: null,
  lexeme_id: null,
  source: 'native',
  status: 'pending',
  ...row,
})

// The editor saw each row as it is stored when the call is made.
const seen = (id: string) => ({ ...db.tables.audios.find((row) => row.id === id) })
const update = (id: string, data: Row) => dataProvider.update('audios', { id, data, previousData: seen(id) })
const updateMany = (ids: string[], data: Row) =>
  dataProvider.updateMany('audios', {
    ids,
    data,
    meta: { reviewed: Object.fromEntries(ids.map((id) => [id, seen(id)])) },
  })
const writtenFor = (id: string) => db.written.find((write) => write.id === id)?.data

beforeEach(() => {
  baseUpdate.mockClear()
  db.written = []
  db.failOn = null
  db.failRead = null
  db.beforeWrite = null
  db.applyWrites = false
  db.calls = []
  db.failCalls = {}
  db.deleteError = null
  db.tables = {
    dictionary_entries: [entry('keɖe', 1), entry('keɖe', 2), entry('caɣʋ', null)],
    audios: [
      audio({ id: 'sentence', kind: 'sentence', kbp_text: 'Lɩm keɖe.', lexeme_id: 'keɖe#1' }),
      audio({ id: 'word', kind: 'word', kbp_text: 'keɖe', lexeme_id: 'keɖe#1' }),
      audio({
        id: 'approved',
        kind: 'word',
        kbp_text: 'keɖe',
        kbp_key: 'keɖe',
        lexeme_id: 'keɖe#2',
        status: 'approved',
      }),
      audio({ id: 'stale', kind: 'sentence', kbp_text: 'Páná!', kbp_key: null }),
    ],
  }
})

describe('audio writes normalise the merged row', () => {
  it('drops a sentence lexeme id on bulk approve and on a bulk lexeme update', async () => {
    await updateMany(['sentence'], { status: 'approved' })
    expect(writtenFor('sentence')).toMatchObject({ status: 'approved', lexeme_id: null })

    db.written = []
    await updateMany(['sentence'], { lexeme_id: 'keɖe#2' })
    expect(writtenFor('sentence')).toMatchObject({ lexeme_id: null })
  })

  it('drops the lexeme id when a single update sets only lexeme_id on a sentence', async () => {
    await update('sentence', { lexeme_id: 'keɖe#2' })
    expect(writtenFor('sentence')).toMatchObject({ lexeme_id: null })
  })

  it('derives kbp_key from the stored text on approve, and ignores a caller kbp_key', async () => {
    await update('stale', { status: 'approved' })
    expect(writtenFor('stale')).toEqual({ status: 'approved', kbp_key: 'pana' })

    db.written = []
    await updateMany(['stale'], { kbp_key: 'forged' })
    expect(writtenFor('stale')).toMatchObject({ kbp_key: 'pana' })
  })
})

describe('audio writes validate the merged row when it ends approved', () => {
  it.each([
    ['an unknown lexeme id', { lexeme_id: 'does-not-exist' }, /not in the dictionary/],
    ['a cleared kind', { kind: null }, /kind/],
    ['a cleared text', { kbp_text: '  ' }, /text is empty/],
  ])('refuses %s on an approved word, through update and updateMany', async (_label, patch, message) => {
    await expect(update('approved', patch)).rejects.toThrow(message)
    await expect(updateMany(['approved'], patch)).rejects.toThrow(message)
    expect(db.written).toEqual([])
  })

  it('refuses a word without a lexeme id, or with a homograph number the dictionary lacks', async () => {
    await expect(update('word', { status: 'approved', lexeme_id: null })).rejects.toThrow(/needs a lexeme id/)
    await expect(update('word', { status: 'approved', lexeme_id: 'keɖe#3' })).rejects.toThrow(/not in the dictionary/)
    expect(db.written).toEqual([])
  })

  it('writes nothing when one row of a bulk approval is refused', async () => {
    db.tables.audios.push(audio({ id: 'empty', kind: 'sentence' }))
    await expect(updateMany(['sentence', 'empty'], { status: 'approved' })).rejects.toThrow(
      /audio empty: .*text is empty/
    )
    expect(db.written).toEqual([])
  })

  it('approves a valid word', async () => {
    await update('word', { status: 'approved' })
    expect(writtenFor('word')).toEqual({ status: 'approved', kbp_key: 'keɖe' })
  })
})

describe('approval refuses a second recording for the same app lookup', () => {
  it('refuses a word with the same lexeme id and key as an approved word, naming it', async () => {
    await expect(update('word', { status: 'approved', lexeme_id: 'keɖe#2' })).rejects.toThrow(/"audio approved"/)
    expect(db.written).toEqual([])
  })

  it('allows the same lexeme with another displayed form', async () => {
    db.tables.audios.push(
      audio({ id: 'form-1', kind: 'word', kbp_text: 'caɣʋ', kbp_key: 'caɣʋ', lexeme_id: 'caɣʋ', status: 'approved' }),
      audio({ id: 'form-2', kind: 'word', kbp_text: 'ɛcaɣ', lexeme_id: 'caɣʋ' })
    )
    await update('form-2', { status: 'approved' })
    expect(writtenFor('form-2')).toMatchObject({ status: 'approved', kbp_key: 'ɛcaɣ' })
  })

  it('refuses a sentence with the same key as an approved sentence', async () => {
    db.tables.audios.push(
      audio({ id: 'said', kind: 'sentence', kbp_text: 'Lɩm keɖe.', kbp_key: 'lɩm keɖe', status: 'approved' })
    )
    await expect(update('sentence', { status: 'approved' })).rejects.toThrow(/"audio said"/)
  })

  it('refuses two recordings of the same lookup approved in one bulk action', async () => {
    db.tables.audios.push(audio({ id: 'twin', kind: 'sentence', kbp_text: 'lɩm  keɖe' }))
    await expect(updateMany(['sentence', 'twin'], { status: 'approved' })).rejects.toThrow(/already covers/)
    expect(db.written).toEqual([])
  })
})

describe('a patch cannot change the row it is checked as', () => {
  it('keeps the stored id, so a patched id cannot hide the duplicate it names', async () => {
    const patch = { id: 'approved', status: 'approved', lexeme_id: 'keɖe#2' }
    await expect(update('word', patch)).rejects.toThrow(/"audio approved"/)
    await expect(updateMany(['word'], patch)).rejects.toThrow(/"audio approved"/)
    expect(db.written).toEqual([])
  })
})

describe('write failures', () => {
  const postgresError = (code: string) => ({ message: 'violates constraint', code })

  it.each([
    ['23505', 'Another approved recording already covers this word/form.'],
    ['23514', 'Approved recordings need kind, text and, for a word, a lexeme.'],
  ])('turns Postgres %s into an admin message', async (code, message) => {
    db.failOn = { id: 'word', error: postgresError(code), status: 409 }
    await expect(update('word', { status: 'approved' })).rejects.toThrow(message)
  })

  it('names the saved and unsaved rows when a bulk write fails part-way', async () => {
    db.failOn = { id: 'word', error: postgresError('23505'), status: 409 }
    const result = updateMany(['sentence', 'word', 'stale'], { status: 'rejected' })
    await expect(result).rejects.toThrow(
      'Stopped at "audio word": Another approved recording already covers this word/form. ' +
        'Saved: "audio sentence". Not saved: "audio word", "audio stale".'
    )
    expect(db.written.map((write) => write.id)).toEqual(['sentence'])
  })
})

describe('round 3 review fixes', () => {
  const clean = audio({ id: 'clean', kind: 'word', kbp_text: 'keɖe', kbp_key: 'keɖe', lexeme_id: 'keɖe#1' })

  it('sets an approved row back to pending when its file is replaced', async () => {
    await update('approved', { storage_path: 'new.wav', status: 'approved' })
    expect(writtenFor('approved')).toMatchObject({ storage_path: 'new.wav', status: 'pending' })
    db.written = []
    await updateMany(['approved'], { storage_path: 'other.wav' })
    expect(writtenFor('approved')).toMatchObject({ status: 'pending' })
  })

  it('sends only the status on Approve when the stored text fields are already normal', async () => {
    db.tables.audios.push(clean)
    await update('clean', { status: 'approved' })
    expect(writtenFor('clean')).toEqual({ status: 'approved' })
    db.written = []
    await updateMany(['clean'], { status: 'approved' })
    expect(writtenFor('clean')).toEqual({ status: 'approved' })
  })

  it('matches an NFD lexeme id against the NFC dictionary and stores it NFC', async () => {
    db.tables.dictionary_entries.push(entry('ñɩnɖʋ', null))
    db.tables.audios.push(audio({ id: 'nfd', kind: 'word', kbp_text: 'ñɩnɖʋ', lexeme_id: 'ñɩnɖʋ'.normalize('NFD') }))
    await update('nfd', { status: 'approved' })
    expect(writtenFor('nfd')?.lexeme_id).toBe('ñɩnɖʋ'.normalize('NFC'))
  })

  it('refuses to approve a TTS recording', async () => {
    await expect(update('word', { status: 'approved', source: 'tts' })).rejects.toThrow(/TTS/)
    await expect(updateMany(['word'], { status: 'approved', source: 'tts' })).rejects.toThrow(/TTS/)
  })

  it('ignores an approved TTS row in the duplicate check', async () => {
    db.tables.audios.push(
      audio({ id: 'synthetic', kind: 'word', kbp_key: 'keɖe', lexeme_id: 'keɖe#1', source: 'tts', status: 'approved' })
    )
    await update('word', { status: 'approved' })
    expect(writtenFor('word')).toMatchObject({ status: 'approved' })
  })

  it('keeps the HTTP status of a refused write, so a 401 reaches the auth provider', async () => {
    db.failOn = { id: 'word', error: { message: 'JWT expired' }, status: 401 }
    await expect(update('word', { name: 'x' })).rejects.toMatchObject({ status: 401, message: SESSION_ENDED })
    await expect(updateMany(['word'], { name: 'x' })).rejects.toMatchObject({ status: 401 })
  })

  it('refuses a bulk update naming ids it cannot find, and saves nothing', async () => {
    await expect(updateMany(['word', 'ghost'], { status: 'rejected' })).rejects.toThrow(/ghost/)
    expect(db.written).toEqual([])
  })

  it('normalises and validates a create', async () => {
    await dataProvider.create('audios', {
      data: { name: 'n', kind: 'sentence', kbp_text: ' Páná! ', lexeme_id: 'keɖe#1', kbp_key: 'forged' },
    })
    expect(writtenFor('new')).toMatchObject({ kbp_text: 'Páná!', kbp_key: 'pana', lexeme_id: null })
    await expect(
      dataProvider.create('audios', { data: { kind: 'word', kbp_text: 'keɖe', status: 'approved' } })
    ).rejects.toThrow(/needs a lexeme id/)
  })
})

describe('a reviewer approves only the file they heard', () => {
  // B replaced the file of an approved word: the row is pending again with b.wav.
  const replaced = () =>
    db.tables.audios.push(
      audio({ id: 'swap', kind: 'word', kbp_text: 'keɖe', kbp_key: 'keɖe', lexeme_id: 'keɖe#1', storage_path: 'b.wav' })
    )
  const openedByA = { id: 'swap', name: 'audio swap', status: 'approved', storage_path: 'a.wav' }

  it('refuses a stale edit that resends status approved after the file changed', async () => {
    replaced()
    const save = dataProvider.update('audios', {
      id: 'swap',
      data: { ...openedByA, name: 'renamed' },
      previousData: openedByA,
    })
    await expect(save).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })

  it('sends only the fields that differ from what the editor opened', async () => {
    db.tables.audios.push(audio({ id: 'tidy', kind: 'word', kbp_text: 'keɖe', kbp_key: 'keɖe', lexeme_id: 'keɖe#1' }))
    const opened = seen('tidy')
    await dataProvider.update('audios', { id: 'tidy', data: { ...opened, name: 'renamed' }, previousData: opened })
    expect(writtenFor('tidy')).toEqual({ name: 'renamed' })
  })

  it('conditions the approval on the reviewed file, so a replacement after the checks is not approved', async () => {
    db.beforeWrite = () => {
      const row = db.tables.audios.find((r) => r.id === 'word')
      if (row) row.storage_path = 'replaced.wav'
    }
    await expect(update('word', { status: 'approved' })).rejects.toThrow(CHANGED_SINCE_OPENED)
    const row = db.tables.audios.find((r) => r.id === 'word')
    if (row) row.storage_path = 'word.wav'
    await expect(updateMany(['word'], { status: 'approved' })).rejects.toThrow(
      `Stopped at "audio word": ${CHANGED_SINCE_OPENED}`
    )
    expect(db.written).toEqual([])
  })

  it('refuses a bulk approval of a row whose file changed since the list loaded, naming it', async () => {
    replaced()
    const approve = dataProvider.updateMany('audios', {
      ids: ['word', 'swap'],
      data: { status: 'approved' },
      meta: { reviewed: { word: seen('word'), swap: { ...seen('swap'), storage_path: 'a.wav' } } },
    })
    await expect(approve).rejects.toThrow(`Not saved: "audio swap". ${CHANGED_SINCE_OPENED}`)
    expect(db.written).toEqual([])
  })

  it('refuses a bulk approval that does not say which file the reviewer heard', async () => {
    const approve = dataProvider.updateMany('audios', { ids: ['word'], data: { status: 'approved' } })
    await expect(approve).rejects.toThrow(CHANGED_SINCE_OPENED)
  })
})

describe('read failures keep their HTTP status for the auth provider', () => {
  it.each([401, 403])('keeps %i from the stored-row read', async (status) => {
    db.failRead = { table: 'audios', status, skip: 0 }
    await expect(update('word', { name: 'x' })).rejects.toMatchObject({ status })
    db.failRead = { table: 'audios', status, skip: 0 }
    await expect(updateMany(['word'], { name: 'x' })).rejects.toMatchObject({ status })
  })

  it.each([401, 403])('keeps %i from the dictionary lookup', async (status) => {
    db.failRead = { table: 'dictionary_entries', status, skip: 0 }
    await expect(update('word', { status: 'approved' })).rejects.toMatchObject({ status })
  })

  it.each([401, 403])('keeps %i from the duplicate check', async (status) => {
    // The first audios read is the stored row, the second the duplicate check.
    db.failRead = { table: 'audios', status, skip: 1 }
    await expect(update('word', { status: 'approved' })).rejects.toMatchObject({ status })
  })
})

describe('a reviewer approves only what they saw of the text and lexeme', () => {
  // Someone else moved the word to the other homograph while the reviewer had it open.
  // The approved keɖe#2 fixture is rejected first, so only the stale check can refuse it.
  const relink = () => {
    const row = db.tables.audios.find((r) => r.id === 'word')
    if (row) row.lexeme_id = 'keɖe#2'
    const other = db.tables.audios.find((r) => r.id === 'approved')
    if (other) other.status = 'rejected'
  }

  it('refuses a single approval when the lexeme id changed since the editor opened it', async () => {
    const opened = seen('word')
    relink()
    const approve = dataProvider.update('audios', { id: 'word', data: { status: 'approved' }, previousData: opened })
    await expect(approve).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })

  it('refuses only the bulk row whose lexeme id changed, naming it', async () => {
    db.tables.audios.push(audio({ id: 'tidy', kind: 'sentence', kbp_text: 'Páná!', kbp_key: 'pana' }))
    const reviewed = { word: seen('word'), tidy: seen('tidy') }
    relink()
    const approve = dataProvider.updateMany('audios', {
      ids: ['word', 'tidy'],
      data: { status: 'approved' },
      meta: { reviewed },
    })
    await expect(approve).rejects.toThrow(`Not saved: "audio word". ${CHANGED_SINCE_OPENED}`)
    expect(db.written).toEqual([])
  })

  it('conditions the write on the reviewed text columns too, null ones included', async () => {
    db.beforeWrite = () => {
      const row = db.tables.audios.find((r) => r.id === 'sentence')
      if (row) row.kbp_text = 'Páná!'
    }
    await expect(update('sentence', { status: 'approved' })).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })
})

describe('every audio write is conditioned on the row the editor saw', () => {
  // Another admin approves the row after the checks pass and before the UPDATE runs.
  const approvedMeanwhile = () => {
    db.beforeWrite = () => {
      const row = db.tables.audios.find((r) => r.id === 'word')
      if (row) row.status = 'approved'
    }
  }

  it('refuses an unchecked edit that would land on a row approved meanwhile, through update', async () => {
    approvedMeanwhile()
    await expect(update('word', { lexeme_id: 'does-not-exist' })).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })

  it('refuses the same race through updateMany', async () => {
    approvedMeanwhile()
    await expect(updateMany(['word'], { lexeme_id: 'does-not-exist' })).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })

  it('refuses a non-approving edit when the status changed since the editor opened the row', async () => {
    const opened = seen('word')
    const row = db.tables.audios.find((r) => r.id === 'word')
    if (row) row.status = 'approved'
    const save = dataProvider.update('audios', { id: 'word', data: { name: 'renamed' }, previousData: opened })
    await expect(save).rejects.toThrow(CHANGED_SINCE_OPENED)
    expect(db.written).toEqual([])
  })
})

describe('the public bucket holds the file of an approved recording only', () => {
  const publish = (id: string) => `copy audio-takes/${id}.wav to audios/${id}.wav`
  const keepPrivate = (id: string) => `copy audios/${id}.wav to audio-takes/${id}.wav`
  const removePublic = (id: string) => `remove audios/${id}.wav`
  const unpublish = (id: string) => [keepPrivate(id), removePublic(id)]
  const deleteTake = (id: string) => `remove audio-takes/${id}.wav`
  const refusal = { message: 'refused', statusCode: '403' }
  const NOT_PUBLISHED =
    'Approved, but the file is not published yet, so the app cannot play it. Open the recording and save it again.'
  const remove = (id: string) => dataProvider.delete('audios', { id })
  const removeMany = (ids: string[]) => dataProvider.deleteMany('audios', { ids })
  const stored = () => db.tables.audios.map((row) => row.id)

  beforeEach(() => {
    db.applyWrites = true
    db.tables.audios.push(audio({ id: 'said', kind: 'sentence', kbp_text: 'Lɩm.', kbp_key: 'lɩm', status: 'approved' }))
  })

  it.each([
    ['update', update],
    ['updateMany', (id: string, data: Row) => updateMany([id], data)],
  ])('writes the row then copies on approve, removes the copy then writes on reject, through %s', async (_l, write) => {
    await write('word', { status: 'approved' })
    expect(db.calls).toEqual(['update word', publish('word')])
    db.calls = []
    await write('word', { status: 'rejected' })
    expect(db.calls).toEqual([...unpublish('word'), 'update word'])
  })

  it('removes the old public copy before the row takes a new file or becomes synthetic', async () => {
    await update('approved', { storage_path: 'new.wav' })
    await update('said', { status: 'pending', source: 'tts' })
    expect(db.calls).toEqual([...unpublish('approved'), 'update approved', ...unpublish('said'), 'update said'])
  })

  it('copies nothing while a recording is not playable', async () => {
    await update('word', { name: 'renamed' })
    expect(db.calls).toEqual(['update word'])
  })

  it('writes nothing when the public copy cannot be removed', async () => {
    db.failCalls = { [removePublic('approved')]: refusal }
    await expect(update('approved', { status: 'rejected' })).rejects.toThrow(NOT_ALLOWED)
    expect(db.calls).toEqual([...unpublish('approved'), publish('approved')])
  })

  it('keeps a recording whose only file is public in the private bucket before it removes the public copy', async () => {
    db.failCalls = { [keepPrivate('approved')]: refusal }
    await expect(update('approved', { status: 'rejected' })).rejects.toThrow(NOT_ALLOWED)
    expect(db.calls).toEqual([keepPrivate('approved'), publish('approved')])

    db.calls = []
    db.failCalls = {}
    await update('approved', { status: 'rejected' })
    expect(db.calls).toEqual([keepPrivate('approved'), removePublic('approved'), 'update approved'])

    // The normal case (409, the private file exists) and a row with no public file (404).
    for (const statusCode of ['409', '404']) {
      db.calls = []
      db.failCalls = { [keepPrivate('said')]: { message: 'not copied', statusCode } }
      await update('said', { status: 'rejected' })
      expect(db.calls).toEqual([...unpublish('said'), 'update said'])
      await update('said', { status: 'approved' })
    }
  })

  it('puts the public copy back when the write fails, and gives the error of the write', async () => {
    db.failOn = { id: 'approved', error: { message: 'JWT expired' }, status: 401 }
    const reject = () => update('approved', { status: 'rejected' })
    await expect(reject()).rejects.toMatchObject({ status: 401, message: SESSION_ENDED })
    expect(db.calls).toEqual([...unpublish('approved'), publish('approved')])

    db.failCalls = { [publish('approved')]: refusal }
    await expect(reject()).rejects.toMatchObject({ status: 401, message: `${SESSION_ENDED} ${NOT_PUBLISHED}` })
  })

  it('publishes an approval that was saved although its answer was lost, and gives the error of the write', async () => {
    db.failOn = { id: 'word', error: { message: 'Failed to fetch' }, status: 0, saved: true }
    await expect(update('word', { status: 'approved' })).rejects.toMatchObject({ message: NO_ANSWER })
    expect(db.calls).toEqual(['update word', publish('word')])
  })

  it.each([
    ['rejected', (row: Row) => [{ ...row, status: 'rejected' }]],
    ['given another file', (row: Row) => [{ ...row, storage_path: 'new.wav' }]],
    ['deleted', () => []],
  ])('says that the recording changed when it is %s during the copy', async (_label, change) => {
    db.failCalls = {
      get [publish('word')]() {
        db.tables.audios = db.tables.audios.flatMap((row) => (row.id === 'word' ? change(row) : [row]))
        return refusal
      },
    }
    await expect(update('word', { status: 'approved' })).rejects.toThrow(CHANGED_SINCE_OPENED)
  })

  it('says that an approved recording is not published when the copy is refused, and copies on the next save', async () => {
    db.failCalls = { [publish('word')]: refusal }
    const approve = update('word', { status: 'approved' })
    await expect(approve).rejects.toBeInstanceOf(PublishError)
    await expect(approve).rejects.toThrow(NOT_PUBLISHED)

    db.failCalls = {}
    db.calls = []
    await update('word', {})
    expect(db.calls).toEqual([publish('word')])
  })

  it('takes a file that is already public as published', async () => {
    db.failCalls = { [publish('word')]: { message: 'The resource already exists', statusCode: '409' } }
    await update('word', { status: 'approved' })
    expect(db.calls).toEqual(['update word', publish('word')])
  })

  it('names a row as saved when only its publication fails in a bulk approval', async () => {
    db.failCalls = { [publish('sentence')]: refusal }
    await expect(updateMany(['sentence', 'word'], { status: 'approved' })).rejects.toThrow(
      `Stopped at "audio sentence": ${NOT_PUBLISHED} Saved: "audio sentence". Not saved: "audio word".`
    )
    expect(db.calls).toEqual(['update sentence', publish('sentence')])
  })

  it.each([
    ['delete', remove],
    ['deleteMany', (id: string) => removeMany([id])],
  ])('deletes the public copy, the row, then the private file, through %s', async (_label, del) => {
    await del('approved')
    await del('word')
    expect(db.calls).toEqual([
      ...[...unpublish('approved'), 'delete approved', deleteTake('approved')],
      ...['delete word', deleteTake('word')],
    ])
  })

  it.each([
    ['delete', remove],
    ['deleteMany', (id: string) => removeMany([id])],
  ])('keeps the recording complete when a step fails, through %s', async (_label, del) => {
    db.failRead = { table: 'audios', status: 401, skip: 0 }
    await expect(del('approved')).rejects.toMatchObject({ status: 401 })
    expect(db.calls).toEqual([])
    db.failRead = null

    db.failCalls = { [removePublic('approved')]: refusal }
    await expect(del('approved')).rejects.toThrow(NOT_ALLOWED)
    expect(db.calls).toEqual([...unpublish('approved'), publish('approved')])

    db.calls = []
    db.failCalls = { 'delete approved': refusal }
    await expect(del('approved')).rejects.toThrow('Something went wrong\nrefused')
    expect(db.calls).toEqual([...unpublish('approved'), 'delete approved', publish('approved')])
    expect(stored()).toContain('approved')
  })

  it('leaves the second recording of a bulk delete complete when its row fails, and names it', async () => {
    db.failCalls = { 'delete said': refusal }
    await expect(removeMany(['approved', 'said'])).rejects.toThrow(
      'Stopped at "audio said": Something went wrong\nrefused\nDeleted: "audio approved". Not deleted: "audio said".'
    )
    expect(db.calls).toEqual([
      ...[...unpublish('approved'), 'delete approved', deleteTake('approved')],
      ...[...unpublish('said'), 'delete said', publish('said')],
    ])
    expect(stored()).toContain('said')
  })

  it('says which private file is left when only that delete fails, and counts the row as deleted', async () => {
    const left = (id: string) =>
      `Deleted, but the private file ${id}.wav is still in the audio-takes bucket. Remove it in the Supabase dashboard.`
    db.failCalls = { [deleteTake('word')]: refusal, [deleteTake('stale')]: refusal }
    await expect(remove('word')).rejects.toThrow(left('word'))
    await expect(removeMany(['stale'])).rejects.toThrow(`${left('stale')} Deleted: "audio stale". Not deleted: none.`)
  })

  it('removes the private file when the row is deleted although its answer was lost', async () => {
    db.failCalls = {
      get 'delete approved'() {
        db.tables.audios = db.tables.audios.filter((row) => row.id !== 'approved')
        return { message: 'Failed to fetch' }
      },
    }
    await expect(remove('approved')).resolves.toMatchObject({ data: { id: 'approved' } })
    expect(db.calls).toEqual([...unpublish('approved'), 'delete approved', deleteTake('approved')])
  })

  it.each([
    ['a reject', () => update('approved', { status: 'rejected' })],
    ['a delete', () => remove('approved')],
  ])('publishes again when the answer to the removal of the public copy is lost in %s', async (_label, run) => {
    db.failCalls = { [removePublic('approved')]: { message: 'Failed to fetch' } }
    await expect(run()).rejects.toThrow(NO_ANSWER)
    expect(db.calls).toEqual([...unpublish('approved'), publish('approved')])
    expect(seen('approved')).toMatchObject({ status: 'approved' })
  })

  it('takes a recording whose only file is public as published, and gives it a private copy', async () => {
    const missing = { message: 'Object not found', statusCode: '404' }
    db.failCalls = { [publish('approved')]: missing }
    await update('approved', {})
    expect(db.calls).toEqual([publish('approved'), keepPrivate('approved')])

    // No file in either bucket.
    db.failCalls = { [publish('approved')]: missing, [keepPrivate('approved')]: missing }
    await expect(update('approved', {})).rejects.toBeInstanceOf(PublishError)
  })
})

describe('a content edit never replaces a change made since the page was opened', () => {
  const example = { kbp: 'lɩm', lexeme_id: 'lɩm' }
  const opened = { id: 'section', title_en: 'Water', title_fr: 'Eau', examples: [example] }
  // The section form adds these empty keys to every example, touched or not.
  const examples = [{ ...example, pronunciation: undefined, note: { en: undefined, fr: undefined } }]
  const save = () =>
    dataProvider.update('lesson_contents', {
      id: 'section',
      data: { ...opened, examples, title_en: 'The water' },
      previousData: opened,
    })

  it('refuses the same field, naming it, and lets a change to another field through', async () => {
    db.tables.lesson_contents = [{ ...opened, title_en: 'Fresh water' }]
    await expect(save()).rejects.toThrow(/^Not saved: someone else changed title en while/)
    expect(baseUpdate).not.toHaveBeenCalled()

    db.tables.lesson_contents = [{ ...opened, title_fr: "L'eau", examples: [{ ...example, en: 'water' }] }]
    await save()
    expect(baseUpdate).toHaveBeenCalledExactlyOnceWith('lesson_contents', {
      id: 'section',
      data: { title_en: 'The water' },
      previousData: opened,
    })
  })

  it('says that the row was deleted', async () => {
    db.tables.lesson_contents = []
    await expect(save()).rejects.toThrow(/deleted by someone else/)
    expect(baseUpdate).not.toHaveBeenCalled()
  })

  // What the comparison ignores (absent keys, empty objects, key order) must never grow to cover these.
  it.each([
    ['a cleared note', { note: { en: 'n' } }, { note: { en: null } }],
    ['an emptied string', { gloss: 'eau' }, { gloss: '' }],
    ['a null that becomes an empty string', { gloss: null }, { gloss: '' }],
    ['a true/false answer', { answer: true }, { answer: false }],
    ['the word order', { words: ['lɩm', 'keɖe'] }, { words: ['keɖe', 'lɩm'] }],
    ['the last option removed', { options: { en: ['a'] } }, { options: { en: [] } }],
    ['an empty item added', { pairs: [{ en: 'a' }] }, { pairs: [{ en: 'a' }, {}] }],
  ])('sends %s inside a JSON column, and reports it as a conflict when someone else did it', async (_label, a, b) => {
    const previousData = { id: 'quiz', data: a }
    const saveData = (data: Row) =>
      dataProvider.update('lesson_activities', { id: 'quiz', data: { id: 'quiz', data }, previousData })
    db.tables.lesson_activities = [previousData]
    await saveData(b)
    expect(baseUpdate.mock.lastCall?.[1].data).toEqual({ data: b })

    baseUpdate.mockClear()
    db.tables.lesson_activities = [{ id: 'quiz', data: b }]
    await expect(saveData({ mine: 1 })).rejects.toThrow(/^Not saved: someone else changed data while/)
    expect(baseUpdate).not.toHaveBeenCalled()
  })

  it.each([
    ['alone', {}],
    ['with another field', { type: 'vowel' }],
  ])('does not report an edited letter id as saved, %s', async (_label, change) => {
    const letter = { id: 'ɖ', type: 'consonant' }
    db.tables.alphabet_letters = [letter]
    const data = { ...letter, ...change, id: 'Ɖ' }
    await expect(
      dataProvider.update('alphabet_letters', { id: 'ɖ', data, previousData: letter })
    ).rejects.toThrow('The ID cannot be changed. Nothing was saved.')
    expect(baseUpdate).not.toHaveBeenCalled()
  })
})

describe('the delete of a lesson that the database refuses', () => {
  const refusal = (code: string, status = 409) =>
    new HttpError('update or delete on table "lessons" violates foreign key constraint', status, { code })
  const deleteLesson = () => dataProvider.delete('lessons', { id: 'l1' })

  beforeEach(() => {
    db.deleteError = refusal('23503')
    db.tables.lesson_contents = [
      { id: 's1', lesson_id: 'l1' },
      { id: 's2', lesson_id: 'other' },
    ]
    db.tables.lesson_activities = [
      { id: 'a1', lesson_id: 'l1' },
      { id: 'a2', lesson_id: 'l1' },
    ]
  })

  it('says how many sections and activities the lesson still has', async () => {
    await expect(deleteLesson()).rejects.toMatchObject({
      message: 'This lesson still has 1 section and 2 activities. Delete them first.',
      status: 409,
    })
  })

  it('says that other content uses the lesson when a count fails', async () => {
    db.failRead = { table: 'lesson_activities', status: 500, skip: 0 }
    await expect(deleteLesson()).rejects.toMatchObject({
      message: 'This lesson is still used by other content. Delete that first.',
      status: 409,
    })
  })

  it('says that other content uses the lesson when it has no section and no activity', async () => {
    db.tables.lesson_contents = [{ id: 's2', lesson_id: 'other' }]
    db.tables.lesson_activities = []
    await expect(deleteLesson()).rejects.toMatchObject({
      message: 'This lesson is still used by other content. Delete that first.',
      status: 409,
    })
  })

  it('says that a delete is not allowed, and keeps the status and the code', async () => {
    db.deleteError = refusal('42501', 403)
    await expect(deleteLesson()).rejects.toMatchObject({ message: NOT_ALLOWED, status: 403, body: { code: '42501' } })
  })
})

describe('the search of the Audios list', () => {
  it('sends the search text as an `or` filter beside the other filters, and no `q`', async () => {
    await dataProvider.getList('audios', { filter: { q: 'kéɖè', status: 'pending' } })
    expect(baseGetList).toHaveBeenCalledWith('audios', {
      filter: {
        status: 'pending',
        'or@': String.raw`(name.ilike."%kéɖè%",kbp_key.ilike."%keɖe%",tags.cs."{\"kéɖè\"}")`,
      },
    })
  })

  it('ignores a stored filter on the old `name` field and a blank search, which no field would explain', async () => {
    await dataProvider.getList('audios', { filter: { name: 'Test tone 1', q: '  ', status: 'pending' } })
    expect(baseGetList).toHaveBeenLastCalledWith('audios', { filter: { status: 'pending' } })
  })
})
