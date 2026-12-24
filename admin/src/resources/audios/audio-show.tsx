import { DateField, SimpleShowLayout, TextField, useRecordContext } from 'react-admin'

import { Show } from '@/components/pages'
import { PrivateAudio } from '@/components/private-audio'
import { isPlayable } from '@/lib/audio-review'
import { getAudioPublicUrl } from '@/lib/audio-upload'

const AudioPlayerField = () => {
  const record = useRecordContext()
  const path = record?.storage_path
  if (!path) return null
  const url = isPlayable(record) ? getAudioPublicUrl(path) : null
  return (
    <div className="mt-2">
      <PrivateAudio path={path} />
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary mt-1 block text-sm hover:underline"
        >
          {url}
        </a>
      )}
    </div>
  )
}

export const AudioShow = () => (
  <Show>
    <SimpleShowLayout>
      <TextField source="name" />
      <TextField source="description" />
      <TextField source="tags" />
      <TextField source="status" emptyText="—" />
      <TextField source="kind" emptyText="—" />
      <TextField source="kbp_text" label="Kabiyè text" emptyText="—" />
      <TextField source="kbp_key" label="Match key" emptyText="—" />
      <TextField source="lexeme_id" label="Lexeme id" emptyText="—" />
      <TextField source="source" emptyText="—" />
      <TextField source="storage_path" label="Storage path" />
      <AudioPlayerField />
      <TextField source="mime_type" label="MIME type" />
      <DateField source="created_at" showTime />
      <DateField source="updated_at" showTime />
    </SimpleShowLayout>
  </Show>
)
