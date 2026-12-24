import { NumberInput, ReferenceInput, required, SelectInput, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { Create } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

const difficultyChoices = [
  { id: 'beginner', name: 'Beginner' },
  { id: 'intermediate', name: 'Intermediate' },
  { id: 'advanced', name: 'Advanced' },
]

const statusChoices = [
  { id: 'available', name: 'Available' },
  { id: 'coming_soon', name: 'Coming Soon' },
  { id: 'maintenance', name: 'Maintenance' },
  { id: 'disabled', name: 'Disabled' },
]

export const LessonCreate = () => (
  <Create redirect="edit">
    <SimpleForm>
      <FormUnsavedWork />
      <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
      <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
      <ReferenceInput source="unit_id" reference="units" sort={{ field: 'position', order: 'ASC' }}>
        <SelectInput optionText="title_en" validate={[required()]} />
      </ReferenceInput>
      <SelectInput source="difficulty" choices={difficultyChoices} defaultValue="beginner" />
      <SelectInput source="status" choices={statusChoices} defaultValue="available" />
      <NumberInput source="position" defaultValue={0} />
    </SimpleForm>
  </Create>
)
