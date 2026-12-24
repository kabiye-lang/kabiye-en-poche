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
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Edit } from '@/components/pages'
import { discardAfterDelete } from '@/hooks/use-unsaved-work'
import { requiredText } from '@/lib/required-text'

import { ExamplesInput } from './examples-input'
import { sectionKindChoices } from './section-kinds'

const LessonContentEditActions = () => {
  const record = useRecordContext()
  const redirect = useRedirect()
  return (
    <TopToolbar>
      <Button
        label="Cancel"
        onClick={() => redirect(record?.lesson_id ? `/lessons/${record.lesson_id}/1` : '/lesson_contents')}
      />
    </TopToolbar>
  )
}

const LessonContentEditToolbar = () => {
  const record = useRecordContext()
  return (
    <Toolbar sx={{ justifyContent: 'space-between' }}>
      <SaveButton />
      <DeleteButton
        mutationMode="pessimistic"
        mutationOptions={discardAfterDelete}
        confirmTitle="Delete this section?"
        confirmContent="Learners will no longer see it. This cannot be undone."
        confirmColor="warning"
        redirect={record?.lesson_id ? `/lessons/${record.lesson_id}/1` : 'list'}
      />
    </Toolbar>
  )
}

export const LessonContentEdit = () => (
  <Edit
    mutationMode="pessimistic"
    actions={<LessonContentEditActions />}
    redirect={(_, __, data) => (data?.lesson_id ? `/lessons/${data.lesson_id}/1` : 'list')}
  >
    <SimpleForm toolbar={<LessonContentEditToolbar />}>
      <FormUnsavedWork />
      <ReferenceInput source="lesson_id" reference="lessons">
        <SelectInput optionText="title_en" validate={[required()]} />
      </ReferenceInput>
      <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
      <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
      <NumberInput source="position" />
      <SelectInput source="kind" label="Kind" choices={sectionKindChoices} />

      <MarkdownInput source="content_en" label="Content (EN)" validate={[requiredText()]} />
      <MarkdownInput source="content_fr" label="Content (FR)" validate={[requiredText()]} />

      <ExamplesInput label="Examples (kbp, en, fr, pronunciation, lexeme id, note, audio_url)" />
    </SimpleForm>
  </Edit>
)
