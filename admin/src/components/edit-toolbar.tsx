import { DeleteButton, SaveButton, Toolbar, ToolbarClasses } from 'react-admin'

import { discardAfterDelete } from '@/hooks/use-unsaved-work'

/** React-admin's default form toolbar, with a delete that asks nothing about the deleted row. */
export const EditToolbar = () => (
  <Toolbar>
    <div className={ToolbarClasses.defaultToolbar}>
      <SaveButton />
      <DeleteButton mutationOptions={discardAfterDelete} />
    </div>
  </Toolbar>
)
