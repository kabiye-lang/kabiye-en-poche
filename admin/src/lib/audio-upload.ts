import { HttpError } from 'ra-core'

import { convertToWav } from '@/lib/audio-trim'
import { assertOnline, PlainError } from '@/lib/error-message'
import { readFailure } from '@/lib/read-failure'
import { requireSession } from '@/lib/session'
import { supabase } from '@/supabase'

/** A failed Storage call. Storage gives the true status of a refusal in `statusCode`, and none without an answer. */
const storageFailure = (error: { message: string; status?: number; statusCode?: string }) =>
  readFailure(error, Number(error.statusCode) || error.status || 0)

/** The limit of the upload-audio function. */
export const MAX_AUDIO_BYTES = 10 * 1024 * 1024

/** Refuse a file over the limit. Call it on the final blob, before any upload. */
export function assertAudioSize(blob: Blob): void {
  if (blob.size <= MAX_AUDIO_BYTES) return
  const size = (blob.size / (1024 * 1024)).toFixed(1)
  throw new PlainError(
    `The file is too large: ${size} MB. The limit is 10 MB. Nothing was saved. Use a shorter recording, or an MP3 or M4A (AAC) file.`
  )
}

/**
 * Read what a file holds from its first bytes. A typed name says nothing about the bytes, and
 * the reported type can be unknown (audio/x-m4a) or refused by the buckets (video/webm).
 */
async function readAudioFormat(blob: Blob): Promise<{ extension: string; type: string }> {
  const bytes = new Uint8Array(await blob.slice(0, 12).arrayBuffer())
  const text = String.fromCharCode(...bytes)
  if (text.startsWith('\x1a\x45\xdf\xa3')) return { extension: 'webm', type: 'audio/webm' }
  if (text.startsWith('ftyp', 4)) return { extension: 'm4a', type: 'audio/mp4' }
  if (text.startsWith('RIFF') && text.startsWith('WAVE', 8)) return { extension: 'wav', type: 'audio/wav' }
  if (text.startsWith('OggS')) return { extension: 'ogg', type: 'audio/ogg' }
  // An MPEG frame of Layer III: the layer keeps out raw AAC (FF F1) and UTF-16 text (FF FE).
  const isMp3Frame = bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0 && (bytes[1] & 0x06) === 0x02
  if (text.startsWith('ID3') || isMp3Frame) return { extension: 'mp3', type: 'audio/mpeg' }
  throw new PlainError('This file type is not supported. Use an M4A, MP3, WAV, WebM or OGG file.')
}

/** Whether an MP4 holds Opus: its `moov` box, which describes the tracks, then has a `dOps` box. */
async function isOpusMp4(blob: Blob): Promise<boolean> {
  const bytes = await blob.arrayBuffer()
  const view = new DataView(bytes)
  let start = 0
  while (start + 8 <= bytes.byteLength) {
    let size = view.getUint32(start)
    // 1: the size is in the next 8 bytes. 0: the box goes on to the end of the file.
    if (size === 1 && start + 16 <= bytes.byteLength) size = Number(view.getBigUint64(start + 8))
    if (size === 0) size = bytes.byteLength - start
    if (size < 8) return false
    const box = new Uint8Array(bytes, start, Math.min(size, bytes.byteLength - start))
    if (view.getUint32(start + 4) === 0x6d6f6f76) return new TextDecoder('latin1').decode(box).includes('dOps')
    start += size
  }
  return false
}

/**
 * Give the file to store. An iPhone does not play WebM, cuts off MP4 with Opus, and plays Ogg
 * only from iOS 18.4, so these become WAV. Other files stay as they are.
 */
async function playableAudio(file: Blob) {
  const { extension, type } = await readAudioFormat(file)
  const converted = extension === 'webm' || extension === 'ogg' || (extension === 'm4a' && (await isOpusMp4(file)))
  if (!converted) return { blob: new Blob([file], { type }), extension, type, converted }

  const blob = await convertToWav(file)
  if (blob.size > MAX_AUDIO_BYTES) {
    const size = (blob.size / (1024 * 1024)).toFixed(1)
    throw new PlainError(
      `The recording is too long. iPhones need it as a WAV file, which takes ${size} MB, and the limit is 10 MB. Nothing was saved. Record at most 1 min 45 s, or upload an MP3 or M4A (AAC) file.`
    )
  }
  return { blob, extension: 'wav', type: blob.type, converted }
}

export interface UploadAudioResult {
  id: string
  storage_path: string
  name: string
  created_at: string
}

