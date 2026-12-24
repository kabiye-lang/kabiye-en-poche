import { SimpleForm, TextInput } from 'react-admin'

import { EditToolbar } from '@/components/edit-toolbar'
import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { Edit } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const TopicEdit = () => (
  <Edit mutationMode="pessimistic">
    <SimpleForm toolbar={<EditToolbar />}>
      <FormUnsavedWork />
      <TextInput source="name" validate={[requiredText()]} />
    </SimpleForm>
  </Edit>
)
