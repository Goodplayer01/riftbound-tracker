import type { DeckSection } from './types'

/** Scrolling an open deck picks the section in front of you, so the card search on the right already shows what fits
 *  there. The rows (Legend and Champion share one in a very wide window) take turns along the way. */

/** A row keeps its turn for at least this much scrolling: less than an empty section is high, so that it can be seen when
 *  its turn begins, and enough that a notch of the wheel (100 px) does not jump over it. */
const TURN = 72
/** And its turn does not begin before this much of it stands in the view. */
const SEEN = 48
/** With less way than this per row the deck as good as fits into the view: then nothing is picked by scrolling. */
const TOO_SHORT = 48
/** Just beside a border the row before keeps its turn, so it does not flip to and fro. */
const SLACK = 12
/** So long (ms) a row must have its turn before it is picked: rows that only fly past stay out. */
const REST = 120
/** What was picked by hand stays for this much scrolling, longer while all of it is in view. */
const HELD = 80
const HELD_IN_VIEW = 200

export type Row = { top: number; bottom: number }

/** From which scroll position on each row has its turn, null when there is too little to scroll. `from` is where the deck
 *  begins, `view` the height of the list. The rows are met by a line that runs along: at the deck's start it is the upper
 *  edge of the view, at its end the lower one. So the short sections at the end get their turn too, although they never
 *  come near the top. */
export function turns(rows: Row[], from: number, view: number): number[] | null {
  const n = rows.length
  if (!n) return null
  const height = rows[n - 1].bottom - from
  const way = height - view
  if (way < n * TOO_SHORT) return null
  const least = Math.min(TURN, way / n)
  const starts = rows.map((r) => Math.max(from + ((r.top - from) * way) / height, r.top + SEEN - view))
  starts[0] = from
  for (let i = n - 1; i > 0; i--) starts[i] = Math.min(starts[i], (i === n - 1 ? from + way : starts[i + 1]) - least)
  for (let i = 1; i < n; i++) starts[i] = Math.max(starts[i], starts[i - 1] + least)
  return starts
}

/** Whose turn it is at a scroll position. `now` had it so far (-1: nobody). */
export function turnAt(starts: number[], at: number, now: number): number {
  let i = 0
  while (i + 1 < starts.length && at >= starts[i + 1]) i++
  const beside = now >= 0 && Math.abs(i - now) === 1 && Math.abs(at - starts[Math.max(i, now)]) < SLACK
  return beside ? now : i
}

/** Watches the deck list while a deck is open. `active` is the section the deck opened with: it stays until the way down
 *  has reached it. Sections carry `data-sec`, and `data-room` while cards are missing. */
export function watchSections(list: HTMLElement, active: DeckSection, pick: (sec: DeckSection) => void) {
  let turn = -1
  let opening = true
  let hand: number | null = null
  let led = false
  let height = 0
  let timer = 0
  let mouse = 0

  const look = () => {
    const deck = list.querySelector('.deck-acc-item.expanded')
    if (!deck) return null
    const zero = list.getBoundingClientRect().top - list.scrollTop
    const rows: (Row & { els: HTMLElement[] })[] = []
    for (const el of deck.querySelectorAll<HTMLElement>('[data-sec]')) {
      const r = el.getBoundingClientRect()
      const row = rows.at(-1)
      if (row && Math.abs(row.top - (r.top - zero)) < 4) {
        row.els.push(el)
        row.bottom = Math.max(row.bottom, r.bottom - zero)
      } else rows.push({ top: r.top - zero, bottom: r.bottom - zero, els: [el] })
    }
    const starts = turns(rows, deck.getBoundingClientRect().top - zero, list.clientHeight)
    return starts && { rows, starts, at: list.scrollTop }
  }

  /** Side by side: the one that still needs its card, else the one the pointer is over. */
  const oneOf = (els: HTMLElement[]) =>
    (els.find((e) => e.dataset.room != null) ?? els.find((e) => mouse <= e.getBoundingClientRect().right) ?? els[0]).dataset.sec as DeckSection

  const scrolled = () => {
    // The list moved because something in it grew or shrank, or while the search beside it slides (slideBeside in
    // motion.tsx): nobody scrolled.
    if (list.getAnimations().some((a) => a.id === 'beside')) return
    if (list.scrollHeight !== height) { height = list.scrollHeight; return }
    if (led) return
    // A dragged card lies over the page: its list must stay as it is until the drop.
    if (document.querySelector('.dragging')) return
    const v = look()
    if (!v) return
    const t = turnAt(v.starts, v.at, turn)
    const own = v.rows.findIndex((r) => r.els.some((e) => e.dataset.sec === active))
    if (opening && t < own) { turn = t; return }
    opening = false
    if (hand != null) {
      const inView = own >= 0 && v.rows[own].top >= v.at && v.rows[own].bottom <= v.at + list.clientHeight
      if (Math.abs(v.at - hand) < (inView ? HELD_IN_VIEW : HELD)) return
      hand = null
      turn = -1
    }
    if (t === turn) return
    turn = t
    window.clearTimeout(timer)
    if (t !== own) timer = window.setTimeout(() => { active = oneOf(v.rows[t].els); pick(active) }, REST)
  }

  const byHand = () => {
    window.clearTimeout(timer)
    opening = false
    hand = list.scrollTop
  }
  const down = (e: PointerEvent) => { if ((e.target as Element).closest('[data-sec]')) byHand() }
  const arrived = () => { if (led) { led = false; byHand() } }
  const move = (e: PointerEvent) => { mouse = e.clientX }

  // The jump to the opened deck comes first (scrollDeckToTop).
  const start = window.setTimeout(() => {
    height = list.scrollHeight
    list.addEventListener('scroll', scrolled, { passive: true })
    list.addEventListener('scrollend', arrived)
  }, 150)
  list.addEventListener('pointerdown', down)
  list.addEventListener('pointermove', move, { passive: true })
  return {
    /** The section changed, by a click, a drop or from here. */
    changed(sec: DeckSection) {
      if (sec === active) return
      active = sec
      byHand()
    },
    /** The app itself goes to the section it has picked: what lies on the way has no turn. */
    lead(to: Element, behavior: ScrollBehavior) {
      const r = to.getBoundingClientRect(), view = list.getBoundingClientRect()
      led = r.top < view.top || r.bottom > view.bottom
      byHand()
      to.scrollIntoView({ block: 'nearest', behavior })
    },
    stop() {
      window.clearTimeout(start)
      window.clearTimeout(timer)
      list.removeEventListener('scroll', scrolled)
      list.removeEventListener('scrollend', arrived)
      list.removeEventListener('pointerdown', down)
      list.removeEventListener('pointermove', move)
    },
  }
}
