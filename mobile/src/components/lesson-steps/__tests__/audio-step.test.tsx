import { SafeAreaProvider } from 'react-native-safe-area-context'

import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { fireEvent, render, screen } from '@testing-library/react-native'

import AudioStep from '../audio-step'

i18n.load('en', {})
i18n.activate('en')

// Every recording fails as soon as it is asked for.
jest.mock('../../../hooks/use-audio', () => {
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

jest.mock('../../../utils/audio-source', () => ({ usableAudioUrl: (url?: string) => url }))
jest.mock('../../audio-play-button', () => ({ AudioPlayButton: () => null }))
jest.mock('../../icons', () => {
  const { Text } = jest.requireActual('react-native')
  return { SpeakerHighIcon: () => <Text>speaker</Text> }
})

const METRICS = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SafeAreaProvider initialMetrics={METRICS}>
    <I18nProvider i18n={i18n}>{children}</I18nProvider>
  </SafeAreaProvider>
)

describe('AudioStep, conversation', () => {
  it('says that the recording is unavailable, on the line that was tapped only', async () => {
    const conversation = [
      { speaker: 'A', text: 'line 1', audioUrl: 'https://example.test/1.webm' },
      { speaker: 'B', text: 'line 2', audioUrl: 'https://example.test/2.webm' },
    ]
    await render(<AudioStep audioType="conversation" conversation={conversation} onContinue={() => {}} />, { wrapper })
    expect(screen.queryByText('Audio unavailable')).toBeNull()

    await fireEvent.press(screen.getAllByText('speaker')[1])

    const shown = screen.getAllByText(/^(line \d|Audio unavailable)$/).map((node) => node.props.children)
    expect(shown).toEqual(['line 1', 'line 2', 'Audio unavailable'])
  })
})
