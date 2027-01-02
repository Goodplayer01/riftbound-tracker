// Where the faces of the opponents stand on the line of chances (src/faces.ts).
import { placeFaces, placeOf, reachOf, ROOMY } from '../src/faces.ts'

let failed = 0
const assert = (ok, what) => { if (!ok) { failed++; console.error('FAIL', what) } }

assert(placeOf(0.5, 0.2, 800) === 400 && Math.abs(placeOf(0.6, 0.2, 800) - 600) < 1e-9, '50 % in the middle, the rest to scale')
assert(placeOf(0, 0.2, 800) === 0 && placeOf(1, 0.2, 800) === 800, 'nobody leaves the line')
assert(reachOf([0.5, 0.52]) === 0.14 && reachOf([0.3]) > 0.2 && reachOf([0.95]) === 0.3, 'the line goes as far as the chances, within reason')
assert(placeFaces([], 500, 300).length === 0, 'nobody to place')

/** Made-up opponents: common ones, then ever rarer ones, their chances all over the place, or all close together. */
const fields = {
  spread: Array.from({ length: 24 }, (_, i) => ({ share: 0.1 / (1 + i * 0.4), p: 0.5 + 0.2 * Math.sin(i * 7.3) })),
  close: Array.from({ length: 22 }, (_, i) => ({ share: 0.06 - i * 0.002, p: 0.5 + 0.04 * Math.sin(i * 5.1) })),
  few: [{ share: 0.2, p: 0.5 }, { share: 0.2, p: 0.5 }, { share: 0.01, p: 0.5 }],
}
for (const [name, legends] of Object.entries(fields)) {
  for (const [width, height] of [[400, 330], [528, 330], [690, 330], [860, 264], [1044, 264]]) {
    const faces = placeFaces(legends, width, height)
    const what = `${name}, ${width} × ${height}`
    const reach = reachOf(legends.map((l) => l.p))
    for (const [i, a] of faces.entries()) {
      const at = placeOf(legends[i].p, reach, width)
      assert(a.x === Math.min(width - a.size / 2, Math.max(a.size / 2, at)), `${what}: face ${i} stands at its chance`)
      assert(Math.abs(a.y) + a.size / 2 <= height / 2, `${what}: face ${i} is inside`)
      for (const [j, b] of faces.entries()) {
        if (j <= i) continue
        assert(Math.hypot(a.x - b.x, a.y - b.y) > (a.size + b.size) / 2, `${what}: ${i} and ${j} do not cover each other`)
        assert(legends[i].share < legends[j].share || a.size >= b.size, `${what}: the more common one is not the smaller one`)
        // The number is about 34 × 17 px and hangs out 6 px below its face.
        const [up, low] = a.y < b.y ? [a, b] : [b, a]
        if (up.size < ROOMY) continue
        const side = Math.max(0, Math.abs(up.x - low.x) - 17)
        const below = Math.max(0, low.y - (up.y + up.size / 2 + 6))
        assert(Math.hypot(side, below) >= low.size / 2 - 1, `${what}: the number of ${up === a ? i : j} can be read`)
      }
    }
  }
}

// Where there is no room at all they still come back instead of shrinking for ever.
assert(placeFaces(Array.from({ length: 30 }, () => ({ share: 0.03, p: 0.5 })), 300, 200).length === 30, 'too many for the place')

if (failed) process.exit(1)
console.log('check_faces ok')
