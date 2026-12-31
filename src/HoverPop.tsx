import { useEffect, useRef, type ReactNode } from 'react'

/** So long the pointer may be away before the window closes: enough for the way from the label into it. */
const GRACE = 180

/** A label that shows a small window while the pointer or the keyboard focus is on it. The window lies over the whole app
 *  (popover), so no scrolling list cuts it off, and goes to where there is room (`.hover-pop` in styles.css). */
export function HoverPop({ className, label, title, children }: { className: string; label: ReactNode; title: string; children: ReactNode }) {
  const pop = useRef<HTMLSpanElement>(null)
  const timer = useRef(0)
  const show = () => {
    window.clearTimeout(timer.current)
    pop.current?.classList.remove('away')
    if (pop.current && !pop.current.matches(':popover-open')) pop.current.showPopover()
  }
  const close = () => { if (pop.current?.matches(':popover-open')) pop.current.hidePopover() }
  const hide = (after: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(close, after)
  }
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // The big picture at the pointer (`peek`) would lie on the window, so there is none over it.
  return (
    <span
      className={`hover-pop-at ${className}`}
      tabIndex={0}
      data-peek=""
      onMouseEnter={show}
      onMouseLeave={() => hide(GRACE)}
      onFocus={show}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hide(0) }}
      // What is dragged out of the window must not lie over the place it goes to. Not at once: Chromium breaks a drag
      // off when its source gets out of the way while the drag begins.
      onDragStartCapture={() => window.setTimeout(() => pop.current?.classList.add('away'))}
      onDragEndCapture={close}
    >
      {label}
      <span ref={pop} popover="manual" className="hover-pop" role="list" aria-label={title}>{children}</span>
    </span>
  )
}
