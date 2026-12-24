import {
  Button,
  DeleteButton,
  NumberInput,
  ReferenceInput,
  required,
  SaveButton,
  SelectInput,
  SimpleForm,
  TextInput,
  Toolbar,
  TopToolbar,
  useRecordContext,
  useRedirect,
} from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { ActivityDataFormInput, validateActivityData } from '@/components/inputs/activity-data-form'
import { Edit } from '@/components/pages'
import { discardAfterDelete } from '@/hooks/use-unsaved-work'

const LessonActivityEditActions = () => {
  const record = useRecordContext()
  const redirect = useRedirect()
  return (
    <TopToolbar>
      <Button
        label="Cancel"
        onClick={() => redirect(record?.lesson_id ? `/lessons/${record.lesson_id}/2` : '/lesson_activities')}
      />
    </TopToolbar>
  )
}

const LessonActivityEditToolbar = () => {
  const record = useRecordContext()
  return (
    <Toolbar sx={{ justifyContent: 'space-between' }}>
      <SaveButton />
      <DeleteButton
        mutationMode="pessimistic"
        mutationOptions={discardAfterDelete}
        confirmTitle="Delete this activity?"
        confirmContent="Learners will no longer see it. This cannot be undone."
        confirmColor="warning"
        redirect={record?.lesson_id ? `/lessons/${record.lesson_id}/2` : 'list'}
      />
    </Toolbar>
  )
}

const activityTypeChoices = [
  { id: 'audio', name: 'Audio (single or conversation)' },
  { id: 'listen_choose', name: 'Listen & Choose' },
  { id: 'listen_type', name: 'Listen & Type' },
  { id: 'match_pairs', name: 'Match Pairs' },
  { id: 'order_words', name: 'Order Words' },
  { id: 'fill_blank', name: 'Fill Blank' },
  { id: 'multiple_choice', name: 'Multiple Choice' },
  { id: 'spell', name: 'Spell it (Kabiyè keyboard)' },
  { id: 'spot_letter', name: 'Spot the letter' },
  { id: 'read_choose', name: 'Read & Choose' },
  // Retired from new content, still editable so existing rows can be corrected.
  { id: 'true_false', name: 'True/False (legacy)' },
]

const DATA_HELPER = 'Fill the fields below according to the activity type. Data is stored as JSON.'

export const LessonActivityEdit = () => (
  <Edit
    mutationMode="pessimistic"
    actions={<LessonActivityEditActions />}
    redirect={(_, __, data) => (data?.lesson_id ? `/lessons/${data.lesson_id}/2` : 'list')}
  >
    <SimpleForm toolbar={<LessonActivityEditToolbar />}>
      <FormUnsavedWork />
      <ReferenceInput source="lesson_id" reference="lessons">
        <SelectInput optionText="title_en" validate={[required()]} />
      </ReferenceInput>
      <SelectInput source="activity_type" choices={activityTypeChoices} validate={[required()]} />
      <NumberInput source="position" />

      <TextInput source="instructions_en" label="Instructions (EN)" multiline />
      <TextInput source="instructions_fr" label="Instructions (FR)" multiline />
      <TextInput source="question_en" label="Question (EN)" multiline />
      <TextInput source="question_fr" label="Question (FR)" multiline />

      <ActivityDataFormInput
        source="data"
        label="Activity Data"
        helperText={DATA_HELPER}
        validate={validateActivityData}
      />
    </SimpleForm>
  </Edit>
)
