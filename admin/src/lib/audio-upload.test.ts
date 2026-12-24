import { beforeEach, describe, expect, it, vi } from 'vitest'

const getSession = vi.fn()
const upload = vi.fn()

vi.mock('@/supabase', () => ({
  supabase: {
    auth: { getSession: () => getSession() },
    storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), upload }) },
  },
}))

const { assertAudioSize, getExtension, MAX_AUDIO_BYTES, recordingFileName, uploadAudio, uploadAudioToStorage } =
  await import('./audio-upload')

/** A blob with these first bytes, one character for each byte. */
const blobOf = (bytes: string, type = '') => new Blob([Uint8Array.from(bytes, (c) => c.charCodeAt(0))], { type })

const MP4 = '\x00\x00\x00\x1cftypM4A \x00\x00\x00\x00'
const WAV = 'RIFF\x24\x00\x00\x00WAVEfmt '

const UNSUPPORTED = 'This file type is not supported. Use an M4A, MP3, WAV, WebM or OGG file.'
const unsupported: [string, Blob][] = [
  ['FLAC', blobOf('fLaC\x00\x00\x00\x22\x10\x00\x10\x00', 'audio/flac')],
  ['raw AAC', blobOf('\xff\xf1\x50\x80\x02\x1f\xfc\xde\x02\x00\x4c\x61', 'audio/aac')],
  ['UTF-16 text', blobOf('\xff\xfek\x00e\x00', 'audio/mpeg')],
  ['an AVI video (RIFF, not WAVE)', blobOf('RIFF\x24\x00\x00\x00AVI LIST', 'audio/wav')],
  ['an empty file', blobOf('', 'audio/wav')],
]

describe('getExtension', () => {
  it.each([
    ['audio/webm;codecs=opus', 'webm'],
    ['audio/wave', 'wav'],
    ['audio/mp3', 'mp3'],
    ['audio/mp4', 'm4a'],
    ['audio/ogg', 'ogg'],
  ])('maps %s to .%s', (mime, expected) => {
    expect(getExtension(new Blob([], { type: mime }))).toBe(expected)
  })

  it('defaults to webm for an unrecognised MIME type', () => {
    expect(getExtension(new Blob([], { type: 'application/octet-stream' }))).toBe('webm')
  })
})

describe('recordingFileName', () => {
  const mp4 = new Blob([], { type: 'audio/mp4' })

  it.each([
    ['keɖe', mp4, 'keɖe.m4a'],
    ['take.wav', mp4, 'take.m4a'],
    [' take ', new Blob([], { type: 'audio/webm;codecs=opus' }), 'take.webm'],
    ['take', new Blob([], { type: 'audio/wav' }), 'take.wav'],
  ])('names %j after the bytes it holds', (name, blob, expected) => {
    expect(recordingFileName(name, blob)).toBe(expected)
  })

  it('makes a name when there is none', () => {
    expect(recordingFileName(' ', mp4)).toMatch(/^audio-\d+\.m4a$/)
  })
})

describe('assertAudioSize', () => {
  it('accepts the limit itself and refuses one byte more', () => {
    expect(() => assertAudioSize(new Blob([new Uint8Array(MAX_AUDIO_BYTES)]))).not.toThrow()
    expect(() => assertAudioSize(new Blob([new Uint8Array(MAX_AUDIO_BYTES + 1)]))).toThrow(
      'The file is too large: 10.0 MB. The limit is 10 MB. Nothing was saved.'
    )
  })
})

