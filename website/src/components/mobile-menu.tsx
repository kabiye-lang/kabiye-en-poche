import { useEffect, useRef, useState } from "react";

type MobileMenuProps = {
  label: string;
  links: { label: string; href: string }[];
};

const CONTROL = "a, button, input, select, textarea, [tabindex]";

/** The header's links below `md`: a plain disclosure, not a `role="menu"`. The panel hangs
    from the nearest positioned ancestor, which must be the sticky header. */
export default function MobileMenu({ label, links }: MobileMenuProps) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let keepsFocus = false;

    // On the document, because Safari does not focus a button on a click.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || panel.current?.hidden) return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointerDown = (event: PointerEvent) => {
      keepsFocus = false;
      const target = event.target as Element;
      if (panel.current?.hidden) return;
      if (panel.current?.contains(target) || button.current?.contains(target)) return;
      setOpen(false);
      if (target.closest(CONTROL)) return;
      keepsFocus = true;
      button.current?.focus();
    };
    // The mousedown that follows a press on plain page would take the focus away again.
    const onMouseDown = (event: MouseEvent) => {
      if (keepsFocus) event.preventDefault();
    };
    // Tailwind's `md`, where the header shows its own links.
    const wide = window.matchMedia("(min-width: 48rem)");
    const onWidthChange = () => setOpen(false);

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("mousedown", onMouseDown);
    wide.addEventListener("change", onWidthChange);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mousedown", onMouseDown);
      wide.removeEventListener("change", onWidthChange);
    };
  }, []);

  return (
    <div className="md:hidden">
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="site-menu"
        onClick={() => setOpen(!open)}
        className="border-ink text-ink min-h-11 rounded-full border-[1.5px] px-[16px] py-2 text-[0.875rem] font-semibold"
      >
        {label}
      </button>
      {/* `100%` is the height of the header, so the panel ends at the bottom of the screen. */}
      <div
        ref={panel}
        id="site-menu"
        hidden={!open}
        className="border-line bg-paper absolute inset-x-0 top-full max-h-[calc(100dvh-100%)] overflow-y-auto overscroll-contain border-y px-[32px] py-2"
      >
        {links.map((link) => (
          <a
            key={link.href}
            href={link.href}
            onClick={() => setOpen(false)}
            className="text-ink flex min-h-11 items-center text-[1.0625rem]"
          >
            {link.label}
          </a>
        ))}
      </div>
    </div>
  );
}
