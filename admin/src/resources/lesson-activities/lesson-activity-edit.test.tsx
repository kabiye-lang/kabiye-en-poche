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

const { LessonActivityEdit } = await import('@/resources/lesson-activities/lesson-activity-edit')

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

const activityType = () => document.querySelector<HTMLInputElement>('input[name="activity_type"]')

/** Sets the hidden input of the select, as a choice in its menu does. */
async function choose(value: string) {
  const input = await waitFor(activityType, 'the activity type')
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await waitFor(() => activityType()?.value === value, `the type ${value}`)
}

it('drops the error of an activity type when the editor goes back to a type that is valid', async () => {
  const lesson = { id: 'l1', title_en: 'Greetings' }
  const activity = {
    id: 'a1',
    lesson_id: 'l1',
    activity_type: 'audio',
    position: 0,
    data: { audio_url: 'https://example.test/a.mp3' },
  }
  const update = vi.fn()
  const dataProvider = {
    getOne: async () => ({ data: activity }),
    getList: async () => ({ data: [lesson], total: 1 }),
    getMany: async () => ({ data: [lesson] }),
    update,
  }
  const element = (
    <Admin
      dataProvider={dataProvider as unknown as DataProvider}
      queryClient={new QueryClient()}
      store={memoryStore()}
      i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
    >
      <Resource name="lessons" />
      <Resource name="lesson_activities" edit={LessonActivityEdit} />
    </Admin>
  )
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const router = createMemoryRouter([{ path: '*', element }], { initialEntries: ['/lesson_activities/a1'] })
  await act(async () => root?.render(<RouterProvider router={router} />))
  await waitFor(() => activityType()?.value === 'audio', 'the activity')

  await choose('spell')
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === 'Save')
  await act(async () => button?.click())
  await waitFor(() => document.body.textContent?.includes('The Kabiyè spelling is required'), 'the error')
  expect(update).not.toHaveBeenCalled()

  await choose('audio')
  await act(async () => new Promise((resolve) => setTimeout(resolve, 50)))

  expect(document.body.textContent).not.toContain('The Kabiyè spelling is required')
})