export async function uploadAudio(
  file: Blob,
  metadata: { name: string; description?: string; tags: string[] }
): Promise<UploadAudioResult> {
  assertOnline()
  const session = await requireSession()

  const { blob, extension, converted } = await playableAudio(file)
  const formData = new FormData()
  // The function takes the extension from this name, and the type from the blob.
  formData.append('audio', blob, `audio.${extension}`)
  formData.append('name', (converted ? wavTitle(metadata.name) : metadata.name) || 'Untitled')
  if (metadata.description) formData.append('description', metadata.description)
  formData.append('tags', metadata.tags.join(', '))

  const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/upload-audio`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${session.access_token}`,
    },
    body: formData,
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new HttpError(err.error || err.details || 'Upload failed', res.status, err)
  }

  return res.json()
}

/** The address the app and the lessons use. Only a playable recording has a file there. */
export function getAudioPublicUrl(storagePath: string): string {
  const { data } = supabase.storage.from('audios').getPublicUrl(storagePath)
  return data.publicUrl
}

/** An address of 1 hour for a recording in the private bucket, for ADMIN only. */
export async function signedTakeUrl(storagePath: string): Promise<string> {
  const { data, error } = await supabase.storage.from('audio-takes').createSignedUrl(storagePath, 3600)
  if (error) throw storageFailure(error)
  return data.signedUrl
}

/** The row is saved as approved, but its file did not reach the public bucket. */
export class PublishError extends PlainError {
  constructor() {
    super(
      'Approved, but the file is not published yet, so the app cannot play it. Open the recording and save it again.'
    )
  }
}

type AudioBucket = 'audio-takes' | 'audios'

/** Copy a recording to the same path in the other bucket. Returns the error, if any. */
async function copyAudio(storagePath: string, from: AudioBucket, to: AudioBucket) {
  const { error } = await supabase.storage.from(from).copy(storagePath, storagePath, { destinationBucket: to })
  // A path is never overwritten, so a file that is already there is this recording.
  return error?.statusCode === '409' ? null : error
}

/**
 * Copy a recording to the public bucket. The database refuses it unless the row is playable.
 * A recording older than the private bucket can have a public file only: it is published
 * already, and gets its private copy here.
 */
export async function publishAudio(storagePath: string): Promise<void> {
  const error = await copyAudio(storagePath, 'audio-takes', 'audios')
  if (error?.statusCode === '404' && !(await copyAudio(storagePath, 'audios', 'audio-takes'))) return
  if (error) throw storageFailure(error)
}

/**
 * Remove the public copy. An absent file is success. The public file can be the only one
 * (a recording older than the private bucket), so it is first copied to the private bucket.
 */
export async function unpublishAudio(storagePath: string): Promise<void> {
  const copyError = await copyAudio(storagePath, 'audios', 'audio-takes')
  // 404: there is no public file, so there is nothing to keep.
  if (copyError && copyError.statusCode !== '404') throw storageFailure(copyError)
  const { error } = await supabase.storage.from('audios').remove([storagePath])
  if (error) throw storageFailure(error)
}

/** Delete the recording itself. Remove its public copy first. */
export async function deleteTake(storagePath: string): Promise<void> {
  const { error } = await supabase.storage.from('audio-takes').remove([storagePath])
  if (error) throw storageFailure(error)
}

const AUDIO_EXTENSIONS = ['webm', 'weba', 'wav', 'mp3', 'm4a', 'mp4', 'ogg', 'oga', 'opus'] as const

/**
 * Pick the extension for the name of a recording from the type its recorder reports,
 * otherwise webm. The stored file gets its extension from its bytes. Exported for tests.
 */
export function getExtension(blob: Blob): string {
  const mime = (blob.type || '').toLowerCase()
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('wav') || mime.includes('wave')) return 'wav'
  if (mime.includes('mpeg') || mime === 'audio/mp3') return 'mp3'
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

const AUDIO_EXTENSION_SUFFIX = new RegExp(`\\.(${AUDIO_EXTENSIONS.join('|')})$`, 'i')

/**
 * Name a recording after what it holds: Safari records MP4, and refuses to play MP4 bytes
 * from a file named .webm.
 */
export function recordingFileName(name: string, blob: Blob): string {
  const base = name.trim().replace(AUDIO_EXTENSION_SUFFIX, '')
  return `${base || `audio-${Date.now()}`}.${getExtension(blob)}`
}

/** The title of a recording that was converted to WAV. A title without an extension stays as it is. */
export function wavTitle(title: string): string {
  return title.replace(AUDIO_EXTENSION_SUFFIX, '.wav')
}

/**
 * Upload audio blob to the private bucket only (for replace/edit flow). `converted` is true
 * when the stored file is a WAV made from it.
 */
export async function uploadAudioToStorage(
  file: Blob
): Promise<{ storagePath: string; mimeType: string; converted: boolean }> {
  assertOnline()
  const { blob, extension, type, converted } = await playableAudio(file)
  const storagePath = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${extension}`
  // For a Blob, storage-js sends the type of the Blob and ignores contentType.
  const { error } = await supabase.storage.from('audio-takes').upload(storagePath, blob, {
    upsert: false,
  })
  if (error) throw storageFailure(error)
  return { storagePath, mimeType: type, converted }
}
