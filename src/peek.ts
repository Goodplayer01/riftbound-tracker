import { cardArt, preloadArt, thumbForImage } from './cardImages'
import { calm, flying, spotOf, type Spot } from './motion'

/**
 * The big picture at the pointer. A row that spreads `peek(card)` shows its card while the pointer is over it; the same
 * picture hangs under the pointer while a card is dragged, and the card detail opens out of it. One element for the
 * whole app, moved without React: the app used to render on every move of the pointer.
 */

/** For a list row. `data-peek=""` on something inside a row keeps the picture away from there. */
export const peek = (c?: { image?: string | null; types?: string[] } | null) => ({
  'data-peek': c?.image ?? '',
  'data-peek-bf': c?.types?.includes('Battlefield') || undefined,
})

/** Between the pointer and the picture. */
const GAP = 14
/** A Battlefield lies on its side and is as big as the other cards (`turned`: its file stands upright). */
const SIZE = { up: [240, 335], side: [335, 240], turned: [335, 240], icon: [72, 72] }

const box = document.createElement('div')
const img = new Image()
/** The card's image url while it shows, else empty, and the row it belongs to. */
let shown = ''
let from: Element | null = null
let bf = false
let carried = false
let pointer = { x: 0, y: 0 }
let at = { x: 0, y: 0 }
/** Where the pointer was when a window closed or a card was dropped: the picture waits until it moves on. */
let rest: typeof pointer | null = null
let frame = 0
let last = 0
let sharpen = 0
/** The row can go without the pointer moving: another tab by keyboard, the last copy taken out. */
const gone = new MutationObserver(() => { if (!from?.isConnected) lookAgain() })

const shape = () => (box.dataset.shape ?? 'up') as keyof typeof SIZE
/** Whole pixels of the screen, so the picture is sharp where it stops. */
const onPixel = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio

/** Below and right of the pointer, on its other side where the window ends. */
function goal() {
  const [w, h] = SIZE[shape()]
  if (carried) return { x: pointer.x - w / 2, y: pointer.y - h / 2 }
  const x = pointer.x + GAP + w > innerWidth - 8 ? pointer.x - GAP - w : pointer.x + GAP
  return { x: Math.max(8, x), y: Math.max(8, Math.min(pointer.y + GAP, innerHeight - h - 8)) }
}

/** Runs once per frame until the picture has caught up with the pointer. */
function follow(now: number) {
  const to = goal()
  const step = calm() ? 1 : 1 - Math.exp(-Math.min(now - last, 50) / 45)
  last = now
  at.x += (to.x - at.x) * step
  at.y += (to.y - at.y) * step
  const there = Math.abs(to.x - at.x) + Math.abs(to.y - at.y) < 0.5
  if (there) at = { x: onPixel(to.x), y: onPixel(to.y) }
  box.style.translate = `${at.x}px ${at.y}px`
  frame = there ? 0 : requestAnimationFrame(follow)
}

function aim() {
  if (frame) return
  last = performance.now()
  frame = requestAnimationFrame(follow)
}

function fit() {
  const { naturalWidth: w, naturalHeight: h } = img
  box.dataset.shape = w && w === h ? 'icon' : w > h ? 'side' : bf && w ? 'turned' : 'up'
}

/** Puts a picture into the box; out of nothing it grows from the pointer, from row to row it only changes. */
function put(key: string, src: string, battlefield = false) {
  const fresh = !shown
  shown = key
  bf = battlefield
  // Without this the last card would stay until the new one has loaded.
  img.removeAttribute('src')
  img.src = src
  fit()
  if (fresh) {
    const to = goal()
    at = { x: onPixel(to.x), y: onPixel(to.y) }
    box.style.translate = `${at.x}px ${at.y}px`
    box.style.transformOrigin = `${pointer.x - at.x}px ${pointer.y - at.y}px`
  }
  box.classList.remove('cut')
  box.classList.add('on')
}

