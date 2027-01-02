// @vitest-environment jsdom
import type { ComponentType, ReactNode } from 'react'
import type { DataProvider, RaRecord } from 'react-admin'

import { act, lazy } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { checkApproval, uploadAudio, uploadAudioToStorage } = vi.hoisted(() => ({
  checkApproval: vi.fn(),
  uploadAudio: vi.fn(),
  uploadAudioToStorage: vi.fn(),
}))

// Every query finds nothing.
vi.mock('@/supabase', () => {
  const empty = { data: [], error: null, status: 200 }
  const builder: Record<string, unknown> = {}
  for (const method of ['select', 'filter', 'or', 'ilike', 'order', 'limit']) builder[method] = () => builder
  builder.then = (resolve: (value: typeof empty) => unknown) => resolve(empty)
  return {
    supabase: {
      from: () => builder,
      storage: {
        from: () => ({
          createSignedUrl: async (path: string) => ({
            data: { signedUrl: `https://files/${path}` },
            error: null,
          }),
          remove: async () => ({ data: [], error: null }),
        }),
      },
    },
  }
})
vi.mock('@/lib/audio-review', async (importActual) => ({
  ...(await importActual<object>()),
  checkApproval,
}))
// jsdom decodes no audio.
vi.mock('@/lib/audio-trim', () => ({ trimSilence: async () => new Blob(['wav'], { type: 'audio/wav' }) }))
vi.mock('@/lib/audio-upload', async (importActual) => ({
  ...(await importActual<object>()),
  uploadAudio,
  uploadAudioToStorage,
}))

const { AudioCreate } = await import('./audio-create')
const { AudioEdit } = await import('./audio-edit')
const { LexemeLookup } = await import('./lexeme-lookup')
const { AudioPickerModal } = await import('@/components/audio-picker-modal')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom implements none of these.
window.scrollTo = () => {}
window.alert = () => {}
URL.createObjectURL = () => 'blob:recording'

/** A recorder that gives MP4, as Safari's does. */
class Mp4Recorder {
  mimeType = 'audio/mp4'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  start() {}
  stop() {
    this.ondataavailable?.({ data: new Blob(['mp4']) })
    this.onstop?.()
  }
}

const row: RaRecord = {
  id: 'a1',
  name: 'keɖe',
  tags: ['test'],
  description: null,
  kind: 'sentence',
  kbp_text: 'Lɩm keɖe.',
  kbp_key: 'lɩm keɖe',
  lexeme_id: null,
  source: 'native',
  status: 'pending',
  storage_path: 'a1.wav',
}

let root: ReturnType<typeof createRoot> | null = null

beforeEach(() => {
  checkApproval.mockReset().mockResolvedValue(null)
  uploadAudio.mockReset().mockResolvedValue({ id: 'new', storage_path: 'new.m4a' })
  uploadAudioToStorage.mockReset().mockResolvedValue({ storagePath: 'new.m4a', mimeType: 'audio/mp4' })
  vi.stubGlobal('MediaRecorder', Mp4Recorder)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [] }) },
  })
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

async function render(element: ReactNode) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () => root?.render(element))
}

/** The fake implements only the methods these screens call. Returns the update spy. */
async function renderAdmin(path: string, List: ComponentType = () => <p>The list</p>) {
  const update = vi.fn(async (_resource: string, params: { data: RaRecord }) => ({
    data: { ...row, ...params.data },
  }))
  const dataProvider = {
    getOne: async () => ({ data: row }),
    getList: async () => ({ data: [], total: 0 }),
    update,
  }
  await render(
    <MemoryRouter initialEntries={[path]}>
      <Admin
        dataProvider={dataProvider as unknown as DataProvider}
        queryClient={new QueryClient()}
        store={memoryStore()}
        i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
      >
        <Resource name="audios" list={List} create={AudioCreate} edit={AudioEdit} />
      </Admin>
    </MemoryRouter>
  )
  return update
}

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const byText = (selector: string, text: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text)

const button = (text: string) => waitFor(() => byText('button', text), `the ${text} button`)

const placeholder = (text: string) =>
  waitFor(() => document.querySelector<HTMLInputElement>(`input[placeholder^="${text}"]`), `the field "${text}"`)

async function click(element: HTMLElement) {
  await act(async () => element.click())
}

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

async function chooseFile(file: File) {
  const input = await waitFor(() => document.querySelector<HTMLInputElement>('input[type="file"]'), 'the file field')
  Object.defineProperty(input, 'files', { configurable: true, value: [file] })
  await act(async () => input.dispatchEvent(new Event('change', { bubbles: true })))
}

async function recordUntrimmed() {
  const trim = await waitFor(() => document.querySelector<HTMLElement>('input[type="checkbox"]'), 'the trim checkbox')
  await click(trim)
  await click(await button('Start recording'))
  await click(await button('Stop'))
}

