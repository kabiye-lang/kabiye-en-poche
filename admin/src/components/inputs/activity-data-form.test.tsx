// @vitest-environment jsdom
import type { DataProvider, RaRecord } from 'react-admin'

import { act } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { correctIndex } from '../../../../mobile/src/utils/activity-answer'

// The form imports the Supabase client, which needs environment variables.
vi.mock('@/supabase', () => ({ supabase: {} }))

const { LessonActivityCreate } = await import('@/resources/lesson-activities/lesson-activity-create')
const { LessonActivityEdit } = await import('@/resources/lesson-activities/lesson-activity-edit')
const { LessonEdit } = await import('@/resources/lessons/lesson-edit')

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
async function renderAdmin(path: string, dataProvider: object) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root?.render(
      <MemoryRouter initialEntries={[path]}>
        <Admin
          dataProvider={dataProvider as DataProvider}
          queryClient={new QueryClient()}
          store={memoryStore()}
          i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
        >
          <Resource name="lesson_activities" create={LessonActivityCreate} edit={LessonActivityEdit} />
          <Resource name="lessons" edit={LessonEdit} />
        </Admin>
      </MemoryRouter>
    )
  )
}

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const byText = (selector: string, text: string, scope: ParentNode = document) =>
  [...scope.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.trim() === text)

async function click(element: HTMLElement) {
  await act(async () => element.click())
}

async function type(input: HTMLInputElement, value: string) {
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

const lesson = { id: 'l1', title_en: 'Lesson', title_fr: 'Leçon', unit_id: 'u1' }

const answerInput = (language: string) =>
  byText('label', `Correct answer (${language})`)?.parentElement?.querySelector('input') as HTMLInputElement

async function choose(source: string, choice: string) {
  const select = document.querySelector(`input[name="${source}"]`)?.parentElement?.querySelector('[role="combobox"]')
  await act(async () => select?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 })))
  await click(await waitFor(() => byText('[role="option"]', choice), `the choice ${choice}`))
}

const optionList = (language: string) =>
  byText('label', `Options (${language})`)?.parentElement?.parentElement as HTMLElement

async function addOption(language: string, value: string) {
  await click(byText('button', '+ Add', optionList(language)) as HTMLElement)
  const inputs = optionList(language).querySelectorAll('input')
  await type(inputs[inputs.length - 1], value)
}

