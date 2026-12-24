import { BooleanInput, NumberInput, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Create } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const CmsPageCreate = () => (
  <Create>
    <SimpleForm>
      <FormUnsavedWork />
      <TextInput source="slug" validate={[requiredText()]} />
      <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
      <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
      <TextInput source="description_en" label="Description (EN)" multiline />
      <TextInput source="description_fr" label="Description (FR)" multiline />
      <MarkdownInput source="content_en" label="Content (EN)" validate={[requiredText()]} />
      <MarkdownInput source="content_fr" label="Content (FR)" validate={[requiredText()]} />
      <NumberInput source="sort_order" defaultValue={0} />
      <BooleanInput source="is_active" defaultValue />
    </SimpleForm>
  </Create>
)
