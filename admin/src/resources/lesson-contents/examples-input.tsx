import { ArrayInput, SimpleFormIterator, TextInput } from 'react-admin'

import { AudioUrlInput } from '@/components/inputs/audio-url-input'

// As many columns as fit, and no field under 260 px when the screen has that much.
const itemGrid = {
  '& .RaSimpleFormIterator-form': {
    display: 'grid',
    gap: 1,
    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 260px), 1fr))',
  },
}

/** The examples of a section, for its create and edit pages. */
export const ExamplesInput = ({ label, defaultValue }: { label: string; defaultValue?: unknown[] }) => (
  <ArrayInput source="examples" label={label} defaultValue={defaultValue}>
    <SimpleFormIterator sx={itemGrid}>
      <TextInput source="kbp" label="Kabiyè" />
      <TextInput source="en" label="English" />
      <TextInput source="fr" label="French" />
      <TextInput source="pronunciation" label="Pronunciation" />
      <TextInput source="lexeme_id" label="Lexeme id" />
      <TextInput source="note.en" label="Note (EN)" multiline />
      <TextInput source="note.fr" label="Note (FR)" multiline />
      <AudioUrlInput source="audio_url" label="Audio URL" className="col-span-full" />
    </SimpleFormIterator>
  </ArrayInput>
)
