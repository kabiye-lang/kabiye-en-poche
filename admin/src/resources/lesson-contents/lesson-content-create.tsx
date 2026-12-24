import {
  Create,
  NumberInput,
  ReferenceInput,
  required,
  SelectInput,
  SimpleForm,
  TextInput,
  useNotify,
  useRedirect,
} from 'react-admin'
import { useLocation } from 'react-router-dom'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { requiredText } from '@/lib/required-text'

import { ExamplesInput } from './examples-input'
import { sectionKindChoices } from './section-kinds'

export const LessonContentCreate = () => {
  const notify = useNotify()
  const redirect = useRedirect()
  const location = useLocation()
  const fromLesson = (location.state as { record?: { lesson_id?: string } })?.record?.lesson_id

  return (
    <Create
      mutationOptions={{
        onSuccess: (data) => {
          notify('ra.notification.created')
          if (fromLesson || data?.lesson_id) {
            redirect(`/lessons/${data?.lesson_id ?? fromLesson}`)
          } else {
            redirect('list', 'lesson_contents')
          }
        },
      }}
    >
      <SimpleForm>
        <FormUnsavedWork />
        <ReferenceInput source="lesson_id" reference="lessons">
          <SelectInput optionText="title_en" validate={[required()]} />
        </ReferenceInput>
        <TextInput source="title_en" label="Title (EN)" validate={[requiredText()]} />
        <TextInput source="title_fr" label="Title (FR)" validate={[requiredText()]} />
        <NumberInput source="position" defaultValue={0} />
        <SelectInput source="kind" label="Kind" choices={sectionKindChoices} defaultValue="prose" />

        <MarkdownInput source="content_en" label="Content (EN)" validate={[requiredText()]} />
        <MarkdownInput source="content_fr" label="Content (FR)" validate={[requiredText()]} />

        <ExamplesInput label="Examples" defaultValue={[]} />
      </SimpleForm>
    </Create>
  )
}
