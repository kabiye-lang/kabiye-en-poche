import { Admin, bwLightTheme, mergeTranslations, Resource } from 'react-admin'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'

import { deepmerge } from '@mui/utils'
import { QueryClient } from '@tanstack/react-query'
import polyglotI18nProvider from 'ra-i18n-polyglot'
import englishMessages from 'ra-language-english'
import { raSupabaseEnglishMessages } from 'ra-supabase'

import { LoginPage } from '@/auth/login-page'
import { UnsavedWorkBlocker } from '@/components/unsaved-work-blocker'

import { authProvider } from './auth-provider'
import { Dashboard } from './dashboard/dashboard'
import { dataProvider } from './data-provider'
import Layout from './layout'
import alphabetLetters from './resources/alphabet-letters'
import audios from './resources/audios'
import categories from './resources/categories'
import cmsPages from './resources/cms-pages'
import lessonActivities from './resources/lesson-activities'
import lessonContents from './resources/lesson-contents'
import lessons from './resources/lessons'
import topics from './resources/topics'
import units from './resources/units'

// 'always': a request without a network fails at once. By default it waits, and a write then runs
// later by itself. TanStack turns the refetch on reconnect off with 'always', so it is set here.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { networkMode: 'always', refetchOnReconnect: true },
    mutations: { networkMode: 'always' },
  },
})
const i18nProvider = polyglotI18nProvider(() => mergeTranslations(englishMessages, raSupabaseEnglishMessages), 'en')

const focusOutline = { outline: '2px solid #0a0a0a', outlineOffset: '2px' }
const innerFocusOutline = { ...focusOutline, outlineOffset: '-2px' }

const myLightTheme = deepmerge(bwLightTheme, {
  palette: {
    background: {
      default: '#fafafb',
    },
  },
  typography: {
    fontFamily: 'Andika, Geist, sans-serif',
  },
  // The black and white theme has no ripple, which is Material UI's only focus mark.
  components: {
    // Shows the line break between a sentence and the words of the server.
    RaNotification: { defaultProps: { multiLine: true } },
    MuiButtonBase: {
      styleOverrides: {
        root: { '&.Mui-focusVisible': focusOutline },
      },
    },
    // Inside the tab and the menu item, because the tab bar and the menu cut what is outside.
    MuiTab: {
      styleOverrides: {
        root: { '&.Mui-focusVisible': innerFocusOutline },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: { '&.Mui-focusVisible': innerFocusOutline },
      },
    },
    MuiTablePagination: {
      styleOverrides: {
        select: { '&:focus-visible': focusOutline },
      },
    },
  },
})

const AdminApp = () => (
  <Admin
    dataProvider={dataProvider}
    authProvider={authProvider}
    i18nProvider={i18nProvider}
    layout={Layout}
    dashboard={Dashboard}
    loginPage={LoginPage}
    queryClient={queryClient}
    theme={myLightTheme}
  >
    <Resource name="units" recordRepresentation="title_en" {...units} />
    <Resource name="lessons" recordRepresentation="title_en" {...lessons} />
    <Resource name="lesson_contents" {...lessonContents} />
    <Resource name="lesson_activities" {...lessonActivities} />
    <Resource name="alphabet_letters" {...alphabetLetters} />
    <Resource name="audios" {...audios} />
    <Resource name="cms_pages" recordRepresentation="title_en" {...cmsPages} />
    <Resource name="categories" {...categories} />
    <Resource name="topics" {...topics} />
  </Admin>
)

// A data router, because only that kind lets the blocker stop a navigation.
const router = createBrowserRouter([
  {
    path: '*',
    element: (
      <>
        <UnsavedWorkBlocker />
        <AdminApp />
      </>
    ),
  },
])

const App = () => <RouterProvider router={router} />

export default App
