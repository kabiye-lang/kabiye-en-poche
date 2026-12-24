import { DateField, ReferenceField, SimpleShowLayout, TextField } from 'react-admin'

import { Show } from '@/components/pages'

export const CategoryShow = () => (
  <Show>
    <SimpleShowLayout>
      <TextField source="name" />
      <ReferenceField source="parent_category" reference="categories" link="show" />
      <DateField source="created_at" showTime />
    </SimpleShowLayout>
  </Show>
)
