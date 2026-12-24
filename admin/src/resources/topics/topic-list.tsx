import { CreateButton, Datagrid, EditButton, ExportButton, TextField, TopToolbar } from 'react-admin'

import { List } from '@/components/pages'

const TopicListActions = () => (
  <TopToolbar>
    <CreateButton />
    <ExportButton />
  </TopToolbar>
)

export const TopicList = () => (
  <List actions={<TopicListActions />}>
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="name" />
      <EditButton />
    </Datagrid>
  </List>
)
