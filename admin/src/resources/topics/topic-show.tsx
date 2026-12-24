import { DateField, SimpleShowLayout, TextField } from 'react-admin'

import { Show } from '@/components/pages'

export const TopicShow = () => (
  <Show>
    <SimpleShowLayout>
      <TextField source="name" />
      <DateField source="created_at" showTime />
    </SimpleShowLayout>
  </Show>
)
