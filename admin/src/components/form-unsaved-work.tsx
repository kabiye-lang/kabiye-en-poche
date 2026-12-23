import type { Middleware } from 'ra-core'

import { useCallback } from 'react'
import { useFormState, useWatch } from 'react-hook-form'

import { useRecordFromLocation, useRegisterMutationMiddleware } from 'ra-core'

import { useUnsavedWork } from '@/hooks/use-unsaved-work'

type Mutate = (resource: string, params: unknown) => Promise<unknown>

/** Put this inside a React-admin form: the editor is asked before unsaved changes are lost. */
export function FormUnsavedWork() {
  // Not isDirty: it can be true on an untouched form.
  const { dirtyFields } = useFormState()
  // "Create" on a lesson prefills lesson_id, and the form then counts it as changed.
  const prefilled = useRecordFromLocation()
  const values = useWatch()
  const release = useUnsavedWork(
    Object.keys(dirtyFields).some((name) => prefilled?.[name] === undefined || values[name] !== prefilled[name])
  )

  // Runs around the save, before its redirect. A refused save throws, so the question stays on.
  const releaseAfterSave = useCallback<Middleware<Mutate>>(
    async (resource, params, next) => {
      const result = await next(resource, params)
      release()
      return result
    },
    [release]
  )
  useRegisterMutationMiddleware(releaseAfterSave)

  return null
}
