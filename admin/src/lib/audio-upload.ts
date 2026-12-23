import { supabase } from '@/supabase'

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
  const {
    data: { session },
  } = await supabase.auth.getSession()
  if (!session?.access_token) {
    throw new Error('Not authenticated')
  }

  const formData = new FormData()
  formData.append('audio', file, metadata.name || `audio-${Date.now()}.webm`)
  formData.append('name', metadata.name || 'Untitled')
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
    throw new Error(err.error || err.details || 'Upload failed')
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
  if (error) throw new Error(error.message)
  return data.signedUrl
}

/** The row is saved as approved, but its file did not reach the public bucket. */
export class PublishError extends Error {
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
  if (error) throw new Error(error.message)
}

/**
 * Remove the public copy. An absent file is success. The public file can be the only one
 * (a recording older than the private bucket), so it is first copied to the private bucket.
 */
export async function unpublishAudio(storagePath: string): Promise<void> {
  const copyError = await copyAudio(storagePath, 'audios', 'audio-takes')
  // 404: there is no public file, so there is nothing to keep.
  if (copyError && copyError.statusCode !== '404') throw new Error(copyError.message)
  const { error } = await supabase.storage.from('audios').remove([storagePath])
  if (error) throw new Error(error.message)
}

/** Delete the recording itself. Remove its public copy first. */
export async function deleteTake(storagePath: string): Promise<void> {
  const { error } = await supabase.storage.from('audio-takes').remove([storagePath])
  if (error) throw new Error(error.message)
}

const AUDIO_EXTENSIONS = ['webm', 'wav', 'mp3', 'm4a', 'ogg', 'oga'] as const

/**
 * Pick the storage file extension for an uploaded blob: trust the filename when it
 * carries a known audio extension, otherwise sniff the MIME type, otherwise webm.
 * Exported for tests.
 */
export function getExtension(blob: Blob, fileName: string): string {
  const extFromName = fileName.includes('.') ? fileName.split('.').pop()?.toLowerCase() : null
  if (extFromName && AUDIO_EXTENSIONS.includes(extFromName as (typeof AUDIO_EXTENSIONS)[number])) return extFromName
  const mime = (blob.type || '').toLowerCase()
  if (mime.includes('webm')) return 'webm'
  if (mime.includes('wav') || mime.includes('wave')) return 'wav'
  if (mime.includes('mpeg') || mime === 'audio/mp3') return 'mp3'
  if (mime.includes('mp4')) return 'm4a'
  if (mime.includes('ogg')) return 'ogg'
  return 'webm'
}

/** Upload audio blob to the private bucket only (for replace/edit flow). Returns storage_path. */
export async function uploadAudioToStorage(
  blob: Blob,
  fileName: string
): Promise<{ storagePath: string; mimeType: string }> {
  const ext = getExtension(blob, fileName)
  const storagePath = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`
  const { error } = await supabase.storage.from('audio-takes').upload(storagePath, blob, {
    contentType: blob.type || 'audio/webm',
    upsert: false,
  })
  if (error) throw new Error(error.message)
  return { storagePath, mimeType: blob.type || 'audio/webm' }
}
