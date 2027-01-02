import { useEffect, useState } from 'react'
import { Pressable, ScrollView } from 'react-native'

import { useLingui } from '@lingui/react/macro'

import { useAudio } from '../../hooks/use-audio'
import { usableAudioUrl } from '../../utils/audio-source'
import { AudioPlayButton } from '../audio-play-button'
import { SpeakerHighIcon } from '../icons'
import { Button, Card, Text, View } from '../ui'

interface AudioStepProps {
  audioType: 'single' | 'conversation'
  audioUrl?: string
  conversation?: {
    speaker: string
    text: string
    audioUrl?: string
  }[]
  transcript?: string
  onContinue: () => void
}

const AudioStep = ({
  audioType,
  audioUrl: rawAudioUrl,
  conversation: rawConversation,
  transcript,
  onContinue,
}: AudioStepProps) => {
  const { t } = useLingui()
  const { playAudio, stopAudio, isPlaying, isLoading, error: audioError } = useAudio()
  // The lines of a conversation share one player, so a failure belongs to the line tapped last.
  const [tappedLine, setTappedLine] = useState<number | null>(null)

  // Only play recordings we host -- see utils/audio-source.
  const audioUrl = usableAudioUrl(rawAudioUrl)
  const conversation = rawConversation?.map((line) => ({
    ...line,
    audioUrl: usableAudioUrl(line.audioUrl),
  }))

  // Auto-play audio when component mounts (for single audio only)
  useEffect(() => {
    if (audioType === 'single' && audioUrl) {
      playAudio(audioUrl)
    }

    // Cleanup on unmount
    return () => {
      stopAudio()
    }
  }, [audioUrl, audioType])

  const handleToggleAudio = async (url?: string) => {
    if (!url) return

    if (isPlaying) {
      await stopAudio()
    } else {
      await playAudio(url)
    }
  }

  const handleContinue = () => {
    stopAudio() // Stop any playing audio
    onContinue()
  }

  return (
    <View className="flex-1">
      <ScrollView className="flex-1 px-6" showsVerticalScrollIndicator={false}>
        {/* Single Audio */}
        {audioType === 'single' && (
          <View className="items-center py-8">
            <AudioPlayButton
              isPlaying={isPlaying}
              isLoading={isLoading}
              disabled={!audioUrl}
              size="lg"
              onPress={() => handleToggleAudio(audioUrl)}
            />
            <Text variant="h6" className="text-foreground mt-4 text-center">
              {!audioUrl
                ? t`No audio available`
                : audioError
                  ? t`Audio unavailable`
                  : isLoading
                    ? t`Loading audio...`
                    : isPlaying
                      ? t`Playing... (Tap to stop)`
                      : t`Tap to listen`}
            </Text>
          </View>
        )}

        {/* Conversation */}
        {audioType === 'conversation' && conversation && (
          <View className="py-4">
            <Text variant="h5" weight="semibold" className="text-primary mb-4">
              {t`Conversation`}
            </Text>
            {conversation.map((line, index) => (
              <Card key={index} className={`mb-3 ${index % 2 === 0 ? 'mr-12' : 'ml-12'} p-4`}>
                <View className="flex-row items-center justify-between">
                  <View className="flex-1">
                    <Text variant="caption" weight="bold" className="text-primary mb-1">
                      {line.speaker}
                    </Text>
                    <Text variant="body" className="text-foreground">
                      {line.text}
                    </Text>
                    {audioError && tappedLine === index ? (
                      <Text variant="caption" className="text-foreground-secondary mt-1">
                        {t`Audio unavailable`}
                      </Text>
                    ) : null}
                  </View>
                  {line.audioUrl && (
                    <Pressable
                      onPress={() => {
                        setTappedLine(index)
                        void handleToggleAudio(line.audioUrl)
                      }}
                      className={`ml-3 rounded-full p-2 ${isPlaying ? 'bg-accent-fill' : 'bg-foreground'}`}
                    >
                      {/* A speaker either way: a struck-through one read as "muted". */}
                      <SpeakerHighIcon size={20} color="white" weight="fill" />
                    </Pressable>
                  )}
                </View>
              </Card>
            ))}
          </View>
        )}

        {/* Transcript */}
        {transcript && (
          <Card className="mb-4 p-4">
            <Text variant="caption" weight="bold" className="text-foreground mb-2">
              {t`Transcript`}
            </Text>
            <Text variant="body" className="text-foreground">
              {transcript}
            </Text>
          </Card>
        )}

        {/* Placeholder if no audio */}
        {!audioUrl && (!conversation || conversation.length === 0) && (
          <Card className="p-6">
            <Text variant="body" className="text-foreground-secondary text-center">
              {t`Audio content will be available soon.`}
            </Text>
          </Card>
        )}

        <View className="h-24" />
      </ScrollView>

      {/* Bottom Continue Button */}
      <View className="border-border bg-card border-t px-6 py-4">
        <Button variant="primary" onPress={handleContinue} className="w-full">
          <Text variant="body" weight="bold" className="text-white">
            {t`Continue`}
          </Text>
        </Button>
      </View>
    </View>
  )
}

export default AudioStep
