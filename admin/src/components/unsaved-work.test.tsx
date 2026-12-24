// @vitest-environment jsdom
import type { DataProvider } from 'react-admin'

import { act } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'

import { onlineManager, QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The audio picker lists the recordings when it opens: it finds none. Nothing else makes a query.
vi.mock('@/supabase', () => {
  const query = {
    select: () => query,
    filter: () => query,
    order: () => query,
    limit: () => query,
    then: (resolve: (result: object) => void) => resolve({ data: [], error: null }),
  }
  return { supabase: { from: () => query } }
})
// The editor imports a style sheet, which Node cannot load. No test here types in it.
vi.mock('@/components/inputs/markdown-input', () => ({
  MarkdownInput: () => null,
}))

const { UnsavedWorkBlocker } = await import('./unsaved-work-blocker')
const { AudioCreate } = await import('@/resources/audios/audio-create')
const { LessonActivityCreate } = await import('@/resources/lesson-activities/lesson-activity-create')
const { LessonContentCreate } = await import('@/resources/lesson-contents/lesson-content-create')
const { LessonContentEdit } = await import('@/resources/lesson-contents/lesson-content-edit')
const { TopicEdit } = await import('@/resources/topics/topic-edit')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom does not implement scrolling, which react-admin calls on navigation.
window.scrollTo = () => {}

let root: ReturnType<typeof createRoot> | null = null
const confirm = vi.fn<(message?: string) => boolean>()

beforeEach(() => {
  confirm.mockReset().mockReturnValue(false)
  vi.stubGlobal('confirm', confirm)
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
  onlineManager.setOnline(true)
  vi.unstubAllGlobals()
})

// The fakes implement only the methods each screen calls.
async function renderAdmin(entry: string | { pathname: string; state: object }, dataProvider: object) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const element = (
    <>
      <UnsavedWorkBlocker />
      <Admin
        dataProvider={dataProvider as DataProvider}
        queryClient={new QueryClient()}
        store={memoryStore()}
        i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
      >
        <Resource name="units" list={() => <p>The units</p>} />
        <Resource name="topics" list={() => <p>The topics</p>} edit={TopicEdit} />
        <Resource name="audios" create={AudioCreate} />
        <Resource name="lessons" />
        <Resource name="lesson_activities" create={LessonActivityCreate} />
        <Resource name="lesson_contents" create={LessonContentCreate} edit={LessonContentEdit} />
      </Admin>
    </>
  )
  const router = createMemoryRouter([{ path: '*', element }], { initialEntries: [entry] })
  await act(async () => root?.render(<RouterProvider router={router} />))
  return router
}

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)))

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await settle()
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const byText = (selector: string, text: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text)

const field = (selector: string) =>
  waitFor(() => document.querySelector<HTMLInputElement>(selector), `the field ${selector}`)

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const click = async (selector: string, text: string) => {
  const button = await waitFor(() => byText(selector, text), `the button ${text}`)
  await act(async () => button.click())
}

/** Makes a recording in the audio picker of the first example, and closes the picker. */
async function recordInPicker() {
  class FakeRecorder {
    mimeType = 'audio/webm'
    ondataavailable: ((event: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    start() {}
    stop() {
      this.ondataavailable?.({ data: new Blob(['take']) })
      this.onstop?.()
    }
  }
  vi.stubGlobal('MediaRecorder', FakeRecorder)
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: async () => ({ getTracks: () => [] }) },
  })
  URL.createObjectURL = () => 'blob:take'
  await click('button', 'Pick audio')
  await click('button', 'Record')
  await click('button', 'Start recording')
  await click('button', 'Stop')
  await waitFor(() => document.querySelector('audio[src="blob:take"]'), 'the recording')
  await click('button', '×')
}

const lesson = { id: 'l1', title_en: 'Greetings' }
const section = {
  lesson_id: 'l1',
  title_en: 'Hello',
  title_fr: 'Bonjour',
  position: 1,
  kind: 'prose',
  content_en: 'Text',
  content_fr: 'Texte',
  examples: [{ en: 'Hello' }],
}
const lessonLists = {
  getList: async () => ({ data: [lesson], total: 1 }),
  getMany: async () => ({ data: [lesson] }),
}

