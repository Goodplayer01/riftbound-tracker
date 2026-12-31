import { flushSync } from 'react-dom'
import { ways, type Box, type Way } from './foldWays'
import { calm, GLIDE, SPRING } from './motion'
import { hushPeek, pointerIn } from './peek'

/**
 * Decks and borrowed entries open and close, and so do the blocks in an open one (the missing cards, the import). React
 * changes the page, then everything goes from where it was seen to where it is now: the row grows into what it holds and
 * the others make room, its name grows with it, the Legend at its right end turns into the whole card, the cards of a fan
 * are dealt to their rows. What React took away lies over it until it has faded. Only `transform`, `clip-path` and
 * `opacity` move, so the page is laid out once.
 */

/** How long a row takes to open and to close. */
const OPEN = 480
const CLOSE = 400

/** Where something is, in numbers that all change at the same pace. */
type Place = number[]
type Move = { from: Place; to: Place }
type Style = Partial<CSSStyleDeclaration>
/** Something a row has open and closed, with what it takes to draw a copy of it. `seen`: its opacity. */
type Part = { el: HTMLElement; at: Place; w: number; h: number; seen: number; style: Style }
let running: { clock: Animation; moves: Map<string, Move>; rest: () => void } | null = null

/** Everything is where it belongs at once: before somebody else measures the list. */
export const restFold = () => running?.rest()

/** A row of the list or a block in it. `now`: how far a movement that is cut short has got. `top` and `height` are what is
 *  seen of it, `real` and `full` where and how tall it is at rest. */
function seen(el: HTMLElement, id: string, now?: Map<string, Place>, by = 0) {
  const r = el.getBoundingClientRect()
  const [top, height] = now?.get(id) ?? [r.top + by, r.height]
  return { id, el, top, height, real: r.top + by, full: r.height, left: r.left, width: r.width, open: el.classList.contains('expanded') }
}
type Seen = ReturnType<typeof seen>
const rowsOf = (list: HTMLElement, now?: Map<string, Place>) =>
  [...list.querySelectorAll<HTMLElement>('.deck-group-head[data-row], .deck-acc-item[data-row]')].map((el) => seen(el, el.dataset.row!, now))
/** What an open row holds under its head, one below the other. They go along with a row that is on its way. */
const blocksOf = ({ id, el, top, real }: Seen, now?: Map<string, Place>) =>
  [...(el.children[1] as HTMLElement).children].map((block) => seen(block as HTMLElement, `${id} ${block.className}`, now, top - real))

/** A text: its left end, its middle, its size, and how far inside its element it begins. */
function textAt(el: HTMLElement): Place {
  const r = el.getBoundingClientRect()
  const s = getComputedStyle(el)
  const inset = parseFloat(s.paddingLeft)
  return [r.left + inset, r.top + r.height / 2, parseFloat(s.fontSize), inset]
}

/** A card or a sign: its middle, its width, how far it is turned. */
function cardAt(el: HTMLElement): Place {
  const r = el.getBoundingClientRect()
  return [r.left + r.width / 2, r.top + r.height / 2, el.offsetWidth, parseFloat(getComputedStyle(el).rotate) || 0]
}

/** A Legend: the whole card, or the art at the right end of a row, which is a part of it. After what every card has: how
 *  much is cut off (in %, clockwise from the top), the corners of the rest (left, right), how much of its edges is seen. */
function legendAt(el: HTMLElement): Place {
  // Cut beyond its edges, so its shadow stays.
  if (!el.matches('.legend-art')) return [...cardAt(el), -11, -22, -21, -22, 10, 10, 1]
  const r = el.getBoundingClientRect()
  const row = el.closest('.deck-acc-item')!.getBoundingClientRect()
  const s = getComputedStyle(el)
  const w = (r.width * parseFloat(s.backgroundSize)) / 100
  const h = (w * 1039) / 744
  const [x, y] = s.backgroundPosition.split(' ').map((v) => parseFloat(v) / 100)
  const left = r.left + (r.width - w) * x
  const top = r.top + (r.height - h) * y
  const cut = [(Math.max(r.top, row.top) - top) / h, (left + w - r.right) / w, (top + h - Math.min(r.bottom, row.bottom)) / h, (r.left - left) / w]
  return [left + w / 2, top + h / 2, w, 0, ...cut.map((c) => 100 * c), 0, 14, 0]
}