async function pressEnter(element: HTMLElement) {
  const event = new KeyboardEvent('keydown', {
    key: 'Enter',
    bubbles: true,
    cancelable: true,
  })
  await act(async () => element.dispatchEvent(event))
  return event
}

describe('the microphone', () => {
  const stop = vi.fn()
  const stream = { getTracks: () => [{ stop }] }
  const leave = () => act(async () => root?.render(null))

  beforeEach(() => stop.mockReset())

  it.each(['/audios/create', '/audios/a1', 'the picker'])(
    'goes off when %s is left during a recording',
    async (page) => {
      navigator.mediaDevices.getUserMedia = async () => stream as unknown as MediaStream
      if (page === 'the picker') {
        await render(<AudioPickerModal open onClose={() => {}} onSelect={() => {}} />)
        await click(await button('Record'))
      } else {
        await renderAdmin(page)
        if (page === '/audios/a1') await click(await button('Record new'))
      }
      await click(await button('Start recording'))
      await button('Stop')
      expect(stop).not.toHaveBeenCalled()
      await leave()
      expect(stop).toHaveBeenCalledOnce()
    }
  )

  it('goes off when the page is left before the browser has given it', async () => {
    let allow = (_stream: MediaStream) => {}
    navigator.mediaDevices.getUserMedia = () => new Promise((resolve) => (allow = resolve))
    await renderAdmin('/audios/create')
    await click(await button('Start recording'))
    await leave()
    await act(async () => allow(stream as unknown as MediaStream))
    expect(stop).toHaveBeenCalledOnce()
  })
})

describe('a double click on a save button', () => {
  it('uploads one file from the create page while the approval check is still running', async () => {
    let approve = (_blocker: null) => {}
    checkApproval.mockReturnValue(new Promise((resolve) => (approve = resolve)))
    await renderAdmin('/audios/create')
    await click(await button('Upload file'))
    await chooseFile(new File(['x'], 'take.wav', { type: 'audio/wav' }))
    await type(await placeholder('Comma-separated tags'), 'test')
    const status = byText('label', 'Status')?.parentElement?.querySelector('select') as HTMLSelectElement
    await act(async () => {
      status.value = 'approved'
      status.dispatchEvent(new Event('change', { bubbles: true }))
    })

    const create = await button('Create')
    // Both clicks land in one render, before React can disable the button.
    await act(async () => {
      create.click()
      create.click()
    })
    expect(checkApproval).toHaveBeenCalled()
    await act(async () => approve(null))
    await waitFor(() => byText('p', 'The list'), 'the list')

    expect(uploadAudio).toHaveBeenCalledTimes(1)
  })

  it('starts no second upload after the save, while the create page is still on screen', async () => {
    // React keeps the create page until the list can render: hold the list back to stay in that moment.
    let showList = () => {}
    const ready = new Promise<void>((resolve) => (showList = resolve))
    const List = lazy(async () => {
      await ready
      return { default: () => <p>The list</p> }
    })
    await renderAdmin('/audios/create', List)
    await click(await button('Upload file'))
    await chooseFile(new File(['x'], 'take.wav', { type: 'audio/wav' }))
    await type(await placeholder('Comma-separated tags'), 'test')
    const create = await button('Create')
    await click(create)
    await waitFor(() => document.body.textContent?.includes('Element created'), 'the notification')
    expect(create.isConnected).toBe(true)
    await click(create)
    await act(async () => showList())
    await waitFor(() => byText('p', 'The list'), 'the list')

    expect(uploadAudio).toHaveBeenCalledTimes(1)
  })
})

describe('a failed upload on the edit page', () => {
  it('says that nothing was saved, and the next click saves', async () => {
    uploadAudioToStorage.mockRejectedValueOnce(new Error('Failed to fetch'))
    const update = await renderAdmin('/audios/a1')
    await click(await button('Upload new'))
    await chooseFile(new File(['x'], 'take.wav', { type: 'audio/wav' }))
    await click(await button('Save'))
    await waitFor(
      () => document.body.textContent?.includes('Nothing was saved. Could not reach the server.'),
      'the error'
    )
    expect(update).not.toHaveBeenCalled()

    await click(await button('Save'))
    await waitFor(() => update.mock.calls.length > 0, 'the update call')
    expect(uploadAudioToStorage).toHaveBeenCalledTimes(2)
    expect(update.mock.calls[0][1].data.storage_path).toBe('new.m4a')
  })

  it('refuses an 11 MB file without a call to storage', async () => {
    const update = await renderAdmin('/audios/a1')
    await click(await button('Upload new'))
    await chooseFile(
      new File([new Uint8Array(11 * 1024 * 1024)], 'take.wav', {
        type: 'audio/wav',
      })
    )
    await click(await button('Save'))
    await waitFor(() => document.body.textContent?.includes('The file is too large: 11.0 MB.'), 'the refusal')

    expect(uploadAudioToStorage).not.toHaveBeenCalled()
    expect(update).not.toHaveBeenCalled()
    await button('Save') // no longer "Uploading…": the editor can choose another file
  })
})

