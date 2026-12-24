import { BooleanInput, NumberInput, SimpleForm, TextInput } from 'react-admin'

import { EditToolbar } from '@/components/edit-toolbar'
import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Edit } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const CmsPageEdit = () => (
  <Edit mutationMode="pessimistic">
    <SimpleForm toolbar={<EditToolbar />}>
      <FormUnsavedWork />
      <TextInput source="slug" validate={[requiredText()]} />
      <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
      <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
      <TextInput source="description_en" label="Description (EN)" multiline />
      <TextInput source="description_fr" label="Description (FR)" multiline />
      <MarkdownInput source="content_en" label="Content (EN)" validate={[requiredText()]} />
      <MarkdownInput source="content_fr" label="Content (FR)" validate={[requiredText()]} />
      <NumberInput source="sort_order" />
      <BooleanInput source="is_active" />
    </SimpleForm>
  </Edit>
)
