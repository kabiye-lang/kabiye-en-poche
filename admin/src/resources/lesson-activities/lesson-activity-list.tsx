import {
  AutocompleteInput,
  CreateButton,
  Datagrid,
  EditButton,
  ExportButton,
  NumberField,
  ReferenceField,
  ReferenceInput,
  TextField,
  TopToolbar,
} from 'react-admin'

import { List } from '@/components/pages'

const LessonActivityListActions = () => (
  <TopToolbar>
    <CreateButton />
    <ExportButton />
  </TopToolbar>
)

const lessonActivityFilters = [
  <ReferenceInput
    key="lesson_id"
    source="lesson_id"
    reference="lessons"
    sort={{ field: 'title_en', order: 'ASC' }}
    alwaysOn
  >
    <AutocompleteInput
      optionText="title_en"
      label="Lesson"
      filterToQuery={(text: string) => ({ 'title_en@ilike': text })}
    />
  </ReferenceInput>,
]

export const LessonActivityList = () => (
  <List
    actions={<LessonActivityListActions />}
    filters={lessonActivityFilters}
    sort={{ field: 'position', order: 'ASC' }}
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <ReferenceField source="lesson_id" reference="lessons" link="show" />
      <TextField source="activity_type" label="Type" />
      <TextField source="question_en" label="Question (EN)" />
      <NumberField source="position" />
      <EditButton />
    </Datagrid>
  </List>
)
