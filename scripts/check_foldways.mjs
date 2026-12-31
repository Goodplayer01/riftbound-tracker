// Where the rows of the deck list start and end when one opens, closes, comes or goes (src/foldWays.ts).
import { ways } from '../src/foldWays.ts'

let failed = 0
const assert = (ok, what) => { if (!ok) { failed++; console.error('FAIL', what) } }

const view = { top: 100, bottom: 800 }
/** Rows `[id, height, open]` one below the other, 8 px apart, scrolled down by `scroll`. */
const list = (scroll, rows) => {
  let y = view.top - scroll
  return rows.map(([id, height, open = false]) => { const r = { id, top: y, height, open }; y += height + 8; return r })
}
const decks = (open, n = 12, tall = 3000) => Array.from({ length: n }, (_, i) => (i === open ? [`d${i}`, tall, true] : [`d${i}`, 84]))
const same = (box, top, height) => Math.abs(box.top - top) < 0.01 && Math.abs(box.height - height) < 0.01
const find = (found, id) => found.find((w) => w.id === id)

/** Whatever happens: rows that touch stay in touch on the whole way, nobody moves over anybody, and nobody flies in from
 *  far away. */
const smooth = (what, before, after) => {
  const found = ways(before, after, view)
  for (const p of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) {
    const now = found.map(({ from, to }) => ({ top: from.top + (to.top - from.top) * p, height: from.height + (to.height - from.height) * p }))
    now.slice(1).forEach((r, i) => {
      const gap = r.top - now[i].top - now[i].height
      assert(gap > -0.01 && gap < 8.01, `${what}: ${found[i].id} and ${found[i + 1].id} stay in touch at ${p} (${gap.toFixed(1)} px)`)
    })
  }
  const seen = (r) => r && r.top < view.bottom && r.top + r.height > view.top
  const real = new Set([...before, ...after].filter(seen).map((r) => r.id))
  assert(found.length === real.size && found.every((w) => real.has(w.id)), `${what}: exactly the rows somebody sees (${found.length} of ${real.size})`)
  // One that is seen closed at both ends starts and ends where it really is.
  for (const { id, from, to } of found) {
    const [b, a] = [before, after].map((rows) => rows.find((r) => r.id === id))
    if (seen(b) && a && !b.open) assert(same(from, b.top, b.height), `${what}: ${id} starts where it was`)
    if (seen(a) && b && !a.open) assert(same(to, a.top, a.height), `${what}: ${id} ends where it is`)
  }
  return found
}

{
  const found = smooth('opens', list(0, decks(-1)), list(92, decks(1)))
  assert(same(find(found, 'd1').from, 192, 84) && same(find(found, 'd1').to, 100, 700), 'opens: from its row to the whole view, not further')
  assert(find(found, 'd2').to.top === 808 && find(found, 'd7').to.top === 808 + 5 * 92, 'opens: the ones below wait right behind the edge')
}
{
  const found = smooth('a short one opens', list(0, decks(-1)), list(92, decks(1, 12, 300)))
  assert(same(find(found, 'd1').to, 100, 300) && find(found, 'd2').to.top === 408, 'a short one opens: the ones below are in sight')
}
{
  const found = smooth('closes far down', list(1500, decks(1)), list(92, decks(-1)))
  assert(same(find(found, 'd1').from, 100, 700) && same(find(found, 'd1').to, 100, 84), 'closes far down: from the whole view to its row')
  assert(find(found, 'd2').from.top === 808, 'closes far down: the next ones come from the lower edge')
}
smooth('closes at its end', list(2600, decks(1)), list(92, decks(-1)))
smooth('the last one closes', list(396 + 2916, decks(11)), list(396, decks(-1)))
{
  const found = smooth('another one opens', list(2600, decks(1)), list(3 * 92, decks(3)))
  assert(same(find(found, 'd1').to, 100 - 2 * 92, 84), 'another one opens: the old one is a row above the edge')
}
smooth('one above opens', list(500, decks(5)), list(0, decks(0)))
{
  const far = smooth('far down', list(92, decks(1, 60)), list(50 * 92, decks(50, 60)))
  assert(far.length < 6 && find(far, 'd50').from.top === 808, 'far down: comes in from the edge as if nothing lay between')
}
{
  const found = smooth('a new one', list(0, decks(-1)), list(0, [['new', 600, true], ...decks(-1)]))
  assert(same(find(found, 'new').from, 100, 0) && same(find(found, 'new').to, 100, 600), 'a new one: grows from nothing')
}
{
  const found = smooth('one goes', list(0, decks(-1)), list(0, decks(-1).filter(([id]) => id !== 'd2')))
  assert(same(find(found, 'd2').from, 284, 84) && same(find(found, 'd2').to, 284, 0), 'one goes: to nothing, right where it was')
  assert(found.map((w) => w.id).join() === 'd0,d1,d2,d3,d4,d5,d6,d7,d8', 'one goes: keeps its place in the order, one more comes up')
}
smooth('an open one goes', list(700, decks(4)), list(0, decks(-1).filter(([id]) => id !== 'd4')))
smooth('all go', list(0, decks(-1)), [])
smooth('all come back', [], list(0, decks(0)))
{
  // A category folds: its heading stays, everything under it goes, the next category moves up.
  const rows = [['g:a', 36], ...decks(-1, 15).map(([id, h]) => [`a${id}`, h]), ['g:b', 36], ...decks(-1, 15).map(([id, h]) => [`b${id}`, h])]
  const found = smooth('a category folds', list(0, rows), list(0, rows.filter(([id]) => !id.startsWith('ad'))))
  assert(find(found, 'g:b').from.top === 808 && find(found, 'g:b').to.top === 144, 'a category folds: the next one comes from the edge')
  smooth('a category unfolds', list(0, rows.filter(([id]) => !id.startsWith('ad'))), list(0, rows))
}
{
  // The blocks in an open deck: the missing cards push the sections down.
  const found = smooth('a tall block opens', list(-200, [['sections', 4000]]), list(-200, [['missing', 2600], ['sections', 4000]]))
  assert(same(find(found, 'missing').to, 300, 500) && find(found, 'sections').to.top === 808, 'a tall block opens: cut to what is in sight')
  smooth('a tall block closes', list(-200, [['missing', 2600], ['sections', 4000]]), list(-200, [['sections', 4000]]))
}
assert(ways([], [], view).length === 0 && ways(list(0, decks(-1)).slice(9), list(0, decks(-1)).slice(9), view).length === 0, 'nothing in sight, nothing to move')

if (failed) process.exit(1)
console.log('fold ways ok')
