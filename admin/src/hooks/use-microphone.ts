import { useEffect, useRef } from 'react'

import { useMounted } from '@/hooks/use-mounted'

/**
 * Returns a function that switches the microphone on. Leaving the page switches it off, also in
 * the middle of a recording. Gives null when the page was left before the browser's question
 * about the microphone was answered.
 */
export function useMicrophone() {
  const mounted = useMounted()
  const streamsRef = useRef(new Set<MediaStream>())

  useEffect(() => {
    const streams = streamsRef.current
    return () => streams.forEach(switchOff)
  }, [])

  return async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    if (!mounted.current) {
      switchOff(stream)
      return null
    }
    streamsRef.current.add(stream)
    return stream
  }
}

const switchOff = (stream: MediaStream) => stream.getTracks().forEach((track) => track.stop())
