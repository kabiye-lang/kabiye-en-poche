import { PlainError } from '@/lib/error-message'

/** The limit of the upload-audio function. */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024

const megabytes = (bytes: number) => (bytes / (1024 * 1024)).toFixed(1)

/** Refuse a file over the limit. Call it on the final blob, before any upload. */
export function assertAudioSize(blob: Blob): void {
  if (blob.size <= MAX_AUDIO_BYTES) return
  throw new PlainError(
    `The file is too large: ${megabytes(blob.size)} MB. The limit is 10 MB. Nothing was saved. Use a shorter recording, or an MP3 or M4A (AAC) file.`
  )
}

/** Refuse a recording that takes this many bytes as a WAV, before the WAV is made. */
export function assertWavSize(bytes: number, limit = MAX_AUDIO_BYTES): void {
  if (bytes <= limit) return
  throw new PlainError(
    `The recording is too long. iPhones need it as a WAV file, which takes ${megabytes(bytes)} MB, and the limit is 10 MB. Nothing was saved. Record at most 1 min 45 s, or upload an MP3 or M4A (AAC) file.`
  )
}
