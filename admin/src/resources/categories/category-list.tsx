import { CreateButton, Datagrid, EditButton, ExportButton, ReferenceField, TextField, TopToolbar } from 'react-admin'

import { List } from '@/components/pages'

const CategoryListActions = () => (
  <TopToolbar>
    <CreateButton />
    <ExportButton />
  </TopToolbar>
)

export const CategoryList = () => (
  <List actions={<CategoryListActions />}>
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="name" />
      <ReferenceField source="parent_category" reference="categories" link="show" />
      <EditButton />
    </Datagrid>
  </List>
)
