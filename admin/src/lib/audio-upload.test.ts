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
const { trimSilence } = await import('./audio-trim')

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
    ['WAV', blobOf(WAV), 'wav', 'audio/wav'],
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

describe('a recording that an iPhone cannot play', () => {
  const box = (type: string, content = '') => `\x00\x00\x00${String.fromCharCode(8 + content.length)}${type}${content}`
  const WEBM = '\x1a\x45\xdf\xa3\x9f\x42\x86\x81\x01\x42\xf7\x81'
  const unplayable: [string, Blob][] = [
    ['WebM', blobOf(WEBM, 'video/webm')],
    ['Ogg', blobOf('OggS\x00\x02\x00\x00\x00\x00\x00\x00', 'application/ogg')],
    ['MP4 with Opus', blobOf(box('ftyp', 'isom') + box('mdat', 'x') + box('moov', box('dOps')), 'audio/mp4')],
  ]
  /** The browser decodes every file to this many stereo samples: 1 on the left, 0 on the right. */
  let samples: number
  /** The duration that the player finds, in seconds. */
  let duration: number
  const decodeAudioData = vi.fn()

  beforeEach(() => {
    samples = 4
    duration = 1
    // As in Chrome with a recording of MediaRecorder: no duration before a jump to the end.
    vi.stubGlobal(
      'Audio',
      class extends EventTarget {
        duration = Infinity
        set src(_url: string) {
          queueMicrotask(() => this.dispatchEvent(new Event('loadedmetadata')))
        }
        set currentTime(_seconds: number) {
          this.duration = duration
          queueMicrotask(() => this.dispatchEvent(new Event('durationchange')))
        }
      }
    )
    decodeAudioData.mockReset().mockImplementation(async () => ({
      numberOfChannels: 2,
      sampleRate: 48_000,
      length: samples,
      getChannelData: (channel: number) => new Float32Array(samples).fill(channel === 0 ? 1 : 0),
    }))
    vi.stubGlobal(
      'OfflineAudioContext',
      class {
        decodeAudioData = decodeAudioData
      }
    )
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ id: '1' }) }))
    getSession.mockResolvedValue({ data: { session: { access_token: 'tok' } } })
    upload.mockReset().mockResolvedValue({ error: null })
  })

  it.each(unplayable)('%s is stored as a mono WAV', async (_what, blob) => {
    const { storagePath, mimeType } = await uploadAudioToStorage(blob)

    const sent: Blob = upload.mock.calls[0][1]
    expect(storagePath).toMatch(/\.wav$/)
    expect([mimeType, sent.type]).toEqual(['audio/wav', 'audio/wav'])
    const wav = new DataView(await sent.arrayBuffer())
    const [channels, rate, dataLength] = [wav.getUint16(22, true), wav.getUint32(24, true), wav.getUint32(40, true)]
    expect([channels, rate, dataLength, wav.byteLength]).toEqual([1, 48_000, 8, 52])
    expect(wav.getInt16(44, true)).toBe(0x3fff)
  })

  it.each(unplayable)('%s is sent to the function as a WAV, and its title says so', async (_what, blob) => {
    await uploadAudio(blob, { name: 'keɖe.webm', tags: ['a'] })

    const body = vi.mocked(fetch).mock.calls[0][1]?.body as FormData
    expect(body.get('audio')).toMatchObject({ name: 'audio.wav', type: 'audio/wav' })
    expect(body.get('name')).toBe('keɖe.wav')
  })

  it.each([
    ['is too large as a WAV', () => (samples = MAX_AUDIO_BYTES / 2), 'Record at most 1 min 45 s'],
    [
      'cannot be decoded',
      () => decodeAudioData.mockRejectedValue(new DOMException('no', 'EncodingError')),
      'This browser cannot read this audio file.',
    ],
  ])('is refused, and nothing is sent, when it %s', async (_when, arrange, message) => {
    arrange()
    await expect(uploadAudioToStorage(blobOf(WEBM))).rejects.toThrow(message)
    await expect(uploadAudio(blobOf(WEBM), { name: 'keɖe', tags: ['a'] })).rejects.toThrow(message)
    expect(upload).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
  })

  it.each([
    ['the upload', uploadAudioToStorage],
    ['the trim', trimSilence],
  ])('is refused by %s before it is decoded when it lasts an hour', async (_what, run) => {
    duration = 3600
    await expect(run(blobOf(WEBM))).rejects.toThrow('which takes 329.6 MB, and the limit is 10 MB. Nothing was saved.')
    expect(decodeAudioData).not.toHaveBeenCalled()
  })

  it('gives the same sentence when the trim cannot decode it', async () => {
    decodeAudioData.mockRejectedValue(new DOMException('no', 'EncodingError'))
    await expect(trimSilence(blobOf(WEBM))).rejects.toThrow('This browser cannot read this audio file.')
  })
})