describe('multiple-choice edit form', () => {
  async function openActivity(data: object, activity_type = 'multiple_choice') {
    const row = { id: 'm1', lesson_id: 'l1', activity_type, position: 1, data }
    const update = vi.fn(async (_resource: string, params: { data: RaRecord }) => ({
      data: { ...row, ...params.data },
    }))
    await renderAdmin('/lesson_activities/m1', {
      getOne: async (resource: string) => ({ data: resource === 'lessons' ? lesson : row }),
      getMany: async () => ({ data: [lesson] }),
      getList: async () => ({ data: [lesson], total: 1 }),
      getManyReference: async () => ({ data: [], total: 0 }),
      update,
    })
    await waitFor(() => byText('button', 'Save'), 'the edit form')
    return update
  }

  async function save(update: Awaited<ReturnType<typeof openActivity>>) {
    await click(byText('button', 'Save') as HTMLElement)
    await waitFor(() => update.mock.calls.length > 0, 'the update call')
    return update.mock.calls[0][1].data
  }

  it('shows a plain text answer and keeps it a text when another field is saved', async () => {
    const update = await openActivity({ options: { kbp: ['keɖe', 'kabɩyɛ'] }, correct_answer: 'kabɩyɛ' })
    expect.soft(answerInput('Kabiyè').value).toBe('kabɩyɛ')

    await type(document.querySelector('input[name="position"]') as HTMLInputElement, '4')
    const saved = await save(update)
    expect(saved.position).toBe(4)
    expect(saved.data.correct_answer).toBe('kabɩyɛ')
  })

  it('writes an object by language when the answer changes', async () => {
    const options = { en: ['one', 'two'], fr: ['un', 'deux'] }
    const update = await openActivity({ options, correct_answer: 'one' })
    expect.soft(answerInput('FR').value).toBe('un')

    await type(answerInput('EN'), 'two')
    await type(answerInput('FR'), 'deux')
    const saved = await save(update)
    expect(saved.data.correct_answer).toEqual({ en: 'two', fr: 'deux' })
  })

  it('refuses an answer that is no option', async () => {
    const update = await openActivity({ options: { en: ['one', 'two'] }, correct_answer: { en: 'three' } })
    // Save is disabled until something changes.
    await type(document.querySelector('input[name="position"]') as HTMLInputElement, '4')
    await click(byText('button', 'Save') as HTMLElement)
    await waitFor(
      () => update.mock.calls.length > 0 || document.body.textContent?.includes('The form is not valid'),
      'the refusal or the update call'
    )
    expect(update).not.toHaveBeenCalled()
  })

  it('saves the answer the editor sees when a listen-and-choose activity becomes multiple choice', async () => {
    const data = { audio_url: 'a.mp3', options: ['keɖe', 'kabɩyɛ'], correct_answer: 'kabɩyɛ' }
    const update = await openActivity(data, 'listen_choose')
    await choose('activity_type', 'Multiple Choice')
    await addOption('Kabiyè', 'keɖe')
    await addOption('Kabiyè', 'kabɩyɛ')
    expect(answerInput('Kabiyè').value).toBe('kabɩyɛ')

    const saved = await save(update)
    // The learner's app must mark that same option as the right one.
    expect(saved.data.options.kbp[correctIndex(saved.data, 'kbp')]).toBe('kabɩyɛ')
  })
})

describe('multiple-choice create form', () => {
  it('creates an activity from an empty form', async () => {
    const create = vi.fn(async (_resource: string, params: { data: object }) => ({
      data: { id: 'm2', ...params.data },
    }))
    await renderAdmin('/lesson_activities/create', {
      getOne: async () => ({ data: lesson }),
      getMany: async () => ({ data: [lesson] }),
      getList: async () => ({ data: [lesson], total: 1 }),
      getManyReference: async () => ({ data: [], total: 0 }),
      create,
    })
    await waitFor(() => document.querySelector('input[name="lesson_id"]'), 'the create form')
    await choose('lesson_id', 'Lesson')
    await choose('activity_type', 'Multiple Choice')
    await type(answerInput('Kabiyè'), 'kabɩyɛ')
    await addOption('Kabiyè', 'keɖe')
    await addOption('Kabiyè', 'kabɩyɛ')
    await click(byText('button', 'Save') as HTMLElement)
    await waitFor(() => create.mock.calls.length > 0, 'the create call')
    expect(create.mock.calls[0][1].data).toMatchObject({
      activity_type: 'multiple_choice',
      data: { options: { kbp: ['keɖe', 'kabɩyɛ'] }, correct_answer: { kbp: 'kabɩyɛ' } },
    })
  })
})

describe('lesson page', () => {
  it('asks for the contents and the activities in the order of position', async () => {
    const getManyReference = vi.fn(async (_resource: string, _params: { sort: object }) => ({ data: [], total: 0 }))
    const dataProvider = {
      getOne: async () => ({ data: lesson }),
      getMany: async () => ({ data: [{ id: 'u1', title_en: 'Unit' }] }),
      getList: async () => ({ data: [{ id: 'u1', title_en: 'Unit' }], total: 1 }),
      getManyReference,
    }
    await renderAdmin('/lessons/l1/2', dataProvider)

    for (const resource of ['lesson_contents', 'lesson_activities']) {
      const call = await waitFor(() => getManyReference.mock.calls.find(([name]) => name === resource), resource)
      expect(call[1].sort).toEqual({ field: 'position', order: 'ASC' })
    }
  })
})
