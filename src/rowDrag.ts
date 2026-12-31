import { deckDropIndex } from './domainMatch.ts'
import { glideRows } from './motion'

/** Sorting a list by hand (decks, their categories, borrowed entries): the row hangs on the pointer, the others make
 *  room, the list scrolls at its edges and everything slides to its place after the drop. Works on the page itself,
 *  React only hears about the drop. */
export type RowDrag = {
  /** The row that is taken along, around the grip, and everything it can be sorted between. */
  row: string
  rows: string
  /** The grip belongs to a heading of its rows: the one a drop would land under lights up, and none can be left. */
  heads?: string
  /** Before the rows are measured, once the pointer really moves (an open deck folds up). */
  lift?: () => void
  /** `to`: how many of the other rows lie above the dropped one. */
  drop: (to: number) => void
  done?: () => void
}

/** So far the pointer may move before a press on the grip becomes a drag. */
const SLACK = 4
/** So close to the upper or lower edge the list scrolls, right at the edge this fast (px per ms). */
const EDGE = 56
const SPEED = 1.3

export function dragRow(grip: HTMLElement, down: { pointerId: number; clientX: number; clientY: number }, o: RowDrag) {
  const list = grip.closest<HTMLElement>('.deck-accordion')
  const row = grip.closest<HTMLElement>(o.row)
  if (!list || !row) return o.done?.()
  const { pointerId } = down
  let y = down.clientY
  let slots: { el: HTMLElement; top: number; height: number }[] = []
  let from = -1
  let to = -1
  let grab = 0
  let gap = 0
  let frame = 0
  let last = 0

  const begin = () => {
    // Where it was pressed, not where the drag was noticed: a quick pointer is far away by then.
    grab = down.clientY - row.getBoundingClientRect().top
    o.lift?.()
    const origin = list.getBoundingClientRect().top - list.scrollTop
    slots = [...list.querySelectorAll<HTMLElement>(o.rows)].map((el) => {
      const r = el.getBoundingClientRect()
      return { el, top: r.top - origin, height: r.height }
    })
    from = to = slots.findIndex((s) => s.el === row)
    if (from < 0) return false
    grab = Math.max(0, Math.min(grab, slots[from].height))
    gap = parseFloat(getComputedStyle(list).rowGap) || 0
    row.classList.add('is-lifted')
    document.body.classList.add('row-drag')
    return true
  }

  const place = () => {
    const box = list.getBoundingClientRect()
    const { top, height } = slots[from]
    const lowest = Math.max(box.top, box.bottom - height)
    const seen = Math.min(lowest, Math.max(box.top, y - grab))
    row.style.transform = `translateY(${seen - (top - list.scrollTop + box.top)}px)`
    to = Math.max(o.heads ? 1 : 0, deckDropIndex(y - grab - box.top + list.scrollTop, slots, from))
    slots.forEach((s, i) => {
      if (i === from) return
      const move = i > from && i <= to ? -(height + gap) : i < from && i >= to ? height + gap : 0
      s.el.style.transform = move ? `translateY(${move}px)` : ''
    })
    if (o.heads) {
      const above = slots.filter((_, i) => i !== from).slice(0, to).map((s) => s.el).filter((el) => el.matches(o.heads!))
      const under = above[above.length - 1]
      for (const s of slots) s.el.classList.toggle('drop-into', s.el === under)
    }
  }

  /** The pointer may rest at an edge, so the scrolling runs by itself. */
  const scroll = (now: number) => {
    const box = list.getBoundingClientRect()
    const up = box.top + EDGE - y
    const down = y - (box.bottom - EDGE)
    const pull = up > 0 ? -Math.min(up, EDGE) : down > 0 ? Math.min(down, EDGE) : 0
    if (pull && last) {
      const was = list.scrollTop
      list.scrollTop += (pull / EDGE) * SPEED * Math.min(40, now - last)
      if (list.scrollTop !== was) place()
    }
    last = now
    frame = requestAnimationFrame(scroll)
  }

  const move = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return
    y = ev.clientY
    if (from < 0) {
      if (Math.hypot(ev.clientX - down.clientX, y - down.clientY) < SLACK) return
      if (!begin()) return end(ev)
      frame = requestAnimationFrame(scroll)
    }
    place()
  }

  const end = (ev: PointerEvent) => {
    if (ev.pointerId !== pointerId) return
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', end)
    window.removeEventListener('pointercancel', end)
    cancelAnimationFrame(frame)
    if (from >= 0) {
      glideRows(list, () => {
        // Only here: it carries the transition of the rows, and without that one still on its way would jump ahead.
        document.body.classList.remove('row-drag')
        for (const s of slots) { s.el.style.transform = ''; s.el.classList.remove('is-lifted', 'drop-into') }
        if (to !== from && ev.type !== 'pointercancel') o.drop(to)
      }, { held: row })
    }
    o.done?.()
  }

  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', end)
}
