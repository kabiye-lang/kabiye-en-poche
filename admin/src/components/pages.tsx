import type { ReactNode } from 'react'
import type { CreateProps, EditProps, ListProps, RaRecord, ShowProps } from 'react-admin'

import {
  Pagination,
  Create as RaCreate,
  Edit as RaEdit,
  List as RaList,
  Show as RaShow,
  useEditContext,
  useListContext,
  useNotify,
  useRedirect,
  useResourceContext,
  useResourceDefinition,
  useShowContext,
  useTranslate,
} from 'react-admin'
import { useParams } from 'react-router-dom'

import { Button } from '@/components/ui/button'
import { useMounted } from '@/hooks/use-mounted'
import { errorCode } from '@/lib/error-message'

/** The row does not exist: React-admin says so and opens the list. */
const isMissing = (error: unknown) => errorCode(error) === 'PGRST116'

interface LoadedProps {
  error: unknown
  /** Something is on screen already: it stays when a later load fails. */
  hasData: boolean
  refetch: () => unknown
  children: ReactNode
}

function Loaded({ error, hasData, refetch, children }: LoadedProps) {
  return (
    <>
      {error && !isMissing(error) ? (
        <div role="alert" className="flex flex-wrap items-center gap-4 p-4 text-sm">
          <p>{hasData ? 'Could not load the latest version.' : 'Could not load this page.'}</p>
          <Button type="button" variant="outline" size="sm" onClick={() => void refetch()}>
            Try again
          </Button>
        </div>
      ) : null}
      {error && !hasData ? null : children}
    </>
  )
}

/** The rows of a list, or its load error. Put it around the `Datagrid`. */
export function LoadedList({ children }: { children: ReactNode }) {
  const { error, data, refetch } = useListContext()
  return (
    <Loaded error={error} hasData={data !== undefined} refetch={refetch}>
      {children}
    </Loaded>
  )
}

/** No page numbers under a list that did not load. */
export function ListPagination() {
  const { error, data } = useListContext()
  return error && !data ? null : <Pagination />
}

export const List = ({ children, ...props }: ListProps) => (
  <RaList pagination={<ListPagination />} {...props}>
    <LoadedList>{children}</LoadedList>
  </RaList>
)

/** Replaces React-admin's answer to every failed load, which is "does not exist" and a jump to the list. */
function useLoadFailure() {
  const notify = useNotify()
  const redirect = useRedirect()
  const resource = useResourceContext()
  return (error: Error) => {
    if (isMissing(error)) {
      notify('ra.notification.item_doesnt_exist', { type: 'error' })
      redirect('list', resource)
    } else {
      notify(error.message, { type: 'error' })
    }
  }
}

function LoadedRecord({ use, children }: { use: typeof useEditContext | typeof useShowContext; children: ReactNode }) {
  const { error, record, refetch } = use()
  return (
    <Loaded error={error} hasData={record !== undefined} refetch={refetch}>
      {children}
    </Loaded>
  )
}

export function Show({ children, ...props }: Omit<ShowProps, 'queryOptions' | 'render'>) {
  const onError = useLoadFailure()
  return (
    <RaShow
      {...props}
      queryOptions={{ onError }}
      render={() => <LoadedRecord use={useShowContext}>{children}</LoadedRecord>}
    />
  )
}

/** React-admin's answer to a save, without the redirect when the editor has left the form meanwhile. */
function useSaved(kind: 'created' | 'updated', redirectTo: EditProps['redirect']) {
  const mounted = useMounted()
  const notify = useNotify()
  const redirect = useRedirect()
  const translate = useTranslate()
  const resource = useResourceContext()
  return (data: RaRecord) => {
    notify(`resources.${resource}.notifications.${kind}`, {
      type: 'info',
      messageArgs: { smart_count: 1, _: translate(`ra.notification.${kind}`, { smart_count: 1 }) },
    })
    if (mounted.current) redirect(redirectTo ?? 'list', resource, data.id, data)
  }
}

type EditPageProps = Pick<EditProps, 'actions' | 'children' | 'mutationMode' | 'redirect'>

function EditPage({ children, redirect, ...props }: EditPageProps) {
  const onError = useLoadFailure()
  const onSuccess = useSaved('updated', redirect)
  return (
    <RaEdit
      {...props}
      queryOptions={{ onError }}
      mutationOptions={{ onSuccess }}
      render={({ record, error }) => (
        <LoadedRecord use={useEditContext}>{record || error ? children : <p className="p-4">&nbsp;</p>}</LoadedRecord>
      )}
    />
  )
}

/** The key gives each record its own form, so a save that ends late finds its form gone. */
export function Edit(props: EditPageProps) {
  const { id } = useParams()
  return <EditPage key={id} {...props} />
}

export function Create({ redirect, ...props }: Omit<CreateProps, 'mutationOptions'>) {
  const { hasEdit, hasShow } = useResourceDefinition()
  const onSuccess = useSaved('created', redirect ?? (hasEdit ? 'edit' : hasShow ? 'show' : 'list'))
  return <RaCreate {...props} mutationOptions={{ onSuccess }} />
}
