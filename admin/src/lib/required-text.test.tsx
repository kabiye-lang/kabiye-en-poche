// @vitest-environment jsdom
import type { ReactElement } from 'react'
import type { DataProvider } from 'react-admin'

import { act } from 'react'
import { Admin, Create, memoryStore, Resource, SimpleForm } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, describe, expect, it, vi } from 'vitest'

// The audio inputs import the client, which needs credentials. No test here makes a query.
vi.mock('@/supabase', () => ({ supabase: {} }))
// The editor imports a style sheet, which Node cannot load. Like the real one, it reports no blur.
vi.mock('@uiw/react-md-editor/nohighlight', () => ({
  default: ({ value, onChange }: { value: string; onChange: (value: string) => void }) => (
    <textarea data-editor value={value} onChange={(event) => onChange(event.target.value)} />
  ),
}))

const { LessonContentCreate } = await import('@/resources/lesson-contents/lesson-content-create')
const { TopicCreate } = await import('@/resources/topics/topic-create')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom does not implement scrolling, which react-admin calls on navigation.
window.scrollTo = () => {}

let root: ReturnType<typeof createRoot> | null = null

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

// The fakes implement only the methods each screen calls.
async function renderAdmin(
  entry: string | { pathname: string; state: object },
  dataProvider: object,
  custom: ReactElement | null = null
) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  const element = (
    <Admin
      dataProvider={dataProvider as DataProvider}
      queryClient={new QueryClient()}
      store={memoryStore()}
      i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
    >
      <Resource name="topics" create={TopicCreate} />
      <Resource name="lessons" />
      <Resource name="lesson_contents" create={LessonContentCreate} />
      {custom}
    </Admin>
  )
  const router = createMemoryRouter([{ path: '*', element }], { initialEntries: [entry] })
  await act(async () => root?.render(<RouterProvider router={router} />))
}

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const field = (selector: string) =>
  waitFor(() => document.querySelector<HTMLInputElement>(selector), `the field ${selector}`)

async function type(input: HTMLInputElement | HTMLTextAreaElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Clicks Save, and waits until the form has stored the row or has refused it. */
async function save(create: ReturnType<typeof vi.fn>) {
  const button = [...document.querySelectorAll('button')].find((el) => el.textContent?.trim() === 'Save')
  await act(async () => button?.click())
  await waitFor(
    () => create.mock.calls.length > 0 || document.body.textContent?.includes('The form is not valid'),
    'a save or a refusal'
  )
}

const newCreate = () => vi.fn(async (_: string, { data }: { data: object }) => ({ data: { ...data, id: 'new' } }))

describe('text that a form requires', () => {
  it('refuses a topic whose name is spaces only', async () => {
    const create = newCreate()
    await renderAdmin('/topics/create', { create })
    const name = await field('input[name="name"]')
    await type(name, '   ')

    await save(create)

    expect(create).not.toHaveBeenCalled()
    expect(name.closest('.MuiFormControl-root')?.textContent).toContain('Required')
  })

  it('refuses a section without its French content, and says so under that field', async () => {
    const lesson = { id: 'l1', title_en: 'Greetings' }
    const create = newCreate()
    await renderAdmin(
      { pathname: '/lesson_contents/create', state: { record: { lesson_id: 'l1' } } },
      {
        getList: async () => ({ data: [lesson], total: 1 }),
        getMany: async () => ({ data: [lesson] }),
        create,
      }
    )
    await waitFor(
      () => document.querySelector<HTMLInputElement>('input[name="lesson_id"]')?.value === 'l1',
      'the lesson'
    )
    await type(await field('input[name="title_en"]'), 'Hello')
    await type(await field('input[name="title_fr"]'), 'Bonjour')
    const [english, french] = document.querySelectorAll<HTMLTextAreaElement>('textarea[data-editor]')
    await type(english, 'Text')

    await save(create)

    expect(create).not.toHaveBeenCalled()
    expect(french.parentElement?.textContent).toContain('Required')
    expect(english.parentElement?.textContent).not.toContain('Required')
  })
})

it('puts a star on the required custom fields', async () => {
  const { RaInput } = await import('@/components/ra-input')
  const { AudioUrlInput } = await import('@/components/inputs/audio-url-input')
  const { requiredText } = await import('@/lib/required-text')
  const { ActivityDataFormInput, validateActivityData } = await import('@/components/inputs/activity-data-form')
  const Fields = () => (
    <Create>
      <SimpleForm defaultValues={{ activity_type: 'audio' }}>
        <RaInput source="name" label="Name" validate={requiredText()} />
        <RaInput source="nickname" label="Nickname" />
        <AudioUrlInput source="audio" label="Audio" validate={requiredText()} />
        <ActivityDataFormInput source="data" label="Data" validate={validateActivityData} />
      </SimpleForm>
    </Create>
  )
  await renderAdmin('/custom/create', {}, <Resource name="custom" create={Fields} />)
  await field('input[name="name"]')

  const labels = [...document.querySelectorAll('label')].map((label) => label.textContent)
  expect(labels).toEqual(expect.arrayContaining(['Name *', 'Nickname', 'Audio *', 'Data *']))
})
