import { useEffect, useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'

/** Movement that CSS alone cannot do. Everything here stands still under prefers-reduced-motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Same curve as --spring in styles.css. */
const SPRING = 'cubic-bezier(.22, 1, .36, 1)'
/** For a picture that was at rest: it sets off before it lands softly, instead of being half way in the first frame. */
const GLIDE = 'cubic-bezier(.32, .72, 0, 1)'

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

/** Rows of a list (known by `data-row`) that change places slide there instead of jumping, new ones fade in. `held` is
 *  what was just let go of (a row, or a category with its rows): it lands as one piece above the others and only then
 *  loses its raised look. `then` runs before the new places are measured. */
export function glideRows(list: Element, change: () => void, { held, then }: { held?: HTMLElement; then?: () => void } = {}) {
  const rows = () => [...list.querySelectorAll<HTMLElement>('[data-row]')].map((el) => ({ el, id: el.dataset.row!, top: el.getBoundingClientRect().top }))
  const before = rows()
  const was = new Map(before.map((r) => [r.id, r.top]))
  const above = new Set(before.filter((r) => held?.contains(r.el)).map((r) => r.id))
  const look = held && getComputedStyle(held)
  const raised = look && { backgroundColor: look.backgroundColor, boxShadow: look.boxShadow }
  flushSync(change)
  then?.()
  if (calm()) return
  let landed = false
  for (const { el, id, top } of rows()) {
    const from = was.get(id)
    if (from === undefined) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); continue }
    if (above.has(id)) {
      // A deck dropped into another category is a new element there, a category stays the one it was.
      if (!landed) (held!.isConnected ? held! : el).animate([{ transform: `translateY(${from - top}px)`, zIndex: 4, ...raised }, { transform: 'none', zIndex: 4 }], { duration: 340, easing: SPRING })
      landed = true
    } else if (Math.abs(from - top) >= 1) {
      el.animate([{ transform: `translateY(${from - top}px)`, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration: 340, easing: SPRING })
    }
  }
}

/** A row closes before it leaves its list, one that comes back opens, so what is below follows instead of jumping. */
export async function foldRow(row: HTMLElement, open = false) {
  if (calm()) return
  await row.animate(
    [{ height: `${row.offsetHeight}px`, overflow: 'clip' }, { height: 0, paddingBlock: 0, opacity: 0, overflow: 'clip' }],
    { duration: 220, easing: 'ease', direction: open ? 'reverse' : 'normal', fill: open ? 'none' : 'forwards' },
  ).finished
}

/** The part of the page an element scrolls in cuts it off: only what is really in sight counts. */
function inSight(el: Element, r: DOMRect) {
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (!r.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false
  const pane = el.closest('.binder-scroll, .list, .deck-accordion, .main')?.getBoundingClientRect()
  return !pane || (y > pane.top && y < pane.bottom)
}

/** A card's picture on the page: where it is, how round its corners are (top, bottom) and, when it is not the thumbnail,
 *  its file. */
export type Spot = { at: DOMRect; round: [number, number]; src?: string }
export function spotOf(el: Element): Spot {
  const { borderTopLeftRadius: top, borderBottomLeftRadius: bottom } = getComputedStyle(el)
  return { at: el.getBoundingClientRect(), round: [parseFloat(top) || 0, parseFloat(bottom) || 0] }
}

/** Where a card's picture is on the page (tile or row, the one under the pointer first), null when it is out of sight. */
export function artOnPage(id: string): Spot | null {
  const found = [...document.querySelectorAll(`[data-card-id="${CSS.escape(id)}"]`)]
    .filter((el) => !el.closest('.card-lightbox'))
    .map((el) => {
      // On a tile the picture ends at the top corners of the tile, which cuts it off.
      const art = el.querySelector('.art')
      return { el, spot: art ? { ...spotOf(art), round: [spotOf(el).round[0], 0] as Spot['round'] } : spotOf(el.querySelector('img') ?? el) }
    })
    .filter(({ el, spot }) => inSight(el, spot.at))
  return (found.find(({ el }) => el.matches(':hover')) ?? found[0])?.spot ?? null
}

let landing: (() => void) | null = null
/** Ends a flight at once, for when the next card is already asked for. */
export const land = () => landing?.()
export const flying = () => landing != null

/**
 * A card's picture flies from one place on the page to another, above everything. The picture is laid out at the
 * larger of the two sizes, so it stays sharp. `onLand` runs once, also when the flight is cut short. Returns the
 * function that ends this flight, and only this one.
 */
export function fly(src: string, from: Spot, to: Spot, ms: number, onLand?: () => void) {
  land()
  const base = from.at.width > to.at.width ? from.at : to.at
  const place = ({ at }: Spot) => `translate(${at.left - base.left}px, ${at.top - base.top}px) scale(${at.width / base.width}, ${at.height / base.height})`
  // The corners shrink with the picture, so they start and end as round as what is there on the page.
  const corner = ({ at, round: [top, bottom] }: Spot) => [top, top, bottom, bottom].map((r) => `${(r * base.width) / at.width}px`).join(' ')
  const img = new Image()
  img.decoding = 'sync'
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
  const timing = { duration: ms, easing: GLIDE, fill: 'forwards' } as const
  // Two animations: the corners must not keep the flight itself off the compositor.
  img.animate([{ borderRadius: corner(from) }, { borderRadius: corner(to) }], timing)
  img.animate([{ transform: place(from) }, { transform: place(to) }], timing).finished.then(done, done)
  return done
}

/** True when there is a flight to see: not under reduced motion. */
export const canFly = () => !calm()

/**
 * Closing windows fade out instead of vanishing. Every window of the app is a `.card-lightbox`; React has already let
 * go of the element when it leaves the page, so it goes back for a moment as a picture nobody can click. Code that
 * asks for open windows has to leave out `.leaving`. `onClose` runs for every window that closes.
 */
export function fadeClosedWindows(root: HTMLElement, onClose: () => void) {
  // Taken off the page, a scrolled window would jump back to its top.
  const scrolled = new WeakMap<Node, number>()
  root.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.closest('.card-lightbox')) scrolled.set(e.target, e.target.scrollTop) }, { capture: true, passive: true })
  new MutationObserver((changes) => {
    for (const c of changes) for (const node of c.removedNodes) {
      if (!(node instanceof HTMLElement) || node.isConnected || !node.classList.contains('card-lightbox')) continue
      onClose()
      if (calm()) continue
      node.classList.add('leaving')
      node.inert = true
      document.body.append(node)
      for (const el of [node, ...node.querySelectorAll('*')]) if (scrolled.has(el)) el.scrollTop = scrolled.get(el)!
      const gone = () => node.remove()
      node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone)
    }
  }).observe(root, { childList: true, subtree: true })
}
