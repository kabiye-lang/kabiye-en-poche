import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Link, matchPath, useLocation } from 'react-router-dom'

import { cn } from '@/lib/utils'

import UserNav from './user-nav'

const navItems = [
  { label: 'Units', link: 'units' },
  { label: 'Lessons', link: 'lessons' },
  { label: 'Audios', link: 'audios' },
  { label: 'Alphabet', link: 'alphabet_letters' },
  { label: 'CMS Pages', link: 'cms_pages' },
  { label: 'Categories', link: 'categories' },
  { label: 'Topics', link: 'topics' },
]

// Tailwind's `lg`. The links are rendered once, in the bar or in the menu, so CSS alone cannot choose.
const WIDE_SCREEN = '(min-width: 64rem)'

const onWidthChange = (notify: () => void) => {
  const query = window.matchMedia(WIDE_SCREEN)
  query.addEventListener('change', notify)
  return () => query.removeEventListener('change', notify)
}

const HomeLink = () => (
  <Link to="/" className="text-foreground hover:text-foreground/80 font-semibold transition-colors">
    Kabiyè Admin
  </Link>
)

const NavLinks = ({ className, onClick }: { className?: string; onClick?: () => void }) => {
  const location = useLocation()

  return navItems.map((item) => (
    <Link
      key={item.link}
      to={`/${item.link}`}
      onClick={onClick}
      className={cn(
        'rounded-md px-3 py-2 text-sm font-medium transition-colors',
        matchPath(`/${item.link}/*`, location.pathname)
          ? 'bg-accent text-accent-foreground'
          : 'text-muted-foreground hover:text-foreground hover:bg-accent/50',
        className
      )}
    >
      {item.label}
    </Link>
  ))
}

const NarrowHeader = () => {
  const [open, setOpen] = useState(false)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    // On the document, because Safari does not focus a button on a click.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [open])

  return (
    <>
      <div className="flex items-center justify-between px-4">
        <HomeLink />
        <button
          ref={button}
          type="button"
          aria-expanded={open}
          aria-controls="admin-menu"
          onClick={() => setOpen(!open)}
          className="hover:bg-accent h-11 rounded-md border px-4 text-sm font-medium"
        >
          Menu
        </button>
      </div>
      {open && (
        <div
          id="admin-menu"
          className="mt-2 max-h-[calc(100dvh-4.25rem)] overflow-y-auto overscroll-contain border-t border-border px-4 py-2"
        >
          <nav className="flex flex-col">
            <NavLinks className="flex h-11 items-center" onClick={() => setOpen(false)} />
          </nav>
          <div className="mt-2 border-t border-border pt-3 pb-1">
            <UserNav />
          </div>
        </div>
      )}
    </>
  )
}

const Header = () => {
  const location = useLocation()
  const wide = useSyncExternalStore(onWidthChange, () => window.matchMedia(WIDE_SCREEN).matches)

  return (
    <div className="bg-opacity-90 fixed top-0 right-0 left-0 z-50 bg-white py-2 shadow-md">
      {wide ? (
        <div className="container mx-auto flex items-center justify-between">
          <nav className="flex items-center gap-6">
            <HomeLink />
            <div className="flex gap-1">
              <NavLinks />
            </div>
          </nav>
          <UserNav />
        </div>
      ) : (
        // The key closes the menu on every navigation, "back" too.
        <NarrowHeader key={location.key} />
      )}
    </div>
  )
}

export default Header
