// @vitest-environment jsdom
import { act } from 'react'
import { AdminContext, Form } from 'react-admin'
import { createRoot } from 'react-dom/client'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { MarkdownInput } from './markdown-input'

// Node cannot load the ESM builds of the editor (they import CSS), so each entry gets its own
// CommonJS build. Both are mapped: the component's choice of entry is what these tests check.
const { loadCommonJs } = vi.hoisted(() => ({
  loadCommonJs: async (id: string) => {
    // @ts-expect-error -- the app's tsconfig has no Node types, and this file runs in Node.
    const { createRequire } = await import('node:module')
    return { default: createRequire(import.meta.url)(id).default }
  },
}))
vi.mock('@uiw/react-md-editor', () => loadCommonJs('@uiw/react-md-editor'))
vi.mock('@uiw/react-md-editor/nohighlight', () => loadCommonJs('@uiw/react-md-editor/nohighlight'))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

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

// Returns once the preview shows the bold word, so a check that something is absent
// cannot pass on an empty preview.
async function renderInput(text: string) {
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root?.render(
      <AdminContext>
        <Form record={{ id: 1, content_fr: text }}>
          <MarkdownInput source="content_fr" />
        </Form>
      </AdminContext>
    )
  )
  const strong = await waitFor(
    () => container.querySelector<HTMLElement>('.w-md-editor-preview strong'),
    'the rendered preview'
  )
  expect(strong.textContent).toBe('keɖe')
  return {
    strong,
    preview: strong.closest('.w-md-editor-preview') as HTMLElement,
    textarea: container.querySelector('textarea') as HTMLTextAreaElement,
  }
}

describe('MarkdownInput', () => {
  it('shows HTML in the text as text, not as elements', async () => {
    const text =
      '**keɖe** <svg><script>window.__svg=1</script></svg> <iframe srcdoc="<script>parent.__frame=1</script>"></iframe>'
    const { preview, textarea } = await renderInput(text)

    expect(textarea.value).toBe(text)
    expect(preview.querySelector('script')).toBeNull()
    expect(preview.querySelector('iframe')).toBeNull()
    expect(preview.textContent).toContain('<iframe')
  })

  it('does not turn a rehype comment into attributes', async () => {
    const { preview, strong } = await renderInput('**keɖe**<!--rehype:style=color:red-->')

    expect(strong.hasAttribute('style')).toBe(false)
    expect(preview.textContent).toContain('<!--rehype:style=color:red-->')
  })

  it.each([
    'javascript:window.__x=1',
    'JaVaScRiPt:window.__x=1',
    '&#106;avascript:window.__x=1',
    'data:text/html,<b>x</b>',
  ])('drops the address of a link to %s and keeps its text', async (address) => {
    const { preview } = await renderInput(`**keɖe** [lien](${address})`)
    const link = preview.querySelector('a')

    expect(link?.textContent).toBe('lien')
    expect(link?.hasAttribute('href')).toBe(false)
  })

  it('drops the address of a javascript: image', async () => {
    const { preview } = await renderInput('**keɖe** ![image](javascript:window.__x=1)')
    const image = preview.querySelector('img')

    expect(image?.getAttribute('alt')).toBe('image')
    expect(image?.hasAttribute('src')).toBe(false)
  })

  it.each(['https://example.test/a', 'HTTP://example.test/a', 'mailto:a@example.test', '#titre'])(
    'keeps the address of a link to %s',
    async (address) => {
      const { preview } = await renderInput(`**keɖe** [lien](${address})`)

      expect(preview.querySelector('a')?.getAttribute('href')).toBe(address)
    }
  )

  it.each([false, true])('leaves Tab to the browser (shift: %s)', async (shiftKey) => {
    const { textarea } = await renderInput('**keɖe**')
    const event = new KeyboardEvent('keydown', { key: 'Tab', code: 'Tab', shiftKey, bubbles: true, cancelable: true })
    await act(async () => textarea.dispatchEvent(event))

    expect(event.defaultPrevented).toBe(false)
    expect(textarea.value).toBe('**keɖe**')
  })
})
