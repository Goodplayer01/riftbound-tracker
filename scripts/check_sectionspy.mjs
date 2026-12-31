// Which section of an open deck has its turn while scrolling (src/sectionSpy.ts).
import { turnAt, turns } from '../src/sectionSpy.ts'

let failed = 0
const assert = (ok, what) => { if (!ok) { failed++; console.error('FAIL', what) } }

/** Rows from their heights, 12 px apart, under a deck header. */
const stack = (from, header, heights) => {
  let y = from + header
  return heights.map((h) => { const r = { top: y, bottom: y + h }; y += h + 12; return r })
}
// Legend, Champion, Main Deck, Battlefields, Runes, Sideboard as measured in the app: a full deck, one with an empty
// sideboard, one that has only begun, and the wide window with Legend and Champion side by side.
const decks = {
  full: [228, [181, 181, 2084, 442, 243, 843]],
  noSideboard: [228, [181, 181, 2084, 442, 243, 113]],
  shortEnd: [228, [181, 181, 2084, 113, 113, 113]],
  begun: [181, [181, 113, 500, 113, 113, 113]],
  wide: [228, [181, 2084, 442, 243, 821]],
}
for (const [name, [header, heights]] of Object.entries(decks)) {
  for (const view of [500, 687, 868]) {
    for (const from of [0, 640]) {
      const rows = stack(from, header, heights)
      const starts = turns(rows, from, view)
      const what = `${name}, view ${view}, from ${from}`
      if (!starts) { assert(rows.at(-1).bottom - from - view < rows.length * 48, `${what}: only a short way has no turns`); continue }
      const end = rows.at(-1).bottom - view
      const room = [...starts.slice(1), end].map((s, i) => s - starts[i])
      assert(room.every((r) => r >= Math.min(72, (end - from) / rows.length) - 1e-6), `${what}: every row has its turn (${room.map(Math.round)})`)
      assert(turnAt(starts, from, -1) === 0 && turnAt(starts, end, -1) === rows.length - 1, `${what}: first at the top, last at the end`)
      // What is picked can be seen: at least a piece of the row stands in the view.
      rows.forEach((r, i) => {
        const s = starts[i]
        assert(r.top < s + view - 40 && r.bottom > s, `${what}: row ${i} is in view when its turn begins`)
      })
      // Down and up again in small steps: one after the other, none twice.
      const walk = (list) => { let now = -1; const seen = []; for (const s of list) { const t = turnAt(starts, s, now); if (t !== now) seen.push(t); now = t } return seen.join('') }
      const steps = Array.from({ length: Math.ceil((end - from) / 5) + 1 }, (_, i) => Math.min(end, from + i * 5))
      const order = rows.map((_, i) => i).join('')
      assert(walk(steps) === order, `${what}: down in order`)
      assert(walk(steps.reverse()) === [...order].reverse().join(''), `${what}: up in order`)
    }
  }
}

const starts = turns(stack(0, 228, decks.full[1]), 0, 687)
assert(turnAt(starts, starts[3] - 5, 3) === 3 && turnAt(starts, starts[3] - 5, 2) === 2, 'just beside a border nothing flips')
assert(turnAt(starts, starts[3] - 20, 3) === 2, 'a clear step back does')
assert(turnAt(starts, starts[5] + 5, 1) === 5, 'a long jump lands where it lands')
assert(turns([], 0, 500) === null && turns(stack(0, 181, [113, 113]), 0, 700) === null, 'nothing to scroll, nothing to pick')

if (failed) process.exit(1)
console.log('section spy ok')
