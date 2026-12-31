import { flushSync } from 'react-dom'
import { calm, GLIDE, SPRING } from './motion'

/** How long the parts are on their way. */
const MS = 460

type Part = { el: HTMLElement; at: DOMRect }
let running: (() => void) | null = null

/** The emblem, the rings and the name: what a set's tile and the head of its binder both show. The line of a Nexus Night
 *  set has its emblem inside the rings, so only that is the same. */
function partsOf(root: HTMLElement | null | undefined): (Part | null)[] {
  if (!root) return [null, null, null]
  const nexus = root.matches('.set-nexus')
  const find = (sel: string) => root.querySelector<HTMLElement>(nexus ? sel : `:scope > .set-head ${sel}, :scope:not(.set-tile) > ${sel}`)
  const [art, rings] = [find('.binder-set-art'), nexus ? null : find('.set-rings')]
  const name = nexus ? null : root.querySelector<HTMLElement>('.set-open, h2')
  const line = document.createRange()
  if (name?.firstChild) line.selectNode(name.firstChild)
  // A name on two lines has no shape of its own that could fly.
  const lines = line.getClientRects()
  return [art && { el: art, at: drawn(art) }, rings && { el: rings, at: rings.getBoundingClientRect() }, name && lines.length === 1 ? { el: name, at: lines[0] } : null]
}

/** Where a picture really is in its box, which may have other proportions. */
function drawn(el: HTMLElement) {
  const r = el.getBoundingClientRect()
  const ratio = el instanceof HTMLImageElement && el.naturalWidth ? el.naturalWidth / el.naturalHeight : 1
  const [w, h] = [Math.min(r.width, r.height * ratio), Math.min(r.height, r.width / ratio)]
  return new DOMRect(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h)
}

/** A set opens out of its tile and closes into it again: emblem, rings and name fly between the tile and the head of the
 *  binder, the rest of the page fades over. `change` opens or closes the binder. */
export function flySet(id: string, change: () => void) {
  running?.()
  const main = document.querySelector<HTMLElement>('.main')
  if (!main || calm()) return change()
  const tile = () => main.querySelector<HTMLElement>(`[data-set="${CSS.escape(id)}"]`)
  const opens = !!tile()
  const place = () => (opens ? main.querySelector<HTMLElement>('.binder-head') : tile())
  const from = partsOf(opens ? tile() : main.querySelector<HTMLElement>('.binder-head'))
  const view = main.getBoundingClientRect()
  const old = main.cloneNode(false) as HTMLElement
  const nodes = [...main.children]
  const scrolled = [main, ...main.querySelectorAll('.binder-scroll')].map((el) => el.scrollTop)
  const below = [...main.querySelectorAll('.grid > .card')].filter((el) => el.getBoundingClientRect().top > view.bottom)
  flushSync(change)

  const page = main.firstElementChild as HTMLElement | null
  if (!page || nodes.includes(page)) return
  // Everything is measured where it comes to rest, also the rings, which fill up when they are new.
  for (const move of page.getAnimations({ subtree: true })) if (move.timeline === document.timeline && Number(move.effect?.getComputedTiming().endTime) < 1e5) move.finish()
  const to = partsOf(place()).map((p) => (p && p.at.bottom > view.top && p.at.top < view.bottom ? p : null))
  const all: Animation[] = []
  const go = (el: Element, frames: Keyframe[], options: KeyframeAnimationOptions) => { all.push(el.animate(frames, options)) }

  // What React took away lies over the new page until it has faded, without the hundreds of cards nobody sees.
  for (const el of below) el.remove()
  old.classList.add('set-gone')
  Object.assign(old.style, { position: 'fixed', left: `${view.left}px`, top: `${view.top}px`, width: `${view.width}px`, height: `${view.height}px`, margin: 0, pointerEvents: 'none' })
  old.inert = true
  old.append(...nodes.filter((el) => !el.isConnected))
  const layer = document.createElement('div')
  layer.className = 'set-flight'
  layer.inert = true
  from.forEach((a, i) => {
    const b = to[i]
    if (!a || !b) return
    // Of the two the bigger one flies, so it is sharp all the way.
    const [big, small] = a.at.height > b.at.height ? [a, b] : [b, a]
    const style = getComputedStyle(big.el)
    const isName = i === 2
    const el = isName ? document.createElement('span') : (big.el.cloneNode(true) as HTMLElement)
    if (isName) Object.assign(el.style, { fontSize: style.fontSize, fontWeight: style.fontWeight, letterSpacing: style.letterSpacing, lineHeight: `${big.at.height}px`, color: style.color, whiteSpace: 'nowrap' })
    if (isName) el.textContent = big.el.firstChild!.textContent
    else Object.assign(el.style, { width: `${big.at.width}px`, height: `${big.at.height}px`, maxWidth: 'none', maxHeight: 'none', filter: style.filter })
    layer.append(el)
    const size = small.at.height / big.at.height
    go(el, [a, b].map((p) => ({ transform: `translate(${p.at.left}px, ${p.at.top}px) scale(${p === big ? 1 : size})` })), { duration: MS, easing: GLIDE, fill: 'forwards' })
    go(el, [{ opacity: 1 }, { opacity: 0 }], { delay: MS * 0.8, duration: MS * 0.2, fill: 'forwards' })
    go(b.el, [{ opacity: 0 }, { opacity: 0 }], { duration: MS * 0.8 })
    a.el.style.visibility = 'hidden'
  })
  main.parentElement!.append(old, layer)
  ;[old, ...old.querySelectorAll('.binder-scroll')].forEach((el, i) => { el.scrollTop = scrolled[i] })
  go(old, [{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-out', fill: 'forwards' })
  // Not from 0: what cannot be seen at all is not drawn ahead either.
  go(page, [{ opacity: 0.01 }, { opacity: 1 }], { duration: 320, easing: 'ease-out' })
  if (opens) for (const el of page.querySelectorAll(':scope > :not(.binder-head)')) go(el, [{ transform: 'translateY(18px)' }, { transform: 'none' }], { duration: MS, easing: SPRING })

  const done = () => {
    if (running !== done) return
    running = null
    old.remove()
    layer.remove()
    for (const move of all) move.cancel()
  }
  running = done
  // The new page is drawn once before anything moves, else the first part of the way would be lost.
  for (const move of all) move.pause()
  requestAnimationFrame(() => requestAnimationFrame(() => { if (running === done) for (const move of all) move.play() }))
  void Promise.allSettled(all.map((move) => move.finished)).then(done)
}
