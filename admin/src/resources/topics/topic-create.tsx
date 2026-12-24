import { Create, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { requiredText } from '@/lib/required-text'

export const TopicCreate = () => (
  <Create>
    <SimpleForm>
      <FormUnsavedWork />
      <TextInput source="name" validate={[requiredText()]} />
    </SimpleForm>
  </Create>
)