function show(image: string, battlefield: boolean) {
  if (shown === image) return
  put(image, thumbForImage(image) ?? image, battlefield)
  preloadArt(image)
  // The full art once the pointer stays: a Battlefield is wider than its thumbnail, and the flight ends in the full size.
  const full = cardArt(image)
  clearTimeout(sharpen)
  if (full) sharpen = window.setTimeout(() => {
    const art = new Image()
    art.src = full
    art.decode().then(() => { if (shown === image) img.src = full }, () => {})
  }, 120)
}

/** `cut`: gone in this very frame, because the picture flies on from here. */
export function hidePeek(cut = false) {
  if (!shown) return
  shown = ''
  carried = false
  from = null
  gone.disconnect()
  clearTimeout(sharpen)
  box.classList.toggle('cut', cut)
  box.classList.remove('on', 'aside', 'carried')
}

/** Away, and not back before the pointer moves on: under a closed window it only rests on some row. */
export function hushPeek() {
  hidePeek()
  rest = { ...pointer }
}

/** Where it shows this card right now, for the flight into the detail; null when it has to be turned (its file is upright). */
export const peekSpot = (image: string): Spot | null =>
  shown === image && !carried && shape() !== 'turned' ? { ...spotOf(box), src: img.currentSrc } : null

/** Where a card was let go of last, so it can go on from there into its list. */
let letGo: Spot | null = null
export const droppedAt = () => letGo

/** Is the pointer in this part of the window, as far as it has told? */
export const pointerIn = (left: number, top: number, width: number, height: number) =>
  pointer.x >= left && pointer.x < left + width && pointer.y >= top && pointer.y < top + height

/** Shows the card of the row the pointer is on, or nothing. */
function look(on: EventTarget | null) {
  if (carried || flying()) return
  if (rest && Math.hypot(pointer.x - rest.x, pointer.y - rest.y) < 6) return
  rest = null
  const near = on instanceof Element ? on.closest<HTMLElement>('[data-peek], .qty') : null
  const row = near?.classList.contains('qty') ? near.closest<HTMLElement>('[data-peek]') : near
  const image = row?.dataset.peek
  if (!image) return hidePeek()
  if (!from) gone.observe(document.body, { childList: true, subtree: true })
  from = row
  show(image, row.dataset.peekBf != null)
  // On a + or − the picture would cover the numbers beside it, so it makes room there.
  box.classList.toggle('aside', near !== row)
  aim()
}

/** The page has moved under a resting pointer. */
function lookAgain() {
  if (shown) look(document.elementFromPoint(pointer.x, pointer.y))
}

/** Under the pointer while a card is dragged: Chromium drops or shrinks the drag image of its own. */
export function carryPeek(src: string, e: { clientX: number; clientY: number }) {
  pointer = { x: e.clientX, y: e.clientY }
  // Picked up from a row, the picture is there already and only moves under the pointer.
  if (!shown) put(src, src)
  carried = true
  box.classList.remove('aside')
  box.classList.add('carried')
  aim()
}

export function startPeek() {
  box.className = 'card-peek'
  box.ariaHidden = 'true'
  img.alt = ''
  img.decoding = 'sync'
  img.onload = () => { fit(); aim() }
  box.append(img)
  document.body.append(box)

  const over = (e: PointerEvent) => {
    pointer = { x: e.clientX, y: e.clientY }
    if (e.pointerType !== 'touch') look(e.target)
  }
  document.addEventListener('pointerover', over)
  document.addEventListener('pointermove', over)
  document.addEventListener('scrollend', lookAgain, true)
  // Every drag starts with this event too: Chromium takes the pointer away from the page. The picture stays then.
  document.documentElement.addEventListener('pointerleave', () => { if (!carried) hidePeek() })
  document.addEventListener('dragover', (e) => {
    if (!carried || (!e.clientX && !e.clientY)) return
    pointer = { x: e.clientX, y: e.clientY }
    aim()
  }, true)
  document.addEventListener('drop', () => {
    letGo = carried ? spotOf(box) : null
    if (!carried) return
    hidePeek(true)
    hushPeek()
  }, true)
  document.addEventListener('dragend', () => { if (carried) hushPeek() }, true)
}
