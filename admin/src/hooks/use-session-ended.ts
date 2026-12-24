import { useSyncExternalStore } from 'react'

let ended = false
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** True when the session ended while the editor had unsaved work, until the next sign-out or sign-in. */
export const isSessionEnded = () => ended

export function setSessionEnded(value: boolean) {
  ended = value
  listeners.forEach((listener) => listener())
}

export const useSessionEnded = () => useSyncExternalStore(subscribe, isSessionEnded)
