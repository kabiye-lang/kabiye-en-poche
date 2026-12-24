import { useLayoutEffect, useRef } from 'react'

/**
 * Makes an element inert while `locked` is true, so that nothing typed during a save is lost.
 * A disabled fieldset is not enough: the selects and the Markdown editor ignore it. After a
 * refused save, focus goes back to where it was. Returns the ref for the element.
 */
export function useSaveLock<T extends HTMLElement>(locked: boolean) {
  const area = useRef<T>(null)
  const focused = useRef<Element | null>(null)

  // A layout effect: no key press can come between the render and the lock.
  useLayoutEffect(() => {
    area.current?.toggleAttribute('inert', locked)
    if (locked) {
      const active = document.activeElement
      focused.current = active
      if (active instanceof HTMLElement && area.current?.contains(active)) active.blur()
      return
    }
    // Not when the editor has moved on, for example to the menu.
    if (focused.current instanceof HTMLElement && document.activeElement === document.body) focused.current.focus()
    focused.current = null
  }, [locked])

  return area
}
