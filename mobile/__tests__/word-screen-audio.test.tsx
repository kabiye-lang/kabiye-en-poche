import { SafeAreaProvider } from 'react-native-safe-area-context'

import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { fireEvent, render, screen } from '@testing-library/react-native'

import WordDetailsScreen from '../src/screens/dictionary/word'

i18n.load('en', {})
i18n.activate('en')

// The recording fails as soon as it is asked for.
jest.mock('../src/hooks/use-audio', () => {
  const { useState } = jest.requireActual('react')
  return {
    useAudio: () => {
      const [error, setError] = useState(null)
      return {
        playAudio: async () => setError('Cannot Open'),
        stopAudio: async () => {},
        isPlaying: false,
        isLoading: false,
        error,
      }
    },
  }
})

const mockEntry = { entry_data: { letter: 'k', headword: 'keɖe', senses: [], subEntries: [], crossRefs: [] } }
jest.mock('../src/hooks/use-dictionary', () => ({ useEntryByTerm: () => ({ data: mockEntry, isLoading: false }) }))
jest.mock('../src/hooks/use-abbreviations', () => ({ useAbbreviations: () => ({}) }))
jest.mock('../src/hooks/use-audio-index', () => ({ useAudioIndex: () => ({ index: {} }) }))
jest.mock('../src/hooks/use-language', () => ({ useLanguage: () => ({ currentLanguage: 'en' }) }))
jest.mock('../src/hooks/use-my-words', () => ({ useMyWords: () => ({ addMet: jest.fn() }) }))
jest.mock('../src/utils/find-audio', () => ({ findAudio: () => 'https://example.test/kede.webm' }))
jest.mock('../src/utils/audio-source', () => ({ usableAudioUrl: (url?: string) => url }))
jest.mock('../src/components/word/conjugation', () => ({ Conjugation: () => null }))
jest.mock('../src/components/word/word-sections', () => ({
  ClassTable: () => null,
  CrossReferences: () => null,
  SenseDefinitions: () => null,
  SubEntries: () => null,
}))
jest.mock('sonner-native', () => ({ toast: {} }))
jest.mock('expo-router/react-navigation', () => ({ useHeaderHeight: () => 0 }))
jest.mock('expo-router', () => ({
  Link: () => null,
  router: {},
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'keɖe' }),
}))

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

it('says that the recording of the word is unavailable when it does not play', async () => {
  await render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <I18nProvider i18n={i18n}>
        <WordDetailsScreen />
      </I18nProvider>
    </SafeAreaProvider>
  )
  expect(screen.queryByText('Audio unavailable')).toBeNull()

  await fireEvent.press(screen.getByLabelText('Play audio'))

  expect(screen.getByText('Audio unavailable')).toBeTruthy()
})
