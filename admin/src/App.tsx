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

const queryClient = new QueryClient()
const i18nProvider = polyglotI18nProvider(() => mergeTranslations(englishMessages, raSupabaseEnglishMessages), 'en')

const myLightTheme = deepmerge(bwLightTheme, {
  palette: {
    background: {
      default: '#fafafb',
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
    <Resource name="cms_pages" {...cmsPages} />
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
