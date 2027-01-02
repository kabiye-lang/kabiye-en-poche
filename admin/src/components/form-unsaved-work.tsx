import type { Middleware } from 'ra-core'

import { useCallback, useState } from 'react'
import { flushSync } from 'react-dom'
import { useFormState, useWatch } from 'react-hook-form'

import { useRecordFromLocation, useRegisterMutationMiddleware, useSaveContext } from 'ra-core'

import { useSaveLock } from '@/hooks/use-save-lock'
import { useUnsavedWork } from '@/hooks/use-unsaved-work'

type Mutate = (resource: string, params: unknown) => Promise<unknown>

/** Put this inside a React-admin form: no unsaved work is lost by leaving it or by saving it. */
export function FormUnsavedWork() {
  // Not isDirty: it can be true on an untouched form.
  const { dirtyFields } = useFormState()
  // "Create" on a lesson prefills lesson_id, and the form then counts it as changed.
  const prefilled = useRecordFromLocation()
  const values = useWatch()
  const { release, otherWork } = useUnsavedWork(
    Object.keys(dirtyFields).some((name) => prefilled?.[name] === undefined || values[name] !== prefilled[name])
  )

  // `saving` also covers a save that waits for the network. `running` stays true after a
  // success: the page leaves, and text typed before that would be lost.
  const { saving } = useSaveContext()
  const [running, setRunning] = useState(false)
  const formRef = useSaveLock<HTMLFormElement>(Boolean(saving) || running)

  // Runs around the save, before its redirect. When it throws, nothing is off the list.
  const guardSave = useCallback<Middleware<Mutate>>(
    async (resource, params, next) => {
      flushSync(() => setRunning(true))
      try {
        // Null after the form has left: a save that waited offline runs then, and the other
        // work belongs to the page that is open now.
        const discardOtherWork = formRef.current ? otherWork() : null
        if (
          discardOtherWork &&
          !window.confirm('You have a recording that is not uploaded. Save this page and lose it?')
        ) {
          throw new Error('Nothing was saved. Upload or remove the recording first.')
        }
        const result = await next(resource, params)
        discardOtherWork?.()
        release()
        return result
      } catch (err) {
        setRunning(false)
        throw err
      }
    },
    [formRef, otherWork, release]
  )
  useRegisterMutationMiddleware(guardSave)

  // React-admin gives no ref to its form.
  const findForm = useCallback(
    (element: HTMLElement | null) => {
      formRef.current = element?.closest('form') ?? null
    },
    [formRef]
  )
  return <span ref={findForm} hidden />
}
