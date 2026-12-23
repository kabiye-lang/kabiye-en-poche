// @vitest-environment jsdom
import type { DataProvider } from 'react-admin'

import { act } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// The audio create page imports the client. These tests make no query with it.
vi.mock('@/supabase', () => ({ supabase: {} }))

const { UnsavedWorkBlocker } = await import('./unsaved-work-blocker')
const { AudioCreate } = await import('@/resources/audios/audio-create')
const { LessonActivityCreate } = await import('@/resources/lesson-activities/lesson-activity-create')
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
})
