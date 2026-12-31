/** A list in which rows open, close, come and go (unfold.ts): where each of them starts and where it ends, in pixels on
 *  the screen. */
export type Box = { top: number; height: number }
export type Row = Box & { id: string; open?: boolean }
export type Way = { id: string; from: Box; to: Box }

/** Between two rows of the deck list. */
const GAP = 8

/**
 * The way of every row that is in sight before or after.
 *
 * - An open row, a new one and one that goes are cut to what is in sight of them: the lower edge takes the whole time for
 *   the way through the view, instead of rushing to an end far below.
 * - A row that is only in sight on one of the two ends waits right behind the edge on the other, next to its neighbour, as
 *   if nothing lay between them. So a deck far down in the list comes in at the same pace as one that is in sight.
 * - A row that is new or gone has no height on that end.
 *
 * All rows move at one pace, so rows that touch stay in touch on the whole way.
 */
export function ways(before: Row[], after: Row[], view: { top: number; bottom: number }): Way[] {
  const was = new Map(before.map((r) => [r.id, r]))
  const is = new Map(after.map((r) => [r.id, r]))
  const inSight = (r?: Row) => !!r && r.top < view.bottom && r.top + r.height > view.top
  // Rows that are gone keep their place behind the one they followed.
  const order = after.map((r) => r.id)
  before.forEach((r, i) => { if (!is.has(r.id)) order.splice(i ? order.indexOf(before[i - 1].id) + 1 : 0, 0, r.id) })
  const shown = order.filter((id) => inSight(was.get(id)) || inSight(is.get(id)))

  const place = (rows: Map<string, Row>, other: Map<string, Row>) => {
    const at = new Map<string, Box>()
    const here = shown.flatMap((id) => rows.get(id) ?? [])
    for (const r of here) {
      if (!inSight(r)) continue
      const cut = r.open || !other.has(r.id)
      const top = cut ? Math.max(r.top, view.top) : r.top
      at.set(r.id, { top, height: (cut ? Math.min(r.top + r.height, view.bottom) : r.top + r.height) - top })
    }
    // Nobody sees how tall an open row is behind the edge, so it is as tall there as when it is closed.
    const tall = (r: Row) => (r.open ? other.get(r.id)?.height ?? 0 : r.height)
    const first = here.findIndex((r) => at.has(r.id))
    for (let i = first - 1; i >= 0; i--) at.set(here[i].id, { top: at.get(here[i + 1].id)!.top - GAP - tall(here[i]), height: tall(here[i]) })
    for (let i = first + 1; first >= 0 && i < here.length; i++) {
      const above = at.get(here[i - 1].id)!
      if (!at.has(here[i].id)) at.set(here[i].id, { top: above.top + above.height + GAP, height: tall(here[i]) })
    }
    // Missing here: between its neighbours, without a height.
    let next: number | undefined
    for (const id of [...shown].reverse()) {
      if (!at.has(id)) at.set(id, { top: next ?? edge(at, view.top), height: 0 })
      next = at.get(id)!.top
    }
    return at
  }

  const from = place(was, is)
  const to = place(is, was)
  return shown.map((id) => ({ id, from: from.get(id)!, to: to.get(id)! }))
}

/** Below everything that has its place already. */
const edge = (at: Map<string, Box>, top: number) => (at.size ? Math.max(...[...at.values()].map((b) => b.top + b.height)) + GAP : top)
