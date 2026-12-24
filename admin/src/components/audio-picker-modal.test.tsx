// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type Answer = { data: object[] | null; error: { message: string } | null }

// Each search stays open until the test answers it: `searches` holds them in the order sent.
const searches = vi.hoisted(() => [] as { filter: string; answer: (result: object) => void }[])

vi.mock('@/supabase', () => ({
  supabase: {
    from: () => {
      let filter = ''
      const query = {
        select: () => query,
        filter: () => query,
        order: () => query,
        limit: () => query,
        or: (text: string) => {
          filter = text
          return query
        },
        then: (resolve: (result: object) => void) => searches.push({ filter, answer: resolve }),
      }
      return query
    },
    storage: { from: () => ({ getPublicUrl: (path: string) => ({ data: { publicUrl: `https://files/${path}` } }) }) },
  },
}))

const { AudioPickerModal } = await import('./audio-picker-modal')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: ReturnType<typeof createRoot> | null = null

beforeEach(async () => {
  searches.length = 0
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () => root?.render(<AudioPickerModal open onClose={() => {}} onSelect={() => {}} />))
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
})

async function type(value: string) {
  const input = document.querySelector<HTMLInputElement>('input[placeholder="Search by name..."]')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, value)
    input.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** Waits for the search number `count`, whose filter holds `term`. */
async function sent(count: number, term: string) {
  for (let i = 0; i < 200 && searches.length < count; i++) {
    await act(async () => new Promise((resolve) => setTimeout(resolve, 10)))
  }
  expect(searches).toHaveLength(count)
  expect(searches[count - 1].filter).toContain(term)
  return searches[count - 1]
}

const answer = (search: { answer: (result: object) => void }, result: Answer) => act(async () => search.answer(result))

const found = (name: string): Answer => ({
  data: [{ id: name, storage_path: `${name}.wav`, name, description: null, tags: [] }],
  error: null,
})

describe('the search of the audio picker', () => {
  it('keeps the newer result when the answer to an older search arrives late', async () => {
    await type('older')
    const older = await sent(1, 'older')
    await type('newer')
    await answer(await sent(2, 'newer'), found('newer recording'))
    await answer(older, found('older recording'))
    expect(document.body.textContent).toContain('newer recording')
    expect(document.body.textContent).not.toContain('older recording')
  })

  it('says that a search failed, not that it found nothing, and runs it again on Search', async () => {
    vi.spyOn(console, 'error').mockImplementationOnce(() => {})
    await type('tone')
    await answer(await sent(1, 'tone'), { data: null, error: { message: 'failed to parse logic tree' } })
    expect(document.querySelector('[role="alert"]')?.textContent).toContain('Could not search the recordings')
    expect(document.body.textContent).not.toContain('No approved native audios found')

    // The first Search button is the tab, the second one runs the search.
    const [, search] = [...document.querySelectorAll('button')].filter((button) => button.textContent === 'Search')
    await act(async () => search.click())
    await answer(await sent(2, 'tone'), found('tone recording'))
    expect(document.querySelector('[role="alert"]')).toBeNull()
    expect(document.body.textContent).toContain('tone recording')
  })
})
