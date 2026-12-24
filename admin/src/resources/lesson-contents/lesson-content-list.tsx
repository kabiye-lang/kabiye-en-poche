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

const LessonContentListActions = () => (
  <TopToolbar>
    <CreateButton />
    <ExportButton />
  </TopToolbar>
)

const lessonContentFilters = [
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

export const LessonContentList = () => (
  <List
    actions={<LessonContentListActions />}
    filters={lessonContentFilters}
    sort={{ field: 'position', order: 'ASC' }}
  >
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <ReferenceField source="lesson_id" reference="lessons" link="show" />
      <TextField source="title_en" label="Title (EN)" />
      <NumberField source="position" />
      <EditButton />
    </Datagrid>
  </List>
)
