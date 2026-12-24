import { NumberInput, ReferenceInput, required, SelectInput, SimpleForm, TextInput } from 'react-admin'

import { FormUnsavedWork } from '@/components/form-unsaved-work'
import { MarkdownInput } from '@/components/inputs/markdown-input'
import { Create } from '@/components/pages'
import { requiredText } from '@/lib/required-text'

import { ExamplesInput } from './examples-input'
import { sectionKindChoices } from './section-kinds'

export const LessonContentCreate = () => {
  return (
    <Create redirect={(_, __, data) => (data?.lesson_id ? `/lessons/${data.lesson_id}` : '/lesson_contents')}>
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
