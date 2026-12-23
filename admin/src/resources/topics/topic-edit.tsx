import { Edit, SimpleForm, TextInput } from 'react-admin'

import { EditToolbar } from '@/components/edit-toolbar'
import { FormUnsavedWork } from '@/components/form-unsaved-work'

export const TopicEdit = () => (
  <Edit mutationMode="pessimistic">
    <SimpleForm toolbar={<EditToolbar />}>
      <FormUnsavedWork />
      <TextInput source="name" />
    </SimpleForm>
  </Edit>
)
