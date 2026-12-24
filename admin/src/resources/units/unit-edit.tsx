import { NumberInput, SelectInput, SimpleForm, TextInput } from 'react-admin'

import { EditToolbar } from '@/components/edit-toolbar'
import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { Edit } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

const unitStatusChoices = [
  { id: 'available', name: 'Available' },
  { id: 'coming_soon', name: 'Coming Soon' },
  { id: 'maintenance', name: 'Maintenance' },
  { id: 'disabled', name: 'Disabled' },
]

export const UnitEdit = () => (
  <Edit mutationMode="pessimistic">
    <SimpleForm toolbar={<EditToolbar />}>
      <FormUnsavedWork />
      <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
      <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
      <TextInput source="code" validate={[requiredText()]} />
      <TextInput source="description_en" label="Description (EN)" multiline />
      <TextInput source="description_fr" label="Description (FR)" multiline />
      <NumberInput source="position" />
      <SelectInput source="status" choices={unitStatusChoices} />
    </SimpleForm>
  </Edit>
)
