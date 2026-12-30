import { useEffect, useLayoutEffect, useRef } from 'react'

/** Movement that CSS alone cannot do. Everything here stands still under prefers-reduced-motion. */
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Same curve as --spring in styles.css. */
const SPRING = 'cubic-bezier(.22, 1, .36, 1)'

/** A count that rolls in from below when it grows and from above when it shrinks, so a click on + or − is seen. */
export function Count({ n, className }: { n: number; className?: string }) {
  const el = useRef<HTMLElement>(null)
  const was = useRef(n)
  useEffect(() => {
    if (was.current === n) return
    const from = n > was.current ? 9 : -9
    was.current = n
    if (!calm()) el.current?.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: SPRING })
  }, [n])
  return <b ref={el} className={className}>{n}</b>
}

/** A sum that counts up or down to its new value. React always holds the final text; only the frames between differ. */
export function RollingSum({ value, format }: { value: number; format: (n: number) => string }) {
  const el = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const text = useRef(format)
  text.current = format
  useLayoutEffect(() => {
    const from = shown.current
    if (from === value || !el.current || calm()) { shown.current = value; return }
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 600))
      shown.current = p === 1 ? value : from + (value - from) * (1 - (1 - p) ** 3)
      if (el.current) el.current.textContent = text.current(shown.current)
      if (p < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => cancelAnimationFrame(frame)
  }, [value])
  return <span ref={el}>{format(value)}</span>
}

/** The part of the page an element scrolls in cuts it off: only what is really in sight counts. */
function inSight(el: Element, r: DOMRect) {
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (!r.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false
  const pane = el.closest('.binder-scroll, .list, .deck-accordion, .main')?.getBoundingClientRect()
  return !pane || (y > pane.top && y < pane.bottom)
}

/** Where a card's picture is on the page (tile or row, the one under the pointer first), null when it is out of sight. */
export function artOnPage(id: string): DOMRect | null {
  const found = [...document.querySelectorAll(`[data-card-id="${CSS.escape(id)}"]`)]
    .filter((el) => !el.closest('.card-lightbox'))
    .map((el) => ({ el, r: (el.querySelector('.art') ?? el).getBoundingClientRect() }))
    .filter(({ el, r }) => inSight(el, r))
  return (found.find(({ el }) => el.matches(':hover')) ?? found[0])?.r ?? null
}

let landing: (() => void) | null = null
/** Ends a flight at once, for when the next card is already asked for. */
export const land = () => landing?.()

/**
 * A card's picture flies from one place on the page to another, above everything. The picture is laid out at the
 * larger of the two sizes, so it stays sharp. `onLand` runs once, also when the flight is cut short. Returns the
 * function that ends this flight, and only this one.
 */
export function fly(src: string, from: DOMRect, to: DOMRect, ms: number, onLand?: () => void) {
  land()
  const base = from.width > to.width ? from : to
  const at = (r: DOMRect) => `translate(${r.left - base.left}px, ${r.top - base.top}px) scale(${r.width / base.width}, ${r.height / base.height})`
  const img = new Image()
  img.src = src
  img.alt = ''
  img.className = 'art-flight'
  Object.assign(img.style, { left: `${base.left}px`, top: `${base.top}px`, width: `${base.width}px`, height: `${base.height}px` })
  document.body.append(img)
  const done = () => {
    if (landing !== done) return
    landing = null
    img.remove()
    onLand?.()
  }
  landing = done
  img.animate([{ transform: at(from) }, { transform: at(to) }], { duration: ms, easing: SPRING, fill: 'forwards' }).finished.then(done, done)
  return done
}

/** True when there is a flight to see: not under reduced motion. */
export const canFly = () => !calm()

/**
 * Closing windows fade out instead of vanishing. Every window of the app is a `.card-lightbox`; React has already let
 * go of the element when it leaves the page, so it goes back for a moment as a picture nobody can click. Code that
 * asks for open windows has to leave out `.leaving`.
 */
export function fadeClosedWindows(root: HTMLElement) {
  // Taken off the page, a scrolled window would jump back to its top.
  const scrolled = new WeakMap<Node, number>()
  root.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.closest('.card-lightbox')) scrolled.set(e.target, e.target.scrollTop) }, { capture: true, passive: true })
  new MutationObserver((changes) => {
    if (calm()) return
    for (const c of changes) for (const node of c.removedNodes) {
      if (!(node instanceof HTMLElement) || node.isConnected || !node.classList.contains('card-lightbox')) continue
      node.classList.add('leaving')
      node.inert = true
      document.body.append(node)
      for (const el of [node, ...node.querySelectorAll('*')]) if (scrolled.has(el)) el.scrollTop = scrolled.get(el)!
      const gone = () => node.remove()
      node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone)
    }
  }).observe(root, { childList: true, subtree: true })
}
