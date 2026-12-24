import { useEffect, useRef } from 'react'

/** A ref that is true while the page is on screen. A save that ends later must not move the editor. */
export function useMounted() {
  const mounted = useRef(false)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  return mounted
}
