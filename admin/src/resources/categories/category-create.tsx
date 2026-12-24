import { ReferenceInput, SelectInput, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { Create } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

export const CategoryCreate = () => (
  <Create>
    <SimpleForm>
      <FormUnsavedWork />
      <TextInput source="name" validate={[requiredText()]} />
      <ReferenceInput source="parent_category" reference="categories">
        <SelectInput optionText="name" />
      </ReferenceInput>
    </SimpleForm>
  </Create>
)