describe('uploadAudio', () => {
  beforeEach(() => {
    getSession.mockReset()
    vi.stubGlobal('fetch', vi.fn())
  })

  it('refuses to upload without a session rather than sending an unauthenticated request', async () => {
    getSession.mockResolvedValue({ data: { session: null } })
    await expect(uploadAudio(new Blob([]), { name: 'a', tags: [] })).rejects.toThrow('Not authenticated')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('sends the access token and joins tags into one field', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ id: '1' }) } as Response)

    await uploadAudio(blobOf(WAV), { name: 'clip.wav', tags: ['a', 'b'] })

    const [, init] = vi.mocked(fetch).mock.calls[0]
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tok')
    const body = init?.body as FormData
    expect(body.get('tags')).toBe('a, b')
    expect(body.get('name')).toBe('clip.wav')
    expect(body.get('description')).toBeNull()
  })

  it('prefers the server error field, then details, then a generic message', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })

    const cases: [Record<string, string>, string][] = [
      [{ error: 'too large', details: 'ignored' }, 'too large'],
      [{ details: 'bad codec' }, 'bad codec'],
      [{}, 'Upload failed'],
    ]
    for (const [payload, expected] of cases) {
      vi.mocked(fetch).mockResolvedValue({ ok: false, json: async () => payload } as Response)
      await expect(uploadAudio(blobOf(WAV), { name: 'a', tags: [] })).rejects.toThrow(expected)
    }
  })

  it('falls back to the status text when the error body is not JSON', async () => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    vi.mocked(fetch).mockResolvedValue({
      ok: false,
      statusText: 'Bad Gateway',
      json: async () => {
        throw new SyntaxError('not json')
      },
    } as unknown as Response)

    await expect(uploadAudio(blobOf(WAV), { name: 'a', tags: [] })).rejects.toThrow('Bad Gateway')
  })

  it.each(['keɖe', 'keɖe.webm'])('names an .m4a file after its bytes when the title is %s', async (name) => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    vi.mocked(fetch).mockResolvedValue({ ok: true, json: async () => ({ id: '1' }) } as Response)

    await uploadAudio(blobOf(MP4, 'audio/x-m4a'), { name, tags: ['a'] })

    const body = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
    const file = body.get('audio') as File
    expect(file.name).toBe('audio.m4a')
    expect(file.type).toBe('audio/mp4')
    expect(body.get('name')).toBe(name)
  })

  it.each(unsupported)('refuses %s and sends nothing', async (_what, blob) => {
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    await expect(uploadAudio(blob, { name: 'clip.wav', tags: ['a'] })).rejects.toThrow(UNSUPPORTED)
    expect(fetch).not.toHaveBeenCalled()
  })
})

describe('uploadAudioToStorage', () => {
  beforeEach(() => {
    upload.mockReset().mockResolvedValue({ error: null })
  })

  it.each([
    ['MP4 as audio/x-m4a', blobOf(MP4, 'audio/x-m4a'), 'm4a', 'audio/mp4'],
    ['MP4 as video/webm', blobOf(MP4, 'video/webm'), 'm4a', 'audio/mp4'],
    ['WebM', blobOf('\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\xf7\x81', 'video/webm'), 'webm', 'audio/webm'],
    ['WAV', blobOf(WAV), 'wav', 'audio/wav'],
    ['Ogg', blobOf('OggS\x00\x02\x00\x00\x00\x00\x00\x00', 'application/ogg'), 'ogg', 'audio/ogg'],
    ['MP3 with an ID3 tag', blobOf('ID3\x04\x00\x00\x00\x00\x00\x23TS'), 'mp3', 'audio/mpeg'],
    ['MP3 without a tag', blobOf('\xff\xfb\x90\x64\x00\x0f\xf0\x00\x00\x69\x00\x00'), 'mp3', 'audio/mpeg'],
    ['MP3 of 22 kHz without a tag', blobOf('\xff\xf3\x40\xc4\x00\x14\x60\x6e\x78\x1f\x58\x18'), 'mp3', 'audio/mpeg'],
  ])('stores %s by its bytes', async (_what, blob, extension, type) => {
    const { storagePath, mimeType } = await uploadAudioToStorage(blob)

    const [path, sent] = upload.mock.calls[0]
    expect(path).toMatch(new RegExp(`\\.${extension}$`))
    expect(storagePath).toBe(path)
    expect(sent.type).toBe(type)
    expect(sent.size).toBe(blob.size)
    expect(mimeType).toBe(type)
  })

  it.each(unsupported)('refuses %s and stores nothing', async (_what, blob) => {
    await expect(uploadAudioToStorage(blob)).rejects.toThrow(UNSUPPORTED)
    expect(upload).not.toHaveBeenCalled()
  })
})
