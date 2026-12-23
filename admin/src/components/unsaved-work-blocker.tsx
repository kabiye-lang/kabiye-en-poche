import type { BlockerFunction } from 'react-router-dom'

import { useEffect } from 'react'
import { useBlocker } from 'react-router-dom'

import { confirmLeave, hasUnsavedWork } from '@/hooks/use-unsaved-work'

/** The tabs of a lesson are one page: /lessons/<id> and /lessons/<id>/1. */
const page = (pathname: string) => pathname.replace(/^(\/lessons\/[^/]+)\/\d{1,2}$/, '$1')

const leavesUnsavedWork: BlockerFunction = ({ currentLocation, nextLocation }) =>
  hasUnsavedWork() && page(currentLocation.pathname) !== page(nextLocation.pathname)

/** Asks before unsaved work is lost. The router allows one blocker, so the app has only this one. */
export function UnsavedWorkBlocker() {
  const blocker = useBlocker(leavesUnsavedWork)

  useEffect(() => {
    if (blocker.state !== 'blocked') return
    // One tick later, a form that was reset together with the redirect is off the list.
    const timer = setTimeout(() => {
      if (confirmLeave()) blocker.proceed()
      else blocker.reset()
    }, 0)
    return () => clearTimeout(timer)
  }, [blocker])

  // Refresh, close, or a link out of the admin: the browser asks its own question.
  useEffect(() => {
    const askBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedWork()) event.preventDefault()
    }
    window.addEventListener('beforeunload', askBeforeUnload)
    return () => window.removeEventListener('beforeunload', askBeforeUnload)
  }, [])

  return null
}