/** What a row is made of, and the parts it has open and closed. */
function inside(row: HTMLElement) {
  const head = row.firstElementChild as HTMLElement
  const parts = new Map<string, Part>()
  const add = (key: string, el: HTMLElement | null, at: (el: HTMLElement) => Place) => {
    if (!el) return
    const { opacity, border, borderRadius, boxShadow, backgroundImage, maskImage, backgroundColor, color } = getComputedStyle(el)
    parts.set(key, { el, at: at(el), w: el.offsetWidth, h: el.offsetHeight, seen: +opacity, style: { border, borderRadius, boxShadow, backgroundImage, maskImage, backgroundColor, color } })
  }
  add('name', head.querySelector('.deck-line > .name, .deck-hero-name'), textAt)
  add('legend', head.querySelector(':scope > :is(.legend-art, img.deck-thumb-lg)'), legendAt)
  for (const el of row.querySelectorAll<HTMLElement>('.card-fan > img')) add(el.dataset.face!, el, cardAt)
  for (const el of row.querySelectorAll<HTMLElement>('.art-row > img.deck-thumb')) add(el.parentElement!.dataset.row!, el, cardAt)
  // Last, so they lie over whatever flies past.
  add('tools', head.querySelector(':scope > .deck-line-tools'), cardAt)
  add('arrow', head.querySelector(':scope > .deck-acc-chevron'), cardAt)
  const rest = ([...head.children] as HTMLElement[]).filter((el) => el !== parts.get('arrow')?.el)
  return { frame: row.className, tall: head.offsetHeight, light: getComputedStyle(head).backgroundColor, head: rest, body: row.children[1] as HTMLElement | undefined, parts }
}

/** The look a row had. React has let go of most of its nodes, what is still in use is copied. */
function looked({ frame, light, head, body }: ReturnType<typeof inside>) {
  const el = document.createElement('div')
  const top = document.createElement('div')
  el.className = frame
  top.className = 'deck-acc-head'
  top.style.backgroundColor = light
  top.append(...head.map((n) => (n.isConnected ? n.cloneNode(true) : n)))
  el.append(top, ...(body && !body.isConnected ? [body] : []))
  return el
}

/** What comes in one after the other when a row opens. */
const PARTS = '.deck-hero-names > :not(.deck-hero-name), .deck-hero-tools, .deck-hero-stats > *, .deck-hero-actions > *, .deck-acc-body > :not(.deck-sections, .art-rows), .deck-sec-row > *, .deck-sections > .deck-sec, .art-rows > *'

/** Changes the list (`change`), then moves everything to its new place. `goal`: the row this is about, brought to the top
 *  of the list or as far into sight as needed. */
