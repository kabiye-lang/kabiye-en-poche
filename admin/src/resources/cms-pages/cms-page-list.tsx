import {
  BooleanField,
  CreateButton,
  Datagrid,
  EditButton,
  ExportButton,
  NumberField,
  TextField,
  TopToolbar,
} from 'react-admin'

import { List } from '@/components/pages'

const CmsPageListActions = () => (
  <TopToolbar>
    <CreateButton />
    <ExportButton />
  </TopToolbar>
)

export const CmsPageList = () => (
  <List actions={<CmsPageListActions />} sort={{ field: 'sort_order', order: 'ASC' }}>
    <Datagrid rowClick="edit" bulkActionButtons={false}>
      <TextField source="slug" />
      <TextField source="title_en" label="Title (EN)" />
      <TextField source="title_fr" label="Title (FR)" />
      <NumberField source="sort_order" />
      <BooleanField source="is_active" />
      <EditButton />
    </Datagrid>
  </List>
)
