import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'

/** Movement that CSS alone cannot do. Everything here stands still under prefers-reduced-motion. */
export const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** Same curve as --spring in styles.css. */
export const SPRING = 'cubic-bezier(.22, 1, .36, 1)'
/** For a picture that was at rest: it sets off before it lands softly, instead of being half way in the first frame. */
export const GLIDE = 'cubic-bezier(.32, .72, 0, 1)'

/** A count that rolls in from below when it grows and from above when it shrinks, so a click on + or − is seen. What
 *  belongs to it ("2/3") comes along. */
export function Count({ n, className, children }: { n: number; className?: string; children?: ReactNode }) {
  const el = useRef<HTMLElement>(null)
  const was = useRef(n)
  useEffect(() => {
    if (was.current === n) return
    const from = n > was.current ? 9 : -9
    was.current = n
    if (!calm()) el.current?.animate([{ transform: `translateY(${from}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: SPRING })
  }, [n])
  return <b ref={el} className={className}>{n}{children}</b>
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
  const rows = () => [...list.querySelectorAll<HTMLElement>('[data-row]')].map((el) => ({ el, id: el.dataset.row!, at: el.getBoundingClientRect() }))
  const before = rows()
  const was = new Map(before.map((r) => [r.id, r.at]))
  const above = new Set(before.filter((r) => held?.contains(r.el)).map((r) => r.id))
  const look = held && getComputedStyle(held)
  const raised = look && { backgroundColor: look.backgroundColor, boxShadow: look.boxShadow }
  flushSync(change)
  then?.()
  if (calm()) return
  let landed = false
  for (const { el, id, at } of rows()) {
    const from = was.get(id)
    if (from === undefined) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' }); continue }
    const [x, y] = [from.left - at.left, from.top - at.top]
    const transform = `translate(${x}px, ${y}px)`
    if (above.has(id)) {
      // A deck dropped into another category is a new element there, a category stays the one it was.
      if (!landed) (held!.isConnected ? held! : el).animate([{ transform, zIndex: 4, ...raised }, { transform: 'none', zIndex: 4 }], { duration: 340, easing: SPRING })
      landed = true
    } else if (Math.max(at.bottom, from.bottom) < 0 || Math.min(at.top, from.top) > innerHeight) {
      continue // out of sight before and after
    } else if (Math.abs(x) >= 1 && Math.abs(y) > at.height / 2) {
      // From the end of one line to the start of another: its way would cross all the others.
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 340, easing: 'ease-out' })
    } else if (Math.hypot(x, y) >= 1) {
      el.animate([{ transform, zIndex: 1 }, { transform: 'none', zIndex: 1 }], { duration: 340, easing: SPRING })
    }
  }
}

/** Rows leave a list of such rows: first they go, then the others close the gap. */
export async function leaveList(rows: HTMLElement[], change: () => void) {
  const list = rows[0]?.closest('[data-glide]')
  if (!list) return change()
  // Going already: a second click on its button does nothing.
  if (rows[0].inert) return
  for (const row of rows) row.inert = true
  if (!calm()) await Promise.all(rows.map((row) => row.animate([{ opacity: 1, scale: 1 }, { opacity: 0, scale: 0.97 }], { duration: 140, easing: 'ease-out', fill: 'forwards' }).finished))
  glideRows(list, change)
}

/** A row closes before it leaves its list, one that comes back opens, so what is below follows instead of jumping. */
export async function foldRow(row: HTMLElement, open = false) {
  if (calm()) return
  await row.animate(
    [{ height: `${row.offsetHeight}px`, overflow: 'clip' }, { height: 0, paddingBlock: 0, opacity: 0, overflow: 'clip' }],
    { duration: 220, easing: 'ease', direction: open ? 'reverse' : 'normal', fill: open ? 'none' : 'forwards' },
  ).finished
}

/** The parts of the page an element scrolls in cut it off: only what is really in sight counts. */
function inSight(el: Element, r: DOMRect) {
  const x = r.left + r.width / 2
  const y = r.top + r.height / 2
  if (!r.width || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false
  for (let pane = el.parentElement?.closest(PANES); pane; pane = pane.parentElement?.closest(PANES)) {
    const p = pane.getBoundingClientRect()
    if (y < p.top || y > p.bottom) return false
  }
  return true
}
const PANES = '.binder-scroll, .list, .deck-accordion, .list-found, .panel, .main'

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
    .filter((el) => !el.closest('.card-lightbox, .glide-out'))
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

/** The small flight between two lists: the card is lifted, leans to where it goes and is laid down. `out`: its place is
 *  out of sight, so it fades on the way there. */
function deal(src: string, from: Spot, to: Spot, out: boolean, onLand?: () => void) {
  land()
  const lifted = from.at.width < to.at.width * 1.5
  const w = Math.max(from.at.width, to.at.width * 1.5)
  const h = (w * from.at.height) / from.at.width
  const img = new Image()
  img.decoding = 'sync'
  img.src = src
  img.alt = ''
  img.className = 'art-flight'
  Object.assign(img.style, { left: 0, top: 0, width: `${w}px`, height: `${h}px`, transformOrigin: '50% 50%', borderRadius: `${(from.round[0] * w) / from.at.width}px` })
  document.body.append(img)
  const done = () => {
    if (landing !== done) return
    landing = null
    img.remove()
    onLand?.()
  }
  landing = done
  const place = ({ at }: Spot) => ({ translate: `${at.left + (at.width - w) / 2}px ${at.top + (at.height - h) / 2}px` })
  const size = ({ at }: Spot) => ({ scale: `${at.width / w} ${at.height / h}` })
  const away = to.at.left - from.at.left
  const move = (frames: Keyframe[], easing: string) => img.animate(frames, { duration: Math.min(540, 320 + Math.hypot(away, to.at.top - from.at.top) / 4), easing, fill: 'forwards' })
  move(lifted ? [size(from), { scale: 1, offset: 0.36 }, size(to)] : [size(from), size(to)], 'ease-in-out')
  move([{ rotate: '0deg' }, { rotate: `${Math.sign(away) * 7}deg`, offset: 0.4 }, { rotate: '0deg' }], 'ease-in-out')
  if (out) move([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }], 'linear')
  move([place(from), place(to)], GLIDE).finished.then(done, done)
}

/** A card joins a list (`add` changes it): it is dealt from `from` to its row there, for which the others make room.
 *  Out of sight it goes to the edge behind which its row lies. Nothing flies when nothing was added. */
export function joinList(list: Element | null, id: string, src: string | undefined, from: Spot | null, add: () => void) {
  const rows = () => [...(list?.querySelectorAll<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`) ?? [])].map((pic) => ({ pic, row: pic.closest<HTMLElement>('.list-item, .rune-tile') }))
  const was = new Map(rows().map(({ pic, row }) => [pic, row?.textContent]))
  const slides = list?.querySelector('[data-glide]')
  if (slides) glideRows(slides, add)
  else flushSync(add)
  if (!list || !src || !from || calm()) return
  // A new row, else the one whose numbers have changed; the other sections of a deck name the card too.
  const now = rows().filter(({ pic, row }) => was.get(pic) !== row?.textContent)
  const goal = now.find(({ pic }) => !was.has(pic)) ?? now.find(({ row }) => row?.closest('.deck-sec.active')) ?? now[0]
  if (!goal) return
  const to = spotOf(goal.pic)
  const seen = inSight(goal.pic, to.at)
  if (!seen) {
    const { top, bottom } = list.getBoundingClientRect()
    to.at = new DOMRect(to.at.left, to.at.top < top + 60 ? top : bottom - to.at.height, to.at.width, to.at.height)
  }
  if (seen) goal.pic.style.visibility = 'hidden'
  deal(src, from, to, !seen, () => { goal.pic.style.visibility = '' })
}

/** A card in a window that is about to close: what it looks like, where it is, and the part of the window it is in. */
export type Pic = { id: string; part?: string; src: string; from: Spot }
/** The cards in sight in there. */
export const picsIn = (root: Element): Pic[] => [...root.querySelectorAll<HTMLElement>('[data-card-id]')].flatMap((el) => {
  const img = el.querySelector('img')
  const from = img && spotOf(img)
  return from && inSight(img, from.at) && !img.classList.contains('bf-turned') ? [{ id: el.dataset.cardId!, part: el.closest<HTMLElement>('[data-part]')?.dataset.part, src: img.currentSrc || img.src, from }] : []
})

/** Where something is laid out in the window, whatever moves it at the moment. */
function homeOf(el: HTMLElement) {
  let [x, y] = [0, 0]
  for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft + (e === el ? 0 : e.clientLeft); y += e.offsetTop + (e === el ? 0 : e.clientTop) }
  for (let e = el.parentElement; e; e = e.parentElement) { x -= e.scrollLeft; y -= e.scrollTop }
  return new DOMRect(x, y, el.offsetWidth, el.offsetHeight)
}

/** How many cards fly at once. The others are there when they land. */
const FLOCK = 16
/**
 * A list goes to its place: its cards fly out of the window, one shortly after the other. `goalOf` names where each of
 * them goes: the picture in its row, where it lands, or (`into`) a sign it goes into, which nods. Who has to go out of
 * sight is gone on the way there. Like every flight it ends at once when the next one begins.
 */
export function dealAll(pics: Pic[], goalOf: (pic: Pic) => HTMLElement | null, into = false): Promise<void> {
  if (calm()) return Promise.resolve()
  land()
  let landed = () => {}
  const all = new Promise<void>((resolve) => { landed = resolve })
  const ways = pics.flatMap((pic) => { const goal = goalOf(pic); return goal ? [{ pic, goal, to: homeOf(goal) }] : [] }).slice(0, FLOCK)
  const open = new Map(ways.map(({ goal, to }) => [goal, !into && inSight(goal, to)]))
  const left = new Set<() => void>()
  const done = () => { for (const end of [...left]) end() }
  ways.forEach(({ pic: { src, from }, goal, to }, i) => {
    // A Battlefield lies in the window and stands in its row, so its frame changes on the way.
    const bends = !into && Math.abs(from.at.width / from.at.height - to.width / to.height) > 0.2
    const w = bends ? to.width : Math.max(from.at.width, to.width)
    const h = bends ? to.height : (w * from.at.height) / from.at.width
    const frame = ({ width, height }: DOMRect) => (bends ? { width: `${width}px`, height: `${height}px` } : {})
    const img = new Image()
    img.decoding = 'sync'
    img.src = src
    img.alt = ''
    img.className = 'art-flight'
    Object.assign(img.style, { left: 0, top: 0, width: `${w}px`, height: `${h}px`, borderRadius: `${(from.round[0] * w) / from.at.width}px` })
    document.body.append(img)
    const seen = open.get(goal)
    if (seen) goal.style.visibility = 'hidden'
    const end = () => {
      if (!left.delete(end)) return
      img.remove()
      goal.style.visibility = ''
      if (into && !goal.getAnimations().length) goal.animate([{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 300, easing: 'ease-out' })
      if (left.size) return
      if (landing === done) landing = null
      landed()
    }
    left.add(end)
    // A sign is smaller than a card: it goes into its middle.
    const size = into ? 0.3 : to.width / w
    const place = (x: number, y: number, scale: number) => `translate(${x}px, ${y}px) scale(${scale})`
    const timing = { duration: 460 + Math.hypot(to.x - from.at.x, to.y - from.at.y) / 6, delay: i * 32, fill: 'both' } as const
    const goTo = into ? place(to.x + (to.width - w * size) / 2, to.y + (to.height - h * size) / 2, size) : place(to.x, to.y, size)
    if (!seen) img.animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], timing)
    img.animate([{ transform: place(from.at.x, from.at.y, bends ? 1 : from.at.width / w), ...frame(from.at) }, { transform: goTo, ...frame(to) }], { ...timing, easing: GLIDE }).finished.then(end, end)
  })
  if (left.size) landing = done
  else landed()
  return all
}