export function unfold(list: Element | null, change: () => void, goal?: { id: string; top?: boolean }) {
  if (!(list instanceof HTMLElement)) return change()
  hushPeek()
  // Cut short, a movement goes on from what can be seen of it.
  const done = running?.clock.effect?.getComputedTiming().progress ?? 1
  const now = new Map([...(running?.moves ?? [])].map(([key, { from, to }]) => [key, from.map((a, i) => a + (to[i] - a) * done)]))
  running?.rest()
  const before = rowsOf(list, now)
  const held = new Map(before.filter((r) => r.open).map((r) => [r.id, blocksOf(r, now)]))
  const old = new Map(before.filter((r) => r.open || r.id === goal?.id).map((r) => [r.id, inside(r.el)]))
  const { top, bottom } = list.getBoundingClientRect()
  const far = before.filter((r) => r.open).flatMap((r) => [...r.el.querySelectorAll<HTMLElement>('.list-item')].map((el) => ({ el, at: el.getBoundingClientRect() }))).filter(({ at }) => at.bottom < top || at.top > bottom)
  flushSync(change)
  // Of an old look on its way out, what nobody sees only keeps its room.
  for (const { el, at } of far) if (!el.isConnected) { el.replaceChildren(); el.style.height = `${at.height}px` }

  const view = list.getBoundingClientRect()
  const row = goal && list.querySelector(`.deck-acc-item[data-row="${CSS.escape(goal.id)}"]`)?.getBoundingClientRect()
  if (row) list.scrollTop += goal.top || row.top < view.top ? row.top - view.top : Math.max(0, Math.min(row.top - view.top, row.bottom - view.bottom))
  if (calm() || !list.isConnected) return

  const after = rowsOf(list)
  const was = new Map(before.map((r) => [r.id, r]))
  const is = new Map(after.map((r) => [r.id, r]))
  const paths = ways(before, after, view)
  if (!paths.length) return
  const inSight = (r: Box) => r.top < view.bottom && r.top + r.height > view.top
  // All there is to measure comes first: in between, every look at the page would lay it out again.
  const turned = new Map(paths.flatMap(({ id }) => (is.has(id) && was.has(id) && was.get(id)!.open !== is.get(id)!.open ? [[id, inside(is.get(id)!.el)] as const] : [])))
  const holds = new Map(after.filter((r) => r.open && held.has(r.id)).map((r) => [r.id, blocksOf(r)]))
  const coming = after.filter((r) => r.open && !was.get(r.id)?.open).flatMap((r) => [...r.el.querySelectorAll(PARTS)].map((el) => ({ el, at: el.getBoundingClientRect() }))).filter(({ at }) => inSight(at))

  const ms = coming.length ? OPEN : CLOSE
  const timing = { duration: ms, easing: GLIDE }
  const all: Animation[] = []
  const moves = new Map<string, Move>()
  // What touches has to move in step. Chromium moves a clip in the page, but a transform on its own outside of it, some
  // frames ahead, and that tore the rows from the edge above them. With an outline offset beside it (there is no outline to
  // see it) a transform stays in the page as well.
  const go = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions = timing) => { all.push(el.animate(options === timing ? frames.map((f, i) => ({ ...f, outlineOffset: `${i}px` })) : frames, options)) }
  /** For as long as everything moves. */
  const hold = (el: Element, style: Keyframe) => go(el, [style, style])
  const hide = (el: Element) => hold(el, { visibility: 'hidden' })
  const fade = (el: Element, duration: number) => go(el, [{ opacity: done }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' })
  /** Comes in once the old look has made room. */
  const come = (el: Element, from = 0) => go(el, [{ opacity: 0 }, { opacity: 0, offset: from }], { duration: ms, easing: 'ease-out' })
  /** After the last frame it goes from what was seen of it to what the pointer makes of it by then. */
  const settle = (el: Element, opacity: number) => go(el, [{ opacity, offset: 0 }], { duration: 160, delay: ms, easing: 'ease-out' })
  /** A copy that has arrived fades over the one on the page, which may look a little different by now (the pointer). */
  const land = (copy: Element, real: Element) => {
    go(real, [{ opacity: 0 }, { opacity: 0 }], { duration: ms * 0.8 })
    go(copy, [{ opacity: 1 }, { opacity: 0 }], { delay: ms * 0.8, duration: ms * 0.2, fill: 'forwards' })
  }
  /** Lies over the part of the list that is in sight as long as everything moves. What goes over its edge is cut off, so the
   *  list has nothing more to scroll. */
  const layer = document.createElement('div')
  layer.className = 'fold-layer'
  layer.inert = true
  Object.assign(layer.style, { top: `${list.scrollTop}px`, height: `${view.height}px` })
  const lay = (el: HTMLElement, style: Style) => {
    Object.assign(el.style, { position: 'absolute', ...style })
    layer.append(el)
  }
  /** What is seen of a row goes from one box to the other. Its content begins at `start`, then at `end`. */
  const slide = (el: HTMLElement, base: number, full: number, { from, to }: Pick<Way, 'from' | 'to'>, start: number, end: number, by = [0, 0]) =>
    go(el, ([[start, from], [end, to]] as const).map(([y, box], i) => ({
      transform: `translateY(${y - by[i] - base}px)`,
      clipPath: `inset(${box.top - y}px 0 ${y + full - box.top - box.height}px 0 round 14px)`,
    })))
  /** A row takes its way, or a block in it (`by`: how far its row is from its place, at the start and at the end). Returns
   *  where its content begins. */
  const take = ({ id, from, to }: Way, b?: Seen, a?: Seen, by = [0, 0]) => {
    // Called back while it was still closing: it goes on from there.
    const back = b ? undefined : now.get(id)
    if (back) from = { top: back[0], height: back[1] }
    moves.set(id, { from: [from.top, from.height], to: [to.top, to.height] })
    // The upper end of something tall can be behind the edge.
    const start = b && inSight(b) && !now.has(id) ? b.real : from.top
    const end = a && inSight(a) ? a.real : to.top
    if (!a) {
      delete b!.el.dataset.row
      lay(b!.el, { left: `${b!.left - view.left}px`, top: `${start - view.top}px`, width: `${b!.width}px`, margin: '0' })
      slide(b!.el, start, b!.full, { from, to }, start, end)
      fade(b!.el, ms * 0.7)
    } else {
      if (!b || (a.open && (start !== end || from.height !== to.height))) slide(a.el, a.real, a.full, { from, to }, start, end, by)
      else if (!a.open && (start - by[0] !== a.real || end - by[1] !== a.real)) go(a.el, [start - by[0], end - by[1]].map((y) => ({ transform: `translateY(${y - a.real}px)` })))
      if (!b) go(a.el, [{ opacity: back ? 1 - done : 0 }, { opacity: 1 }], { duration: ms * 0.6, easing: 'ease-out' })
    }
    return [start, end]
  }
  /** `el` flies as a card that is laid out as big as `like`. */
  const send = (el: HTMLElement, { w, h }: Part, style: Style, from: Place, to: Place) => {
    lay(el, { left: `${-w / 2}px`, top: `${-h / 2}px`, width: `${w}px`, height: `${h}px`, ...style })
    go(el, [from, to].map(([x, y, width, turn, ...art]) => ({
      translate: `${x - view.left}px ${y - view.top}px`,
      rotate: `${turn}deg`,
      scale: `${width / w}`,
      ...(art.length > 0 && {
        clipPath: `inset(${art.slice(0, 4).map((c) => `${c}%`).join(' ')} round ${[4, 5, 5, 4].map((i) => `${(art[i] * w) / width}px`).join(' ')})`,
        opacity: art[6],
      }),
    })))
    return el
  }
  /** The dots of a grip stay in its middle. They can only be told once the grip is on the page. */
  const grips: (() => void)[] = []
  const dots = (grip: Element | null, from: number, to: number) => { if (grip) grips.push(() => go(grip, [{ transform: `translateY(${from}px)` }, { transform: `translateY(${to}px)` }], { ...timing, pseudoElement: '::after' })) }
  const own = new Set<Element>()

  for (const way of paths) {
    const { id, from, to } = way
    const a = is.get(id)
    const b = was.get(id)
    const [start, end] = take(way, b, a)
    if (!a || !b) continue
    if (a.open && b.open) {
      const [p, q] = [held, holds].map((rows) => new Map(rows.get(id)!.map((r) => [r.id, r])))
      for (const w of ways([...p.values()], [...q.values()], view)) take(w, p.get(w.id), q.get(w.id), [start - a.real, end - a.real])
      continue
    }
    const then = old.get(id)
    const here = turned.get(id)
    if (!then || !here || !(a.open || inSight(b))) continue

    const ghost = looked(then)
    const [light, grip] = ['.ambient', '.deck-drag'].map((name) => [ghost, a.el].map((el) => el.firstElementChild!.querySelector(`:scope > ${name}`)))
    lay(ghost, { left: `${b.left - view.left}px`, top: `${start - view.top}px`, width: `${b.width}px` })
    const middle = (here.tall - then.tall) / 2
    if (a.open) {
      ghost.classList.add('bare')
      grip[0]?.remove()
      go(ghost, [{ transform: 'none' }, { transform: `translateY(${end - start}px)` }])
      fade(ghost, 200)
      if (light[1]) go(light[1], [{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
      dots(grip[1], -middle, 0)
    } else {
      slide(ghost, start, b.full, way, start, end)
      for (const el of [...then.head, then.body]) if (el && ghost.contains(el)) fade(el, 220)
      if (light[0]) go(light[0], [{ opacity: 1 }, { opacity: 0 }])
      if (light[1]) come(light[1])
      dots(grip[0], 0, middle)
      if (grip[1]) hold(grip[1], { opacity: 0 })
      // The frame is the old one until the end, else there were two.
      hold(a.el, { backgroundColor: 'transparent', boxShadow: 'none' })
      go(a.el.firstElementChild!, [{ backgroundColor: 'transparent' }, { backgroundColor: 'transparent', offset: 0.5 }], { duration: ms, easing: 'ease-out' })
      for (const el of a.el.querySelectorAll('.deck-line-sub')) come(el, 0.4)
    }

    // The tools of a closed row are for the pointer, and so is the arrow on its art. It may leave the pointer behind.
    const kept = !a.open && !!here.parts.get('tools')?.seen && (a.el.firstElementChild!.matches(':focus-visible') || pointerIn(a.left, to.top, a.width, to.height))

    // In the order of the closed row: the upper card of its fan stays the upper one.
    for (const key of (a.open ? then : here).parts.keys()) {
      const [p, q] = [then.parts.get(key), here.parts.get(key)]
      const by = (at: Place, d: number) => at.map((v, i) => (i === 1 ? v + d : v))
      if (key === 'tools') {
        // Only a closed row has them, over its art. None can be clicked before the row is closed.
        if (a.open && p?.seen) fade(send(p.el, p, { margin: '0' }, by(p.at, start - b.real), by(p.at, end - b.real)), 140)
        if (!q) continue
        if (kept) come(send(q.el.cloneNode(true) as HTMLElement, q, { margin: '0', opacity: '1' }, by(q.at, start - a.real), by(q.at, end - a.real)), 0.25)
        hide(q.el)
        settle(q.el, +kept)
        continue
      }
      if (!p || !q) continue
      const p0 = now.get(`${id} ${key}`) ?? by(p.at, start - b.real)
      const p1 = by(q.at, end - a.real)
      moves.set(`${id} ${key}`, { from: p0, to: p1 })
      own.add(q.el)
      if (key === 'arrow') {
        // One and the same, open and closed. It only turns, and loses its circle when it leaves the pointer behind.
        const sign = send(q.el.cloneNode(true) as HTMLElement, q, q.style, p0, p1)
        if (!pointerIn(p1[0] - q.w / 2, p1[1] - q.h / 2, q.w, q.h)) {
          go(sign, [{ backgroundColor: 'transparent' }], { duration: 200, fill: 'forwards' })
          hold(q.el, { pointerEvents: 'none' })
        }
        if (!kept) land(sign, q.el)
        else {
          // The tools that come back lie over the one on the page until the end.
          hold(q.el, { opacity: 0 })
          settle(q.el, 1)
        }
        continue
      }
      hide(p.el)
      if (key === 'name') {
        // The new one starts where the old one was and as big. Its row takes it along.
        const along = a.open ? end - start : to.top - from.top
        go(q.el, [`translate(${p0[0] - p1[0]}px, ${p0[1] - p1[1] + along}px) scale(${p0[2] / p1[2]})`, 'none'].map((transform) => ({ transform, transformOrigin: `${q.at[3]}px 50%` })))
        continue
      }
      const [opens, closes] = [p, q].map((x) => x.el.matches('.legend-art'))
      const card = closes ? p : q
      if (opens || closes) {
        // The art at the right end of a row has a soft edge. A card that is soft there too lies below the one with edges, of
        // which nothing is left at that end.
        const { at, style: { backgroundImage, maskImage } } = opens ? p : q
        const [right, left] = [at[5], at[7]].map((c) => (c * card.w) / 100)
        const soft = send(document.createElement('div'), card, { backgroundImage, backgroundSize: '100% 100%', maskImage, maskPosition: `right ${right}px top 0`, maskSize: `${card.w - left - right}px 100%`, maskRepeat: 'no-repeat' }, [...p0.slice(0, -1), 1], [...p1.slice(0, -1), 1])
        if (closes) land(soft, q.el)
        else go(soft, [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.8 }, { opacity: 0 }], { duration: ms })
      }
      const img = new Image()
      img.decoding = 'sync'
      img.src = (card.el as HTMLImageElement).src
      send(img, card, card.style, p0, p1)
      if (!closes) land(img, q.el)
    }
  }
  list.append(layer)
  for (const start of grips) start()
  // The pictures are there from the first frame on, also the one a card lands on.
  for (const { el } of coming) for (const img of el.querySelectorAll('img')) Object.assign(img, { loading: 'eager', decoding: 'sync' })
  // About when the lower edge gets there. The tools of the head are where those of the closed row were, so they do not rise.
  for (const { el, at } of coming) if (!own.has(el)) go(el, [{ opacity: 0, transform: el.matches('.deck-hero-tools') ? 'none' : 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 360, delay: 30 + (130 * Math.max(0, at.top - coming[0].at.top)) / view.height, easing: SPRING, fill: 'backwards' })
  // The search beside the list belongs to what is open.
  const [last, next] = [before, after].map((rows) => rows.find((r) => r.open)?.id)
  const pool = last !== next && list.closest('.deck-split')?.querySelector('.col-fill > .list')
  if (pool) go(pool, [{ opacity: last && next ? 0.25 : 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })

  const clock = new Animation(new KeyframeEffect(null, null, timing))
  clock.play()
  const clear = () => {
    if (running !== me) return
    running = null
    layer.remove()
  }
  const me = running = { clock, moves, rest: () => { clear(); for (const a of all) a.cancel() } }
  void Promise.allSettled(all.filter((a) => a.effect?.getComputedTiming().endTime === ms).map((a) => a.finished)).then(clear)
}