/** Leaves for the units, until the page has asked or has left. */
async function goToUnits(router: ReturnType<typeof createMemoryRouter>) {
  await act(async () => router.navigate('/units'))
  await waitFor(() => confirm.mock.calls.length > 0 || byText('p', 'The units'), 'a question or the units')
  await settle()
}

describe('leaving a page with unsaved work', () => {
  it('asks after a save that the server refused, and "no" keeps the typed text', async () => {
    const update = vi.fn(async () => {
      throw new Error('Refused by the server')
    })
    const router = await renderAdmin('/topics/t1', {
      getOne: async () => ({ data: { id: 't1', name: 'Greetings' } }),
      update,
    })
    const name = await field('input[name="name"]')
    await waitFor(() => name.value === 'Greetings', 'the record')
    await type(name, 'Greetings and thanks')
    await act(async () => byText('button', 'Save')?.click())
    await waitFor(() => document.body.textContent?.includes('Refused by the server'), 'the refusal')

    await goToUnits(router)

    expect(update).toHaveBeenCalledTimes(1)
    expect(confirm).toHaveBeenCalledTimes(1)
    expect(router.state.location.pathname).toBe('/topics/t1')
    expect((await field('input[name="name"]')).value).toBe('Greetings and thanks')
  })

  it('asks when a name was typed on the audio create page', async () => {
    const router = await renderAdmin('/audios/create', {})
    await type(await field('input[placeholder="Audio name"]'), 'A new take')

    await goToUnits(router)

    expect(confirm).toHaveBeenCalledTimes(1)
    expect((await field('input[placeholder="Audio name"]')).value).toBe('A new take')
  })

  it('asks nothing after a delete, although the form was changed', async () => {
    const router = await renderAdmin('/topics/t1', {
      getOne: async () => ({ data: { id: 't1', name: 'Greetings' } }),
      delete: async () => ({ data: { id: 't1' } }),
    })
    const name = await field('input[name="name"]')
    await waitFor(() => name.value === 'Greetings', 'the record')
    await type(name, 'Greetings and thanks')
    await act(async () => (await waitFor(() => byText('button', 'Delete'), 'the Delete button')).click())
    await act(async () => (await waitFor(() => byText('button', 'Confirm'), 'the confirm dialog')).click())
    await waitFor(() => confirm.mock.calls.length > 0 || byText('p', 'The topics'), 'a question or the topics')

    expect(confirm).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/topics')
  })

  it('asks nothing after a section is deleted, although its text was changed', async () => {
    const router = await renderAdmin('/lesson_contents/s1', {
      ...lessonLists,
      getOne: async (resource: string) => ({ data: resource === 'lessons' ? lesson : { id: 's1', ...section } }),
      delete: async () => ({ data: { id: 's1' } }),
    })
    const title = await field('input[name="title_fr"]')
    await waitFor(() => title.value === 'Bonjour', 'the record')
    await type(title, 'Salut')
    await click('button', 'Delete')
    await click('button', 'Confirm')
    await waitFor(
      () => confirm.mock.calls.length > 0 || router.state.location.pathname !== '/lesson_contents/s1',
      'a question or the lesson'
    )

    expect(confirm).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/lessons/l1/1')
  })

  it('asks nothing on an untouched activity opened from its lesson', async () => {
    const lesson = { id: 'l1', title_en: 'Greetings' }
    const router = await renderAdmin(
      { pathname: '/lesson_activities/create', state: { record: { lesson_id: 'l1' } } },
      {
        getList: async () => ({ data: [lesson], total: 1 }),
        getMany: async () => ({ data: [lesson] }),
      }
    )
    await waitFor(() => document.querySelector<HTMLInputElement>('input[name="lesson_id"]')?.value === 'l1', 'the lesson')

    await goToUnits(router)

    expect(confirm).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/units')
  })

  it('lets nobody type while a save is running, and unlocks the form when the save is refused', async () => {
    let refuse = () => {}
    await renderAdmin('/topics/t1', {
      getOne: async () => ({ data: { id: 't1', name: 'Greetings' } }),
      update: () =>
        new Promise((_, reject) => {
          refuse = () => reject(new Error('Refused by the server'))
        }),
    })
    const name = await field('input[name="name"]')
    await waitFor(() => name.value === 'Greetings', 'the record')
    await type(name, 'First')
    name.focus()
    await click('button', 'Save')
    await settle()

    const form = name.closest('form')
    expect(form?.hasAttribute('inert')).toBe(true)
    expect(document.activeElement).not.toBe(name)

    await act(async () => refuse())
    await waitFor(() => document.body.textContent?.includes('Refused by the server'), 'the refusal')
    await settle()
    expect(form?.hasAttribute('inert')).toBe(false)
    expect(document.activeElement).toBe(name)
  })

  it('asks when a section is saved while a recording waits in its picker', async () => {
    const update = vi.fn(async (_: string, { data }: { data: object }) => ({ data: { ...data, id: 's1' } }))
    const router = await renderAdmin('/lesson_contents/s1', {
      ...lessonLists,
      getOne: async (resource: string) => ({
        data: resource === 'lessons' ? lesson : { id: 's1', ...section },
      }),
      update,
    })
    const title = await field('input[name="title_fr"]')
    await waitFor(() => title.value === 'Bonjour', 'the record')
    await recordInPicker()
    await type(title, 'Salut')
    await click('button', 'Save')
    await waitFor(
      () => confirm.mock.calls.length > 0 || router.state.location.pathname !== '/lesson_contents/s1',
      'a question or the lesson'
    )

    await settle()

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(update).not.toHaveBeenCalled()
  })

  it('stores nothing after "no" to a recording in its picker, and the new section once after "yes"', async () => {
    const create = vi.fn(async (_: string, { data }: { data: object }) => ({
      data: { ...data, id: 's2' },
    }))
    const router = await renderAdmin(
      { pathname: '/lesson_contents/create', state: { record: section } },
      { ...lessonLists, create }
    )
    const title = await field('input[name="title_fr"]')
    await waitFor(() => title.value === 'Bonjour', 'the prefilled section')
    await recordInPicker()
    await type(title, 'Salut')
    await click('button', 'Save')
    await waitFor(() => confirm.mock.calls.length > 0, 'the question about the recording')
    await settle()
    expect(create).not.toHaveBeenCalled()

    confirm.mockReturnValue(true)
    await click('button', 'Save')
    await waitFor(() => router.state.location.pathname === '/lessons/l1', 'the lesson')

    expect(create).toHaveBeenCalledTimes(1)
    expect(confirm).toHaveBeenCalledTimes(2)
  })

  it('asks nothing after a save that succeeds', async () => {
    const create = vi.fn(async (_: string, { data }: { data: object }) => ({ data: { ...data, id: 's2' } }))
    const router = await renderAdmin(
      { pathname: '/lesson_contents/create', state: { record: section } },
      { ...lessonLists, create }
    )
    const title = await field('input[name="title_fr"]')
    await waitFor(() => title.value === 'Bonjour', 'the prefilled section')
    await type(title, 'Salut')
    await click('button', 'Save')
    await waitFor(() => confirm.mock.calls.length > 0 || router.state.location.pathname === '/lessons/l1', 'the lesson')

    expect(create).toHaveBeenCalledTimes(1)
    expect(confirm).not.toHaveBeenCalled()
    expect(router.state.location.pathname).toBe('/lessons/l1')
  })

  it('lets a save that waited offline finish without touching the work of the next page', async () => {
    const update = vi.fn(async () => ({ data: { id: 't1', name: 'Thanks' } }))
    const router = await renderAdmin('/topics/t1', {
      getOne: async () => ({ data: { id: 't1', name: 'Greetings' } }),
      update,
    })
    const name = await field('input[name="name"]')
    await waitFor(() => name.value === 'Greetings', 'the record')
    await type(name, 'Thanks')
    onlineManager.setOnline(false)
    await click('button', 'Save')
    await settle()
    confirm.mockReturnValue(true)
    await act(async () => router.navigate('/audios/create'))
    await type(await field('input[placeholder="Audio name"]'), 'A new take')
    expect(update).not.toHaveBeenCalled()

    confirm.mockClear()
    confirm.mockReturnValue(false)
    await act(async () => onlineManager.setOnline(true))
    await waitFor(() => confirm.mock.calls.length > 0, 'a question')
    await settle()

    // The one question is about leaving the new page: the late save redirects to its list.
    expect(update).toHaveBeenCalledTimes(1)
    expect(confirm.mock.calls).toEqual([[expect.stringContaining('Leave this page')]])
    expect(router.state.location.pathname).toBe('/audios/create')
    expect((await field('input[placeholder="Audio name"]')).value).toBe('A new take')
  })
})
