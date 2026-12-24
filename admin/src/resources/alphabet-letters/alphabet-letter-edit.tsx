import { NumberInput, SimpleForm, TextInput } from 'react-admin'

import { EditToolbar } from '@/components/edit-toolbar'
import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Edit } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const AlphabetLetterEdit = () => (
  <Edit mutationMode="pessimistic">
    <SimpleForm toolbar={<EditToolbar />}>
      <FormUnsavedWork />
      <TextInput source="id" label="Letter ID" validate={[requiredText()]} readOnly />
      <MarkdownInput source="description_en" label="Description (EN)" validate={[requiredText()]} />
      <MarkdownInput source="description_fr" label="Description (FR)" validate={[requiredText()]} />
      <MarkdownInput source="pronunciation_en" label="Pronunciation (EN)" />
      <MarkdownInput source="pronunciation_fr" label="Pronunciation (FR)" />
      <TextInput source="type" />
      <TextInput source="audio_url" label="Audio URL" />
      <TextInput source="image_url" label="Image URL" />
      <NumberInput source="position" />
    </SimpleForm>
  </Edit>
)
