import { useEffect, useRef, useState } from 'react'

import { Input } from '@/components/ui/input'
import { useMicrophone } from '@/hooks/use-microphone'
import { useSaveFailure } from '@/hooks/use-save-failure'
import { useUnsavedWork } from '@/hooks/use-unsaved-work'
import { audioSearchFilter } from '@/lib/audio-search'
import { trimSilence } from '@/lib/audio-trim'
import { assertAudioSize, getAudioPublicUrl, recordingFileName, uploadAudio } from '@/lib/audio-upload'
import { supabase } from '@/supabase'

interface AudioRecord {
  id: string
  storage_path: string
  name: string
  description: string | null
  tags: string[]
}

interface AudioPickerModalProps {
  open: boolean
  onClose: () => void
  onSelect: (_url: string) => void
}

/** The most recordings the picker shows. It asks for one more, to know when the list is cut. */
const MAX_SHOWN = 50

export function AudioPickerModal({ open, onClose, onSelect }: AudioPickerModalProps) {
  const [tab, setTab] = useState<'search' | 'record'>('search')
  const [audios, setAudios] = useState<AudioRecord[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  // Counts the clicks on Search, each of which runs the same search again.
  const [attempt, setAttempt] = useState(0)
  const [recording, setRecording] = useState(false)
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null)
  const [uploading, setUploading] = useState(false)
  const submitting = useRef(false)
  const [trimEnabled, setTrimEnabled] = useState(true)
  const [recordName, setRecordName] = useState('')
  const [recordDescription, setRecordDescription] = useState('')
  const [recordTags, setRecordTags] = useState('')
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const saveFailure = useSaveFailure()
  const openMicrophone = useMicrophone()
  // A closed picker keeps its recording, so this runs before the `open` test below.
  useUnsavedWork(recording || recordedBlob !== null)

  useEffect(() => {
    if (!open || tab !== 'search') return
    let cancelled = false
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the search starts here, so its loading state does too
    setLoading(true)
    const timer = setTimeout(async () => {
      let query = supabase
        .from('audios')
        .select('id, storage_path, name, description, tags')
        // Lesson editors may only pick reviewed native recordings, never TTS or unreviewed files.
        .filter('status', 'eq', 'approved')
        .filter('source', 'eq', 'native')
        .order('created_at', { ascending: false })
        .limit(MAX_SHOWN + 1)
      const filter = audioSearchFilter(search)
      if (filter) query = query.or(filter)
      const { data, error } = await query
      if (cancelled) return
      if (error) console.error(error)
      setAudios(data ?? [])
      setFailed(!!error)
      setLoading(false)
    }, 250)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [open, tab, search, attempt])

  const searchAgain = () => setAttempt((n) => n + 1)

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
      alert('Could not access microphone')
    }
  }

  const stopRecording = () => {
    mediaRecorderRef.current?.stop()
    mediaRecorderRef.current = null
    setRecording(false)
  }

  const handleUpload = async () => {
    // A ref, not the state: two clicks in one render both read the old state.
    if (!recordedBlob || submitting.current) return
    submitting.current = true
    setUploading(true)
    try {
      const tagsArr = recordTags
        ? recordTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : []
      if (tagsArr.length === 0) {
        alert('At least one tag is required to find audios later')
        return
      }
      const blob = trimEnabled ? await trimSilence(recordedBlob) : recordedBlob
      assertAudioSize(blob)
      await uploadAudio(blob, {
        name: recordingFileName(recordName, blob),
        description: recordDescription.trim() || undefined,
        tags: tagsArr,
      })
      // A new recording is pending review, so it cannot be selected yet.
      alert('Uploaded. Approve it in Audios before you select it here.')
      setRecordedBlob(null)
      setTab('search')
    } catch (err) {
      console.error(err)
      alert(saveFailure(err))
    } finally {
      submitting.current = false
      setUploading(false)
    }
  }

  // The modal sits inside the form of the page: Enter in a field must not save that page.
  const keepEnterInModal = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
  }

  const handleSelect = (storagePath: string) => {
    const url = getAudioPublicUrl(storagePath)
    onSelect(url)
    onClose()
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onKeyDown={keepEnterInModal}>
      <div className="bg-background max-h-[85vh] w-full max-w-lg overflow-hidden rounded-lg shadow-xl">
        <div className="border-border flex border-b px-4 py-2">
          <button
            type="button"
            onClick={() => setTab('search')}
            className={`mr-4 font-medium ${tab === 'search' ? 'text-primary' : 'text-foreground-secondary'}`}
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => setTab('record')}
            className={`font-medium ${tab === 'record' ? 'text-primary' : 'text-foreground-secondary'}`}
          >
            Record
          </button>
          <button type="button" onClick={onClose} className="text-foreground-secondary hover:text-foreground ml-auto">
            ×
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-4">
          {tab === 'search' && (
            <div className="space-y-4">
              <Input
                placeholder="Search by name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && searchAgain()}
              />
              <button type="button" onClick={searchAgain} className="text-primary text-sm hover:underline">
                Search
              </button>
              {loading ? (
                <p className="text-muted-foreground text-sm">Loading...</p>
              ) : failed ? (
                <p role="alert" className="text-sm text-red-700">
                  Could not search the recordings. Try again.
                </p>
              ) : audios.length === 0 ? (
                <p className="text-muted-foreground text-sm">No approved native audios found</p>
              ) : (
                <div className="space-y-2">
                  {audios.length > MAX_SHOWN && (
                    <p className="text-muted-foreground text-sm">
                      Only the {MAX_SHOWN} newest recordings are shown. Type more of the name to find an older one.
                    </p>
                  )}
                  {audios.slice(0, MAX_SHOWN).map((a) => (
                    <div key={a.id} className="border-input flex items-center justify-between rounded border p-2">
                      <div>
                        <p className="font-medium">{a.name}</p>
                        {a.tags?.length ? <p className="text-muted-foreground text-xs">{a.tags.join(', ')}</p> : null}
                      </div>
                      <div className="flex gap-2">
                        <audio controls src={getAudioPublicUrl(a.storage_path)} className="h-8 max-w-[120px]" />
                        <button
                          type="button"
                          onClick={() => handleSelect(a.storage_path)}
                          className="text-primary text-sm hover:underline"
                        >
                          Select
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'record' && (
            <div className="space-y-4">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={trimEnabled} onChange={(e) => setTrimEnabled(e.target.checked)} />
                <span className="text-sm">Trim silence at start/end</span>
              </label>
              {!recordedBlob ? (
                <div>
                  {recording ? (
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
                  )}
                </div>
              ) : (
                <div className="space-y-4">
                  <audio controls src={URL.createObjectURL(recordedBlob)} className="w-full" />
                  <div>
                    <label className="text-sm font-medium">Name *</label>
                    <Input
                      value={recordName}
                      onChange={(e) => setRecordName(e.target.value)}
                      placeholder="Audio name"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Description</label>
                    <textarea
                      value={recordDescription}
                      onChange={(e) => setRecordDescription(e.target.value)}
                      placeholder="Optional description"
                      className="border-input mt-1 w-full rounded-md border px-3 py-2"
                      rows={2}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium">Tags *</label>
                    <Input
                      value={recordTags}
                      onChange={(e) => setRecordTags(e.target.value)}
                      placeholder="Comma-separated tags (required)"
                      className="mt-1"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={handleUpload}
                      disabled={uploading || !recordTags.trim()}
                      className="bg-primary rounded px-4 py-2 text-white disabled:opacity-50"
                    >
                      {uploading ? 'Uploading...' : 'Upload for review'}
                    </button>
                    <button type="button" onClick={() => setRecordedBlob(null)} className="rounded border px-4 py-2">
                      Record again
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
