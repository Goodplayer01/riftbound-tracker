import { readFileSync } from 'node:fs'
import { daysUntil, headlines, isRoadmapFile, setOf, upcoming } from '../src/roadmap.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

// The shipped file must pass the same check the app uses, or the app would ignore it.
const file = JSON.parse(readFileSync(new URL('../public/roadmap.json', import.meta.url), 'utf8'))
assert(isRoadmapFile(file), 'public/roadmap.json is valid')
const bad = file.items.findIndex((i, n) => !isRoadmapFile({ ...file, items: [i] }))
assert(bad === -1, `item ${bad} is invalid`)
assert(!isRoadmapFile({ ...file, items: [{ kind: 'release', name: 'X', from: '2027-02-30x' }] }), 'bad day rejected')
assert(!isRoadmapFile({ ...file, items: [{ kind: 'release', name: 'X', from: '2027-02-10', to: '2027-02-01' }] }), 'end before start rejected')
assert(!isRoadmapFile({ ...file, items: [{ kind: 'party', name: 'X', from: '2027-02-10' }] }), 'unknown kind rejected')
assert(!isRoadmapFile({ ...file, items: [{ kind: 'regional', name: 'X', from: '2027-02-10', buy: 3 }] }), 'non-text buy rejected')

// Upcoming: running dates stay, past ones go, soonest first.
const items = [
  { kind: 'release', name: 'Later', from: '2027-01-29' },
  { kind: 'convention', name: 'Running', from: '2026-10-28', to: '2026-11-01' },
  { kind: 'showdown', name: 'Past', from: '2026-10-20' },
  { kind: 'regional', name: 'Soon', from: '2026-11-06', to: '2026-11-08' },
]
assert(upcoming(items, '2026-10-30').map((i) => i.name).join() === 'Running,Soon,Later', 'upcoming order and filter')
assert(daysUntil(items[3], '2026-10-30') === 7 && daysUntil(items[1], '2026-10-30') === 0, 'days until start, 0 while running')

// On top: the next date, the next set and the next one in Germany, never one of them twice.
const top = (list, day) => headlines(list, day).map((h) => `${h.why}:${h.item.name}`).join()
const german = { kind: 'regional', name: 'Home', from: '2027-05-21', country: 'DE' }
assert(top([...items, german], '2026-10-30') === 'next:Running,set:Later,germany:Home', 'three different headlines')
assert(top([...items, german], '2026-12-01') === 'next:Later,germany:Home', 'the next date is the next set: once')
assert(top([german], '2026-12-01') === 'next:Home' && top([german], '2027-06-01') === '', 'one date, no date')

// A date's set comes from its name.
const sets = { OGS: 'Proving Grounds', LGC: 'Legacy', 'LGC-NN': 'Legacy', OGN: 'Origins' }
assert(setOf({ name: 'Regional Championship (Legacy)' }, sets) === 'LGC', 'set in brackets, not its Nexus Night set')
assert(setOf({ name: 'Proving Grounds, 2nd Edition' }, sets) === 'OGS' && setOf({ name: 'The Reckoning' }, sets) === undefined, 'reprint and a set that is not out')

console.log('ok')
