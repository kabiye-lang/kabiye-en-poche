import { useEffect, useState } from 'react'

import { signedTakeUrl } from '@/lib/audio-upload'

/** Plays a recording from the private bucket, through a signed address of 1 hour. */
export function PrivateAudio({ path }: { path: string }) {
  // The path is kept with its result, so a new path never plays the previous recording.
  const [loaded, setLoaded] = useState<{ path: string; url?: string } | null>(null)

  useEffect(() => {
    let current = true
    signedTakeUrl(path).then(
      (url) => current && setLoaded({ path, url }),
      (err) => {
        console.error('Failed to sign the audio address:', err)
        if (current) setLoaded({ path })
      }
    )
    return () => {
      current = false
    }
  }, [path])

  if (loaded?.path !== path) return null
  if (!loaded.url) {
    return (
      <p role="alert" className="mt-1 text-sm text-red-600">
        Could not load the recording. Reload the page.
      </p>
    )
  }
  return <audio controls src={loaded.url} onError={() => setLoaded({ path })} className="mt-1 w-full" />
}
