// @vitest-environment jsdom
import type { DataProvider } from 'react-admin'

import { act } from 'react'
import { Admin, memoryStore, Resource } from 'react-admin'
import { createRoot } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'

import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import units from '@/resources/units'

import Header from './header'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
// jsdom does not implement scrolling, which react-admin calls on navigation.
window.scrollTo = () => {}

let root: ReturnType<typeof createRoot> | null = null

beforeEach(() => {
  // jsdom has no media queries. This is a narrow screen: no query matches.
  vi.stubGlobal('matchMedia', (media: string) => ({
    media,
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

afterEach(async () => {
  await act(async () => root?.unmount())
  root = null
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 10)))

async function waitFor<T>(find: () => T | null | undefined | false, what: string): Promise<T> {
  for (let i = 0; i < 200; i++) {
    const found = find()
    if (found) return found
    await settle()
  }
  throw new Error(`Timed out waiting for ${what}`)
}

const byText = (text: string) =>
  [...document.querySelectorAll<HTMLElement>('a, button')].find((el) => el.textContent?.trim() === text)

async function renderUnits() {
  const unit = { id: 'u1', title_en: 'Greetings', title_fr: 'Salutations', position: 1 }
  const container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
  await act(async () =>
    root?.render(
      <MemoryRouter initialEntries={['/units']}>
        <Admin
          dataProvider={{ getList: async () => ({ data: [unit], total: 1 }) } as unknown as DataProvider}
          layout={({ children }) => (
            <>
              <Header />
              {children}
            </>
          )}
          queryClient={new QueryClient()}
          store={memoryStore()}
          i18nProvider={polyglotI18nProvider(() => englishMessages, 'en')}
        >
          <Resource name="units" {...units} />
        </Admin>
      </MemoryRouter>
    )
  )
  await waitFor(() => document.body.textContent?.includes('Greetings'), 'the units')
}

describe('admin by keyboard and on a narrow screen', () => {
  it('opens the links and "Log out" from a Menu button, and Escape closes them', async () => {
    await renderUnits()
    const menu = await waitFor(() => byText('Menu'), 'the Menu button')
    expect(menu.getAttribute('aria-expanded')).toBe('false')
    expect(byText('Topics')).toBeUndefined()

    await act(async () => menu.click())
    expect(menu.getAttribute('aria-expanded')).toBe('true')
    expect(byText('Topics')).toBeDefined()
    expect(byText('Log out')).toBeDefined()

    await act(async () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(byText('Topics')).toBeUndefined()
    expect(byText('Log out')).toBeUndefined()
    expect(document.activeElement).toBe(menu)
  })

  it('gives each unit in the list a link that Tab can reach', async () => {
    await renderUnits()
    await waitFor(() => document.querySelector('a[href="/units/u1"]'), 'the link to the unit')
  })
})
