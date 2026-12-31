// The Legends the home page's banner offers and the crops that show their faces (src/bannerArt.ts).
import fs from 'node:fs'
import { bannerFor, bannerPrints, FACES, faceClose, faceStyle, PLAIN } from '../src/bannerArt.ts'
import { cardKey } from '../src/deckHelpers.ts'

let failed = 0
const assert = (ok, what) => { if (!ok) { failed++; console.error('FAIL', what) } }

const raw = JSON.parse(fs.readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8'))
const legends = (Array.isArray(raw) ? raw : raw.cards).filter((c) => c.types.includes('Legend'))
const prints = bannerPrints(legends)
const numberOf = (id) => /^[a-z]+-\d+/.exec(id)?.[0]

// Every Legend once as the ordinary print and at most once overnumbered, nothing else.
const offered = Map.groupBy(prints, cardKey)
for (const key of new Set(legends.map(cardKey))) {
  const own = offered.get(key) ?? []
  assert(own.filter((c) => !c.overnumbered).length === 1, `one ordinary print of ${key}: ${own.map((c) => c.id)}`)
  assert(own.filter((c) => c.overnumbered).length <= 1, `at most one overnumbered print of ${key}: ${own.map((c) => c.id)}`)
}
assert(prints.every((c) => !c.signed && c.set !== 'PROMO'), 'no signed and no promo prints')

// Whatever print a deck or an older version of the app names, the banner shows an offered one of the same Legend.
for (const c of legends) {
  const worn = bannerFor(c, prints)
  assert(prints.includes(worn) && cardKey(worn) === cardKey(c), `${c.id} wears ${worn.id}`)
  if (prints.includes(c)) assert(worn === c, `${c.id} wears itself, not ${worn.id}`)
  if (c.signed) assert(numberOf(worn.id) === numberOf(c.id), `signed ${c.id} wears the picture with its number, not ${worn.id}`)
}

// The face of every offered print was looked up, and it lies well inside every place that shows it.
const known = new Set(Object.keys(FACES))
for (const c of prints) assert(known.delete(numberOf(c.id)), `where the face is on ${c.id} (FACES)`)
assert(known.size === 0, `faces without a print: ${[...known]}`)
const inside = (style, [x, y], down, what) => {
  const across = 1e4 / parseFloat(style.backgroundSize)
  const [px, py] = style.backgroundPosition.split(' ').map(parseFloat)
  assert(px >= 0 && px <= 100 && py >= 0 && py <= 100, `${what} stays on the card: ${style.backgroundPosition}`)
  const at = [(x - (px / 100) * (100 - across)) / across, (y - (py / 100) * (100 - down)) / down]
  assert(at.every((v) => v > .08 && v < .92), `${what} shows the face: ${at.map((v) => v.toFixed(2))}`)
}
for (const c of prints) {
  const face = FACES[numberOf(c.id)]
  for (const seen of [.2, .33, .4]) {
    const style = faceStyle(c.id, seen)
    inside(style, face, 100 * seen, `${c.id} at ${seen}`)
    assert(parseFloat(style['--in']) >= 0, `${c.id} at ${seen}: the fade never moves to the left`)
  }
  inside(faceStyle(c.id, .28, PLAIN), face, 28, `${c.id} in the picker`)
  const close = faceClose(c.id)
  inside(close, face, (1e4 / parseFloat(close.backgroundSize)) * (744 / 1039), `${c.id} as a small square`)
}
// A Legend nobody has looked at yet still gets a usable crop.
inside(faceStyle('new-001', .33), [50, 22], 33, 'an unknown print')

if (failed) process.exit(1)
console.log(`banner: ${offered.size} Legends, ${prints.length} prints`)
