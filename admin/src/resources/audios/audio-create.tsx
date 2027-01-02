import type { AudioReviewFields } from '@/lib/audio-review'

import { useRef, useState } from 'react'
import { useNotify, useRedirect, useUpdate } from 'react-admin'

import { Create } from '@/components/pages'
import { Input } from '@/components/ui/input'
import { useMicrophone } from '@/hooks/use-microphone'
import { useMounted } from '@/hooks/use-mounted'
import { useSaveFailure } from '@/hooks/use-save-failure'
import { useSaveLock } from '@/hooks/use-save-lock'
import { useUnsavedWork } from '@/hooks/use-unsaved-work'
import { checkApproval, DEFAULT_AUDIO_REVIEW, matchesReviewed, normaliseAudio } from '@/lib/audio-review'
import { trimSilence } from '@/lib/audio-trim'
import { assertAudioSize, PublishError, recordingFileName, uploadAudio } from '@/lib/audio-upload'

import { AudioReviewFieldsInput } from './audio-review-fields'

type InputMode = 'upload' | 'record'

/** The row that the upload created, as stored, and the name that was typed for it. */
interface Uploaded {
  row: { id: string; storage_path: string; name: string; description: string | null; tags: string[] }
  typedName: string
}

export const AudioCreate = () => {
  const notify = useNotify()
  const redirect = useRedirect()
  const [update] = useUpdate()
  const mounted = useMounted()
  const saveFailure = useSaveFailure()
  const openMicrophone = useMicrophone()
  const [mode, setMode] = useState<InputMode>('record')
  const [file, setFile] = useState<File | null>(null)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [recording, setRecording] = useState(false)
  const [trimEnabled, setTrimEnabled] = useState(true)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [review, setReview] = useState<AudioReviewFields>(DEFAULT_AUDIO_REVIEW)
  const [uploading, setUploading] = useState(false)
  // Set when the upload worked: from then on, a save only updates this row.
  const [uploaded, setUploaded] = useState<Uploaded | null>(null)
  const submitting = useRef(false)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  const hasAudio = file || recordedBlob
  const fields = useSaveLock<HTMLDivElement>(uploading)
  const { release } = useUnsavedWork(
    recording ||
      Boolean(hasAudio || name.trim() || description.trim() || tags.trim()) ||
      !matchesReviewed(normaliseAudio({ ...review }), normaliseAudio({ ...DEFAULT_AUDIO_REVIEW }))
  )

  const startRecording = async () => {
    try {
      const stream = await openMicrophone()
      if (!stream) return
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data)
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop())
        if (chunksRef.current.length) {
          setRecordedBlob(new Blob(chunksRef.current, { type: recorder.mimeType }))
        }
      }
      recorder.start(100)
      mediaRecorderRef.current = recorder
      setRecording(true)
    } catch (err) {
      console.error(err)
      notify('Could not access microphone', { type: 'error' })
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    mediaRecorderRef.current = null
    setRecording(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // A ref, not the state: two clicks in one render both read the old state.
    if (submitting.current) return
    submitting.current = true
    setUploading(true)
    let leaving = false
    try {
      let blobToUpload: Blob | null = null
      let fileName = ''
      if (file) {
        blobToUpload = file
        fileName = name.trim() || file.name
      } else if (recordedBlob) {
        blobToUpload = trimEnabled ? await trimSilence(recordedBlob) : recordedBlob
        fileName = recordingFileName(name, blobToUpload)
      }
      if (!blobToUpload) {
        notify('Please upload a file or record audio', { type: 'warning' })
        return
      }
      const tagsArr = tags
        ? tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : []
      if (tagsArr.length === 0) {
        notify('At least one tag is required to find audios later', { type: 'warning' })
        return
      }
      assertAudioSize(blobToUpload)
      const blocker =
        review.status === 'approved'
          ? await checkApproval({ id: uploaded?.row.id, ...review }).catch((err: unknown) => saveFailure(err, false))
          : null
      if (blocker) {
        notify(blocker, { type: 'warning' })
        return
      }
      const typedName = name.trim()
      const typedDescription = description.trim() || null
      let current = uploaded
      if (!current) {
        const {
          id,
          storage_path,
          name: storedName,
        } = await uploadAudio(blobToUpload, {
          name: fileName || `audio-${Date.now()}`,
          description: typedDescription ?? undefined,
          tags: tagsArr,
        })
        current = {
          row: { id, storage_path, name: storedName, description: typedDescription, tags: tagsArr },
          typedName,
        }
        setUploaded(current)
      }
      const { row } = current
      // The upload function writes only the base columns: save the review fields after it.
      try {
        await update(
          'audios',
          // What this editor reviewed: the file just uploaded, on a row the upload function
          // created with only base columns, so the review columns hold their defaults. The data
          // provider sends only what differs from it, so also a name, description or tags changed
          // after a save that failed.
          {
            id: row.id,
            data: {
              ...review,
              name: typedName && typedName !== current.typedName ? typedName : row.name,
              description: typedDescription,
              tags: tagsArr,
            },
            previousData: { ...row, source: 'native', status: 'pending' },
          },
          { returnPromise: true }
        )
      } catch (err) {
        const message = saveFailure(err)
        if (!(err instanceof PublishError)) {
          // The draft stays, and the next save writes it to the same row.
          const reason = message.replace(' Nothing was saved.', '')
          notify(`Audio uploaded, but saving the review fields failed: ${reason}`, { type: 'warning' })
          return
        }
        notify(message, { type: 'warning' })
        leaving = true
        release()
        if (mounted.current) redirect('list', 'audios')
        return
      }
      notify('ra.notification.created')
      // The flags stay set: the page leaves, and a click before the list shows must not upload again.
      leaving = true
      release()
      if (mounted.current) redirect('list', 'audios')
    } catch (err) {
      notify(saveFailure(err), { type: 'error' })
    } finally {
      if (!leaving) {
        submitting.current = false
        setUploading(false)
      }
    }
  }

  const clearRecorded = () => {
    setRecordedBlob(null)
    setFile(null)
  }

  return (
    <Create>
      <form onSubmit={handleSubmit} className="max-w-md space-y-4 p-6">
        <div ref={fields} className="space-y-4">
          <fieldset disabled={uploaded !== null} className="min-w-0 disabled:opacity-60">
            {uploaded && <p className="mb-2 text-sm">The audio is uploaded. Save again to add the other fields.</p>}
            <div className="mb-2 flex gap-4">
              <button
                type="button"
                onClick={() => {
                  setMode('record')
                  setFile(null)
                }}
                className={`text-sm font-medium ${mode === 'record' ? 'text-primary' : 'text-muted-foreground'}`}
              >
                Record
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('upload')
                  clearRecorded()
                }}
                className={`text-sm font-medium ${mode === 'upload' ? 'text-primary' : 'text-muted-foreground'}`}
              >
                Upload file
              </button>
            </div>
            {mode === 'upload' && (
              <input
                type="file"
                accept="audio/*,.webm,.ogg"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="border-input block w-full rounded-md border px-3 py-2"
              />
            )}
            {mode === 'record' && (
              <div className="space-y-2">
                <label className="flex items-center gap-2">
                  <input type="checkbox" checked={trimEnabled} onChange={(e) => setTrimEnabled(e.target.checked)} />
                  <span className="text-sm">Trim silence at start/end</span>
                </label>
                {!recordedBlob ? (
                  recording ? (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="rounded bg-red-500 px-4 py-2 text-white hover:bg-red-600"
                    >
                      Stop
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="bg-primary hover:bg-primary/90 rounded px-4 py-2 text-white"
                    >
                      Start recording
                    </button>
                  )
                ) : (
                  <div className="space-y-2">
                    <audio controls src={URL.createObjectURL(recordedBlob)} className="w-full" />
                    <button
                      type="button"
                      onClick={clearRecorded}
                      className="text-muted-foreground text-sm hover:underline"
                    >
                      Record again
                    </button>
                  </div>
                )}
              </div>
            )}
          </fieldset>
          <div>
            <label className="text-sm font-medium">Name *</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Audio name" className="mt-1" />
          </div>
          <div>
            <label className="text-sm font-medium">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description"
              className="border-input mt-1 w-full rounded-md border px-3 py-2"
              rows={2}
            />
          </div>
          <div>
            <label className="text-sm font-medium">Tags *</label>
            <Input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Comma-separated tags (required to find audios)"
              className="mt-1"
            />
          </div>
          <AudioReviewFieldsInput value={review} onChange={setReview} />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={uploading || !hasAudio || !tags.trim()}
            className="bg-primary rounded px-4 py-2 text-white disabled:opacity-50"
          >
            {uploaded ? (uploading ? 'Saving...' : 'Save') : uploading ? 'Uploading...' : 'Create'}
          </button>
          <button type="button" onClick={() => redirect('list', 'audios')} className="rounded border px-4 py-2">
            Cancel
          </button>
        </div>
      </form>
    </Create>
  )
}