/** A card goes off to another part of the app: it flies into its sign in the sidebar, which nods. */
export function sendOff(pic: HTMLImageElement | null | undefined, sign: Element | null | undefined) {
  if (!pic || !sign || calm()) return
  deal(pic.currentSrc || pic.src, spotOf(pic), spotOf(sign), true, () => sign.animate([{ scale: 1 }, { scale: 1.4 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }))
}

/** The part of the page an element scrolls in, which may be itself. */
export function paneOf(el: HTMLElement) {
  for (let p: HTMLElement | null = el; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowY)) return p
  return document.documentElement
}

/** What keeps the first row in sight in its place while the search slides, null at rest. */
let keepPlace: (() => void) | null = null

/** The search beside a list goes off to the side and comes back from there, the list takes its room and gives it back.
 *  `split` holds the two, `change` shows or hides the second one. */
export function slideBeside(split: HTMLElement | null, change: () => void) {
  if (!split || calm()) return change()
  // A second click can come while the list has its next width already, but has not been put right yet.
  keepPlace?.()
  const [list, beside] = [split.firstElementChild, split.lastElementChild] as HTMLElement[]
  // Also in the middle of the last time, from which it goes on.
  const wide = list.getBoundingClientRect().width
  const before = beside.offsetWidth
  const last = [list, beside].flatMap((el) => el.getAnimations().filter((a) => a.id === 'beside'))
  const parts = '[data-row], .deck-sec, .deck-card-row'
  const rows = [...list.querySelectorAll<HTMLElement>(parts)]
  const pane = rows.length ? paneOf(rows[0]) : list
  const { top, bottom } = pane.getBoundingClientRect()
  /** Where everything is laid out in the window, whatever moves it at the moment. */
  const look = () => rows.map((el) => {
    let [x, y] = [0, -pane.scrollTop]
    for (let e: HTMLElement | null = el; e; e = e.offsetParent as HTMLElement | null) { x += e.offsetLeft; y += e.offsetTop }
    return { x, y, end: y + el.offsetHeight }
  })
  let places = look()
  const heads = rows.map((el) => (el.querySelector<HTMLElement>(':scope > :is(.deck-group-head, .deck-acc-head, .deck-sec-head)') ?? el).offsetHeight)
  // What stands first in sight stays there, whatever changes its height above it. The browser would see to that too, but
  // not while something in the list moves. It is found by its place: after a second click others may still glide past.
  let first = pane.scrollTop > 0 ? rows.find((_, i) => places[i].y >= top) : undefined
  const stays = first?.getBoundingClientRect().top ?? 0
  const hold = pane.animate([{ overflowAnchor: 'none' }, { overflowAnchor: 'none' }], { id: 'beside', duration: 450 })
  flushSync(change)
  for (const move of last) move.cancel()
  const hides = split.classList.contains('pool-hidden')
  const width = hides ? before : beside.offsetWidth
  const room = width + parseFloat(getComputedStyle(split).columnGap)
  // 0: it stands beside the list, 1: it is gone.
  const [at, to] = [(wide - split.clientWidth + room) / room, hides ? 1 : 0]
  if (!width || Math.abs(at - to) < 0.01) return
  const timing = { id: 'beside', duration: 380, easing: GLIDE }
  // Still there while it goes, but no longer in the way.
  if (hides) Object.assign(beside.style, { display: 'flex', position: 'absolute', inset: '0 0 0 auto', width: `${width}px` })
  beside.inert = hides
  list.animate([at, to].map((p) => ({ marginRight: `${room * (to - p)}px` })), timing)
  // The outline offset keeps it in step with the list: a movement alone runs some frames ahead of the page.
  const move = beside.animate([at, to].map((p, i) => ({ translate: `${room * p}px`, opacity: 1 - p, outlineOffset: `${i}px` })), timing)
  // On its way the list gets room for one more column, or for rows on a single line: what would jump then glides there.
  // A row that goes to another column fades in, a second time only half.
  const faded = new Set<Element>()
  const keep = keepPlace = () => {
    if (!first?.isConnected) return
    pane.scrollTop += first.getBoundingClientRect().top - stays
    // At its end the list may be too short for that: then everything glides.
    if (Math.abs(first.getBoundingClientRect().top - stays) > 2) first = undefined
  }
  const watch = new ResizeObserver(() => {
    keep()
    const now = look()
    const jumps = new Map<Element | null, number[]>()
    rows.forEach((el, i) => {
      if (!el.isConnected) return
      const [was, at] = [places[i], now[i]]
      // What it stands in takes it along. Once its head is out of sight, its end counts.
      const along = jumps.get(el.parentElement!.closest(parts)) ?? [0, 0]
      const from = Math.max(was.y, at.y) + heads[i] < top ? 'end' : 'y'
      const [x, y] = [was.x - at.x - along[0], was[from] - at[from] - along[1]]
      const still = Math.abs(y) < 3 || Math.max(was.end, at.end) < top || Math.min(was.y, at.y) > bottom || (first && el.contains(first))
      jumps.set(el, still ? along : [along[0] + x, along[1] + y])
      if (still) return
      const beyond = !el.matches('.deck-sec') && Math.abs(x) > el.offsetWidth / 2
      if (beyond) el.animate([{ opacity: faded.has(el) ? 0.5 : 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' })
      else el.animate([{ translate: `${x}px ${y}px` }, { translate: '0 0' }], { duration: 300, easing: SPRING, composite: 'add' })
      if (beyond) faded.add(el)
    })
    places = now
  })
  watch.observe(list)
  const stop = () => { watch.disconnect(); if (keepPlace === keep) keepPlace = null }
  // An open entry that gets shorter does not cut off what is still on its way up.
  const uncut = { overflow: 'visible', clipPath: 'inset(0 0 -999px round 14px)' }
  for (const el of rows) if (el.matches('.expanded')) el.animate([uncut, uncut], 700)
  // Whoever turns the wheel meanwhile wants to go on.
  pane.addEventListener('wheel', stop, { once: true, passive: true })
  const over = () => { if (hides) for (const name of ['display', 'position', 'inset', 'width']) beside.style.removeProperty(name) }
  move.onfinish = over
  move.oncancel = () => { over(); stop() }
  // Later than the movement: the list has its last width only in the frame after it.
  hold.onfinish = stop
}

/** What closes goes its way instead of vanishing: windows fade, menus go back into their button, a notification leaves
 *  to the side. */
const LEAVE: [name: string, to: Keyframe, ms: number][] = [
  ['card-lightbox', { opacity: 0 }, 170],
  ['lang-dropdown', { opacity: 0, scale: 0.96 }, 120],
  ['buy-hits', { opacity: 0 }, 120],
  ['app-toast', { opacity: 0, translate: '24px' }, 200],
]

/**
 * React has already let go of the element when it leaves the page, so it goes back for a moment as a picture nobody can
 * click: a window (every one is a `.card-lightbox`) on top of everything, the others to where they were. Code that asks
 * for open windows has to leave out `.leaving`. `onClose` runs for every window that closes.
 */
export function fadeClosed(root: HTMLElement, onClose: () => void) {
  // Taken off the page, a scrolled window would jump back to its top.
  const scrolled = new WeakMap<Node, number>()
  root.addEventListener('scroll', (e) => { if (e.target instanceof Element && e.target.closest('.card-lightbox')) scrolled.set(e.target, e.target.scrollTop) }, { capture: true, passive: true })
  new MutationObserver((changes) => {
    for (const c of changes) for (const node of c.removedNodes) {
      if (!(node instanceof HTMLElement) || node.isConnected || node.classList.contains('leaving')) continue
      const way = LEAVE.find(([name]) => node.classList.contains(name))
      if (!way) continue
      const isWindow = way === LEAVE[0]
      if (isWindow) onClose()
      if (calm() || !(isWindow || c.target.isConnected)) continue
      node.classList.add('leaving')
      node.inert = true
      ;(isWindow ? document.body : c.target).appendChild(node)
      if (node.popover) node.showPopover()
      for (const el of [node, ...node.querySelectorAll('*')]) if (scrolled.has(el)) el.scrollTop = scrolled.get(el)!
      const gone = () => node.remove()
      node.animate([{}, way[1]], { duration: way[2], easing: 'ease-out', fill: 'forwards' }).finished.then(gone, gone)
    }
  }).observe(root, { childList: true, subtree: true })
}
