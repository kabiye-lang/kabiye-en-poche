// @vitest-environment jsdom
import type { DataProvider } from 'react-admin'

import { act } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, expect, it, vi } from 'vitest'

// The audio inputs import the client, which needs credentials. No test here makes a query.
vi.mock('@/supabase', () => ({ supabase: {} }))
// The editor imports a style sheet, which Node cannot load.
vi.mock('@uiw/react-md-editor/nohighlight', () => ({ default: () => null }))

const { LessonActivityEdit } = await import('@/resources/lesson-activities/lesson-activity-edit')
const { LessonContentEdit } = await import('@/resources/lesson-contents/lesson-content-edit')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom does not implement scrolling, which react-admin calls on navigation.
window.scrollTo = () => {}

let root: ReturnType<typeof createRoot> | null = null

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const dialog = () => document.querySelector('[role="dialog"]')

async function click(label: string, within: () => ParentNode | null = () => document) {
  const button = await waitFor(
    () => [...(within()?.querySelectorAll('button') ?? [])].find((el) => el.textContent?.trim() === label),
    `the button ${label}`
  )
  await act(async () => button.click())
}

const lesson = { id: 'l1', title_en: 'Greetings' }

it.each([
  {
    page: 'section',
    resource: 'lesson_contents',
    row: { id: 's1', lesson_id: 'l1', title_en: 'Hello', title_fr: 'Bonjour', content_en: 'Text', content_fr: 'Texte' },
    lessonTab: '/lessons/l1/1',
  },
  {
    page: 'activity',
    resource: 'lesson_activities',
    row: { id: 'a1', lesson_id: 'l1', activity_type: 'audio', data: { audio_url: 'https://example.test/a.mp3' } },
    lessonTab: '/lessons/l1/2',
  },
])('deletes the $page only after a question, then opens its lesson tab', async ({ page, resource, row, lessonTab }) => {
  const deleteOne = vi.fn(async () => ({ data: row }))
  const dataProvider = {
    getOne: async () => ({ data: row }),
    getList: async () => ({ data: [lesson], total: 1 }),
    getMany: async () => ({ data: [lesson] }),
    delete: deleteOne,
  }
  const element = (
    <Admin
      dataProvider={dataProvider as unknown as DataProvider}
      queryClient={new QueryClient()}
      store={memoryStore()}
      i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
    >
      <Resource name="lessons" />
      <Resource name="lesson_contents" edit={LessonContentEdit} />
      <Resource name="lesson_activities" edit={LessonActivityEdit} />
    </Admin>
  )
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const editPage = `/${resource}/${row.id}`
  const router = createMemoryRouter([{ path: '*', element }], { initialEntries: [editPage] })
  await act(async () => root?.render(<RouterProvider router={router} />))

  await click('Delete')
  const question = await waitFor(dialog, 'the question')
  expect(question.textContent).toContain(`Delete this ${page}?`)
  expect(question.textContent).toContain('Learners will no longer see it. This cannot be undone.')
  expect(deleteOne).not.toHaveBeenCalled()

  await click('Cancel', dialog)
  await waitFor(() => !dialog(), 'the question to close')
  expect(deleteOne).not.toHaveBeenCalled()
  expect(router.state.location.pathname).toBe(editPage)

  await click('Delete')
  await click('Confirm', dialog)
  await waitFor(() => router.state.location.pathname !== editPage, 'the page to leave')
  expect(deleteOne).toHaveBeenCalledExactlyOnceWith(resource, expect.objectContaining({ id: row.id }))
  expect(router.state.location.pathname).toBe(lessonTab)
})
