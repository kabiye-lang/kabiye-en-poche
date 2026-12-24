import { CreateButton, Datagrid, EditButton, ExportButton, List, TextField, TopToolbar } from 'react-admin'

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
