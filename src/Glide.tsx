import { Component, createRef, isValidElement, type HTMLAttributes, type ReactNode, type RefObject } from 'react'
import { calm, paneOf, SPRING } from './motion'

type Place = { left: number; top: number; width: number; height: number }

/** How long items are on their way. */
const MOVE = 340

const keysOf = (items: ReactNode) => (Array.isArray(items) ? items : [items]).map((x: ReactNode) => (isValidElement(x) ? x.key : null))
function sameItems(a: ReactNode, b: ReactNode) {
  const [was, is] = [keysOf(a), keysOf(b)]
  return was.length === is.length && was.every((key, i) => key === is[i])
}

/**
 * A grid or a list whose items come, go and change places: a filter, another order, every letter typed into a search.
 * What stays slides to its new place, what goes fades where it was, what is new fades in. Nobody has to say what
 * changed: it looks at its items right before React changes the page and right after. Only what is close to being seen
 * counts, so 1900 tiles cost no more than 30, and every change goes on from what can be seen at that moment.
 */
export class Glide extends Component<HTMLAttributes<HTMLElement> & {
  /** What the list is about. With another one it is another list, in which nothing moves. */
  view?: unknown
  /** Something stands below the list: it follows, because the list grows and shrinks as fast as its items slide. */
  grow?: boolean
  as?: 'div' | 'ul' | 'tbody'
  box?: RefObject<HTMLDivElement | null>
}> {
  private own = createRef<HTMLDivElement>()
  private pane: HTMLElement | null = null
  private tall = 0
  private size: Animation | null = null
  /** What was close to being seen before the change, and how much of it could be seen while it was fading in. */
  private was: Map<HTMLElement, Place & { opacity: number }> | null = null
  private moves = new Map<HTMLElement, Animation>()
  private fades = new Map<HTMLElement, Animation>()

  private get list() { return (this.props.box ?? this.own).current }

  getSnapshotBeforeUpdate(prev: Glide['props']) {
    const list = this.list
    // A change on top of one that has not been shown yet: what could be seen is still the older look.
    if (!list || this.was || prev.children === this.props.children) return null
    if (prev.view !== this.props.view) this.rest()
    else if (!calm() && !sameItems(prev.children, this.props.children)) {
      this.tall = list.getBoundingClientRect().height
      this.was = new Map(this.near(list).map((el) => {
        const { left, top, width, height } = el.getBoundingClientRect()
        // Not from the computed style: that would have the page worked out again in the middle of a change.
        return [el, { left, top, width, height, opacity: this.fades.get(el)?.effect?.getComputedTiming().progress ?? 1 }]
      }))
    }
    return null
  }

  componentDidUpdate() {
    // After the effects around this list, one of which may scroll it.
    if (this.was) queueMicrotask(() => this.settle())
  }

  /** The items no farther than a screen away from what can be seen. They lie in order, so a few looks find them. */
  private near(list: HTMLElement) {
    const { top, bottom } = (this.pane ??= paneOf(list)).getBoundingClientRect()
    const at = list.getBoundingClientRect().top + list.clientTop - list.scrollTop
    const items = list.children as HTMLCollectionOf<HTMLElement>
    let [a, b] = [0, items.length]
    while (items[a]?.classList.contains('glide-out')) a++
    while (a < b) {
      const middle = (a + b) >> 1
      if (at + items[middle].offsetTop + items[middle].offsetHeight < top - (bottom - top)) a = middle + 1
      else b = middle
    }
    const near: HTMLElement[] = []
    for (; a < items.length && at + items[a].offsetTop < bottom + (bottom - top); a++) near.push(items[a])
    return near
  }

  private settle() {
    const { list, was } = this
    this.was = null
    if (!list?.isConnected || !was) return
    this.size?.cancel()
    /** Where the list is, what can be seen of it, and what lies in that. */
    const look = () => {
      const [box, pane] = [list, this.pane!].map((el) => el.getBoundingClientRect())
      return { left: box.left + list.clientLeft - list.scrollLeft, top: box.top + list.clientTop - list.scrollTop, pane, seen: (p: Place) => p.top < pane.bottom && p.top + p.height > pane.top }
    }
    const end = look()
    const tall = list.offsetHeight
    // Where they belong, whatever moves them at the moment.
    const now = new Map(this.near(list).map((el) => [el, { left: end.left + el.offsetLeft, top: end.top + el.offsetTop, width: el.offsetWidth, height: el.offsetHeight }]))

    let start = end
    if (this.props.grow && Math.abs(this.tall - tall) >= 1) {
      // What scrolls by itself cuts its items off anyway, and would forget how far it is scrolled.
      const cut = this.pane !== list && { overflowY: 'clip' }
      // Rows of a grid would share out what the height has too much.
      const pack = /grid|flex/.test(getComputedStyle(list).display) && { alignContent: 'start' }
      this.size = list.animate([this.tall, tall].map((h) => ({ height: `${h}px`, ...cut, ...pack })), { duration: MOVE, easing: SPRING })
      // A window in the middle of the page moves while the list in it grows, and has not done so yet.
      start = look()
    }
    this.fade([...was].filter(([el, from]) => start.seen(from) && !(el.isConnected && now.has(el))), { left: start.left, top: Math.max(start.top, start.pane.top), start: start.top, bottom: start.pane.bottom })
    for (const [el, to] of now) {
      const from = was.get(el)
      this.moves.get(el)?.cancel()
      if (!(from && start.seen(from)) && !end.seen(to)) continue
      if (!from) {
        // What comes in by itself (a card that is dealt) needs no help.
        if (!el.getAnimations().length) this.run(this.fades, el, [{ opacity: 0, scale: 0.97 }, { opacity: 1, scale: 1 }], { duration: 240, delay: 40, easing: 'ease-out', fill: 'backwards' })
        continue
      }
      const [x, y] = [from.left - to.left + end.left - start.left, from.top - to.top + end.top - start.top]
      // Items that get smaller to make room (the cards of a hand) shrink on their way.
      const size = Math.abs(from.width - to.width) < 1 ? 1 : from.width / to.width
      if (Math.hypot(x, y) < 1 && size === 1) continue
      // Above what fades in. Not as part of the movement, which could not run beside the page then.
      el.style.zIndex = '1'
      this.run(this.moves, el, [{ translate: `${x}px ${y}px`, ...(size !== 1 && { scale: size, transformOrigin: '0 0' }) }, { translate: '0 0', ...(size !== 1 && { scale: 1, transformOrigin: '0 0' }) }], { duration: MOVE, easing: SPRING })
    }
  }

  private run(kind: Map<HTMLElement, Animation>, el: HTMLElement, frames: Keyframe[], timing: KeyframeAnimationOptions) {
    const move = el.animate(frames, timing)
    kind.set(el, move)
    move.onfinish = move.oncancel = () => {
      if (kind.get(el) !== move) return
      kind.delete(el)
      if (kind === this.moves) el.style.zIndex = ''
    }
  }

  /** What is no longer there, or far away by now, fades where it was, under the others. */
  private fade(gone: [HTMLElement, Place & { opacity: number }][], at: { left: number; top: number; start: number; bottom: number }) {
    // Between the rows of a table there is no room for a layer.
    if (!gone.length || at.bottom <= at.top || this.props.as === 'tbody') return
    const layer = document.createElement('div')
    layer.className = 'glide-out'
    layer.inert = true
    // Never taller than what can be seen, or a short list could suddenly be scrolled.
    Object.assign(layer.style, { top: `${at.top - at.start}px`, height: `${at.bottom - at.top}px` })
    for (const [el, from] of gone) {
      const look = el.isConnected ? (el.cloneNode(true) as HTMLElement) : el
      this.moves.get(look)?.cancel()
      this.fades.get(look)?.cancel()
      Object.assign(look.style, { position: 'absolute', margin: 0, left: `${from.left - at.left}px`, top: `${from.top - at.top}px`, width: `${from.width}px`, height: `${from.height}px`, opacity: from.opacity < 1 ? from.opacity : '' })
      layer.append(look)
    }
    // In front of the items: React puts new ones behind the last.
    this.list!.prepend(layer)
    const done = () => layer.remove()
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }).finished.then(done, done)
  }

  /** Everything is where it belongs at once. */
  private rest() {
    for (const el of this.list!.querySelectorAll(':scope > .glide-out')) el.remove()
    for (const kind of [this.moves, this.fades]) for (const move of kind.values()) move.cancel()
    this.size?.cancel()
  }

  render() {
    const { view: _view, grow: _grow, as, box, className, ...rest } = this.props
    // A list element takes the same ref, only its type is another one.
    const Tag = (as ?? 'div') as 'div'
    return <Tag {...rest} ref={box ?? this.own} className={`glide ${className ?? ''}`} />
  }
}
