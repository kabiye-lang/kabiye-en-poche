import { NumberInput, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Create } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const AlphabetLetterCreate = () => (
  <Create>
    <SimpleForm>
      <FormUnsavedWork />
      <TextInput source="id" label="Letter ID" validate={[requiredText()]} helperText="Single character (e.g. ɛ, ɔ)" />
      <MarkdownInput source="description_en" label="Description (EN)" validate={[requiredText()]} />
      <MarkdownInput source="description_fr" label="Description (FR)" validate={[requiredText()]} />
      <MarkdownInput source="pronunciation_en" label="Pronunciation (EN)" />
      <MarkdownInput source="pronunciation_fr" label="Pronunciation (FR)" />
      <TextInput source="type" />
      <TextInput source="audio_url" label="Audio URL" />
      <TextInput source="image_url" label="Image URL" />
      <NumberInput source="position" defaultValue={0} />
    </SimpleForm>
  </Create>
)
