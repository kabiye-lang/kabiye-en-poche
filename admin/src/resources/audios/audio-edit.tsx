import type { AudioReviewFields } from '@/lib/audio-review'
import type { RaRecord } from 'react-admin'

import { useEffect, useRef, useState } from 'react'
import { DeleteButton, ShowButton, TopToolbar, useNotify, useRecordContext, useRedirect, useUpdate } from 'react-admin'

import { Edit } from '@/components/pages'
import { PrivateAudio } from '@/components/private-audio'
import { Input } from '@/components/ui/input'
import { useMicrophone } from '@/hooks/use-microphone'
import { useMounted } from '@/hooks/use-mounted'
import { useSaveFailure } from '@/hooks/use-save-failure'
import { useSaveLock } from '@/hooks/use-save-lock'
import { discardAfterDelete, useUnsavedWork } from '@/hooks/use-unsaved-work'
import {
  checkApproval,
  DEFAULT_AUDIO_REVIEW,
  GUARDED_COLUMNS,
  matchesReviewed,
  normaliseAudio,
  readAudioReview,
  reviewedSnapshot,
} from '@/lib/audio-review'
import { trimSilence } from '@/lib/audio-trim'
import {
  assertAudioSize,
  deleteTake,
  PublishError,
  recordingFileName,
  storedTitle,
  uploadAudioToStorage,
} from '@/lib/audio-upload'
import { PlainError, plainError } from '@/lib/error-message'

import { AudioReviewFieldsInput } from './audio-review-fields'

type ReplaceMode = 'keep' | 'upload' | 'record'

const deleteConfirmTitle = 'Delete this audio?'
const deleteConfirmContent = 'This will permanently remove the audio from storage. This action cannot be undone.'

const AudioEditActions = () => (
  <TopToolbar>
    <ShowButton />
    <DeleteButton
      mutationMode="pessimistic"
      mutationOptions={discardAfterDelete}
      confirmTitle={deleteConfirmTitle}
      confirmContent={deleteConfirmContent}
      confirmColor="warning"
    />
  </TopToolbar>
)

/** The text fields as the form shows them: `tags` is an array in the record. */
const textDraft = (record: RaRecord) => ({
  name: record.name ?? '',
  description: record.description ?? '',
  tags: Array.isArray(record.tags) ? record.tags.join(', ') : '',
})