describe('a recording that the trim makes a WAV', () => {
  it('gets a title that says WAV on the edit page', async () => {
    uploadAudioToStorage.mockResolvedValue({ storagePath: 'new.wav', mimeType: 'audio/wav' })
    const update = await renderAdmin('/audios/a1')
    await type(await placeholder('keɖe'), 'keɖe.webm')
    await click(await button('Record new'))
    await click(await button('Start recording'))
    await click(await button('Stop'))
    await click(await button('Save'))
    await waitFor(() => update.mock.calls.length > 0, 'the update call')
    expect(uploadAudioToStorage.mock.calls[0][0].type).toBe('audio/wav')
    expect(update.mock.calls[0][1].data).toMatchObject({ name: 'keɖe.wav', mime_type: 'audio/wav' })
  })
})

describe('a WebM file that the upload converts to WAV', () => {
  it('gets a title that says WAV on the edit page', async () => {
    uploadAudioToStorage.mockResolvedValue({ storagePath: 'new.wav', mimeType: 'audio/wav' })
    const update = await renderAdmin('/audios/a1')
    await type(await placeholder('keɖe'), 'keɖe.webm')
    await click(await button('Upload new'))
    await chooseFile(new File(['x'], 'take.webm', { type: 'audio/webm' }))
    await click(await button('Save'))
    await waitFor(() => update.mock.calls.length > 0, 'the update call')
    expect(update.mock.calls[0][1].data).toMatchObject({ name: 'keɖe.wav', mime_type: 'audio/wav' })
  })
})

describe('an untrimmed MP4 recording is named .m4a', () => {
  it('on the create page', async () => {
    await renderAdmin('/audios/create')
    await recordUntrimmed()
    await type(await placeholder('Audio name'), 'keɖe')
    await type(await placeholder('Comma-separated tags'), 'test')
    await click(await button('Create'))
    await waitFor(() => uploadAudio.mock.calls.length > 0, 'the upload')
    expect(uploadAudio.mock.calls[0][1].name).toBe('keɖe.m4a')
  })

  it('on the edit page', async () => {
    const update = await renderAdmin('/audios/a1')
    await click(await button('Record new'))
    await recordUntrimmed()
    await click(await button('Save'))
    await waitFor(() => update.mock.calls.length > 0, 'the update call')
    // The upload names the file after the bytes of the recording, so it gets no name.
    expect(uploadAudioToStorage.mock.calls).toEqual([[expect.any(Blob)]])
    expect(uploadAudioToStorage.mock.calls[0][0]).toMatchObject({ size: 3, type: 'audio/mp4' })
    expect(update.mock.calls[0][1].data.name).toBe('keɖe')
  })

  it('in the picker', async () => {
    await render(<AudioPickerModal open onClose={() => {}} onSelect={() => {}} />)
    await click(await button('Record'))
    await recordUntrimmed()
    await type(await placeholder('Audio name'), 'keɖe')
    await type(await placeholder('Comma-separated tags'), 'test')
    await click(await button('Upload for review'))
    await waitFor(() => uploadAudio.mock.calls.length > 0, 'the upload')
    expect(uploadAudio.mock.calls[0][1].name).toBe('keɖe.m4a')
  })
})

// jsdom does not submit a form on Enter, so these test the event.
describe('Enter does not submit the form around', () => {
  it('the search field of the picker', async () => {
    await render(<AudioPickerModal open onClose={() => {}} onSelect={() => {}} />)
    expect((await pressEnter(await placeholder('Search by name'))).defaultPrevented).toBe(true)
  })

  it('the dictionary search', async () => {
    await render(<LexemeLookup value={null} onChange={() => {}} />)
    expect((await pressEnter(await placeholder('Search the dictionary'))).defaultPrevented).toBe(true)
  })
})

it('says that a new file is uploading from the click on', async () => {
  uploadAudioToStorage.mockReturnValue(new Promise(() => {}))
  await renderAdmin('/audios/a1')
  await click(await button('Upload new'))
  await chooseFile(new File(['x'], 'take.wav', { type: 'audio/wav' }))
  const save = (await button('Save')) as HTMLButtonElement
  await click(save)

  expect(save.textContent).toBe('Uploading…')
  expect(save.disabled).toBe(true)
})

it('says that the dictionary search runs, then that it found no word', async () => {
  await render(<LexemeLookup value={null} onChange={() => {}} />)
  await type(await placeholder('Search the dictionary'), 'zzz')
  const status = () => document.querySelector('[role="status"]')?.textContent
  expect(status()).toBe('Searching…')
  await waitFor(() => status() === 'No word found', 'the empty result')
})