function AudioEditForm() {
  const record = useRecordContext()
  const notify = useNotify()
  const redirect = useRedirect()
  const [update] = useUpdate()
  const mounted = useMounted()
  const saveFailure = useSaveFailure()
  const openMicrophone = useMicrophone()
  const [replaceMode, setReplaceMode] = useState<ReplaceMode>('keep')
  const [file, setFile] = useState<File | null>(null)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [recording, setRecording] = useState(false)
  const [trimEnabled, setTrimEnabled] = useState(true)
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState('')
  const [review, setReview] = useState<AudioReviewFields>(DEFAULT_AUDIO_REVIEW)
  const [saving, setSaving] = useState(false)
  const submitting = useRef(false)
  // The record as it was when the draft was filled in: what the reviewer is looking at.
  const [opened, setOpened] = useState<RaRecord | null>(null)
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])

  // React-admin can render a cached record first and the refetched one after. The draft
  // follows the record it was filled from. When a refetch shows another file, kind, text,
  // key, lexeme, source or status, the draft is reset to it, so a stale Approved is never
  // saved against a recording the reviewer has not heard. These are the columns the data
  // provider checks: a draft that differs in one of them could never be saved.
  useEffect(() => {
    if (!record || saving) return
    const sameRow = opened?.id === record.id
    if (sameRow && matchesReviewed(record, reviewedSnapshot(opened, GUARDED_COLUMNS))) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft must wait for the save to end, and the reset shows a message
    setOpened(record)
    const text = textDraft(record)
    setName(text.name)
    setDescription(text.description)
    setTags(text.tags)
    setReview(readAudioReview(record))
    if (sameRow) {
      notify('This recording changed since you opened it. The form now shows the current version: review it again.', {
        type: 'warning',
      })
    }
  }, [record, opened, saving, notify])

  const isChanged = (from: RaRecord) => {
    const text = textDraft(from)
    return (
      name !== text.name ||
      description !== text.description ||
      tags !== text.tags ||
      !matchesReviewed(normaliseAudio({ ...review }), normaliseAudio({ ...readAudioReview(from) }))
    )
  }
  // `opened` is null until the draft is filled in: an untouched page has no unsaved work.
  const fields = useSaveLock<HTMLDivElement>(saving)
  const { release } = useUnsavedWork(
    recording || file !== null || recordedBlob !== null || (opened !== null && isChanged(opened))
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
        if (chunksRef.current.length) setRecordedBlob(new Blob(chunksRef.current, { type: recorder.mimeType }))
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

  const clearReplace = () => {
    setRecordedBlob(null)
    setFile(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    // A ref, not the state: two clicks in one render both read the old state.
    if (!record || submitting.current) return
    submitting.current = true
    setSaving(true)
    let leaving = false
    try {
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
      const payload: Record<string, unknown> = {
        name: name.trim() || record.name,
        description: description.trim() || null,
        tags: tagsArr,
        ...review,
      }
      // Check before any upload, so a refused approval leaves no orphan file in storage.
      const blocker =
        review.status === 'approved'
          ? await checkApproval({ ...opened, ...review }).catch((err: unknown) => saveFailure(err, false))
          : null
      if (blocker) {
        notify(blocker, { type: 'warning' })
        return
      }

      let newBlob: Blob | null = null
      let fileName = ''
      if (replaceMode === 'upload' && file) {
        newBlob = file
        fileName = name.trim() || file.name
        payload.name = fileName
      } else if (replaceMode === 'record' && recordedBlob) {
        newBlob = trimEnabled ? await trimSilence(recordedBlob) : recordedBlob
        fileName = recordingFileName(name, newBlob)
        payload.name = name.trim() || fileName.replace(/\.(webm|wav|m4a|mp3|ogg)$/, '')
      }

      if (newBlob) {
        assertAudioSize(newBlob)
        const { storagePath, mimeType } = await uploadAudioToStorage(newBlob).catch((err: unknown) => {
          // The row still has its old file, also when only the answer was lost.
          const { message, status, body } = plainError(err)
          throw new PlainError(
            message.includes('Nothing was saved') ? message : `Nothing was saved. ${message}`,
            status,
            body
          )
        })
        payload.name = storedTitle(String(payload.name), storagePath.split('.').pop()!)
        payload.storage_path = storagePath
        payload.mime_type = mimeType || 'audio/webm'
        payload.updated_at = new Date().toISOString()
      }

      // returnPromise: the data provider can refuse the write, and the catch below must see it.
      // previousData is what the draft was filled from, not the latest refetch: the data
      // provider refuses the approval if the row no longer matches it.
      await update('audios', { id: record.id, data: payload, previousData: opened ?? record }, { returnPromise: true })
      if (newBlob && record.storage_path) {
        try {
          await deleteTake(record.storage_path)
        } catch (err) {
          console.error('Failed to delete old audio from storage:', err)
        }
      }
      notify('ra.notification.updated', { messageArgs: { smart_count: 1 } })
      // saving stays true: the page leaves, and the refetch of the saved row must not
      // read as someone else's change.
      leaving = true
      release()
      if (mounted.current) redirect('list', 'audios')
    } catch (err) {
      notify(saveFailure(err), { type: 'error' })
      if (err instanceof PublishError) {
        // The row is saved, so the page leaves as it does after a save.
        leaving = true
        release()
        if (mounted.current) redirect('list', 'audios')
      }
    } finally {
      if (!leaving) {
        submitting.current = false
        setSaving(false)
      }
    }
  }

  if (!record) return null

  const canSave =
    replaceMode === 'keep' || (replaceMode === 'upload' && file) || (replaceMode === 'record' && recordedBlob)

  return (
    <form onSubmit={handleSubmit} className="max-w-md space-y-4 p-6">
      <div ref={fields} className="space-y-4">
        <div>
          <p className="text-muted-foreground text-sm font-medium">Current audio</p>
          <PrivateAudio path={record.storage_path} />
        </div>

        <div>
          <p className="mb-2 text-sm font-medium">Replace audio</p>
          {replaceMode !== 'keep' && (
            <p className="text-muted-foreground mb-2 text-xs">
              A new file is unreviewed: saving sets the status back to Pending.
            </p>
          )}
          <div className="mb-2 flex gap-4">
            <button
              type="button"
              onClick={() => {
                setReplaceMode('keep')
                clearReplace()
              }}
              className={`text-sm font-medium ${replaceMode === 'keep' ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Keep current
            </button>
            <button
              type="button"
              onClick={() => {
                setReplaceMode('upload')
                setRecordedBlob(null)
              }}
              className={`text-sm font-medium ${replaceMode === 'upload' ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Upload new
            </button>
            <button
              type="button"
              onClick={() => {
                setReplaceMode('record')
                setFile(null)
              }}
              className={`text-sm font-medium ${replaceMode === 'record' ? 'text-primary' : 'text-muted-foreground'}`}
            >
              Record new
            </button>
          </div>
          {replaceMode === 'upload' && (
            <input
              type="file"
              accept="audio/*,.webm,.ogg"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="border-input block w-full rounded-md border px-3 py-2"
            />
          )}
          {replaceMode === 'record' && (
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
                    onClick={clearReplace}
                    className="text-muted-foreground text-sm hover:underline"
                  >
                    Record again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="text-sm font-medium">Name *</label>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={record.name} className="mt-1" />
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
            placeholder="Comma-separated tags (required)"
            className="mt-1"
          />
        </div>
        <AudioReviewFieldsInput value={review} onChange={setReview} />
      </div>
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving || !canSave || !tags.trim()}
          className="bg-primary rounded px-4 py-2 text-white disabled:opacity-50"
        >
          {!saving ? 'Save' : replaceMode === 'keep' ? 'Saving...' : 'Uploading…'}
        </button>
        <button type="button" onClick={() => redirect('list', 'audios')} className="rounded border px-4 py-2">
          Cancel
        </button>
      </div>
    </form>
  )
}

export const AudioEdit = () => (
  <Edit actions={<AudioEditActions />} mutationMode="pessimistic">
    <AudioEditForm />
  </Edit>
)
