import { cardsSeen, chanceAtLeast, deckStats, runesSeen } from '../src/deckStats.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const near = (a, b) => Math.abs(a - b) < 1e-9

// Against counted binomials.
const choose = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r }
const exact = (N, K, n, want) => { let p = 0; for (let x = want; x <= Math.min(K, n); x++) if (n - x <= N - K) p += (choose(K, x) * choose(N - K, n - x)) / choose(N, n); return p }
for (const [N, K, n, w] of [[39, 3, 4, 1], [39, 3, 6, 1], [39, 12, 9, 3], [12, 4, 4, 2], [12, 8, 6, 3], [12, 10, 4, 3], [39, 39, 4, 4]]) {
  assert(near(chanceAtLeast(N, K, n, w), exact(N, K, n, w)), `P(${N},${K},${n},>=${w}): ${chanceAtLeast(N, K, n, w)} vs ${exact(N, K, n, w)}`)
}
assert(chanceAtLeast(39, 0, 10, 1) === 0 && chanceAtLeast(39, 3, 0, 1) === 0 && chanceAtLeast(39, 3, 4, 0) === 1, 'edges')
assert(near(chanceAtLeast(39, 3, 60, 1), 1), 'more draws than cards: every card is seen')

// Core Rules: 4 cards, mulligan up to 2, one draw per turn, 2 runes per turn (3 on turn 1 going second).
assert(cardsSeen(0, false) === 4 && cardsSeen(0, true) === 6 && cardsSeen(3, false) === 7, 'cards seen')
assert(runesSeen(3, true) === 6 && runesSeen(3, false) === 7 && runesSeen(0, true) === 0, 'runes seen')

const card = (id, o) => [id, { id, name: id, code: id, types: ['Unit'], domains: ['Fury'], energy: 2, might: 3, ...o }]
const byId = new Map([
  card('a', {}),
  card('a-alt', { name: 'a', altArt: true }),
  card('big', { energy: 9, might: 8, domains: ['Fury', 'Body'], power: 2 }),
  card('zap', { types: ['Spell'], might: null, energy: 1, power: 1 }),
  card('fury', { types: ['Rune'], energy: null, might: null }),
  card('champ', { superTypes: ['Champion'] }),
])
const s = deckStats([
  { id: 'a', qty: 2, section: 'main' },
  { id: 'a-alt', qty: 1, section: 'main' },
  { id: 'big', qty: 1, section: 'main' },
  { id: 'zap', qty: 3, section: 'main' },
  { id: 'zap', qty: 1, section: 'sideboard' },
  { id: 'champ', qty: 1, section: 'champion' },
  { id: 'fury', qty: 8, section: 'rune' },
], byId)
assert(s.total === 7 && s.types.Unit === 4 && s.types.Spell === 3, 'only the Main Deck counts')
assert(s.energy[2].Unit === 3 && s.energy[7].n === 1 && s.energy[1].Spell === 3, 'Energy curve, 7 and more in the last column')
assert(s.might[3] === 3 && s.might[7] === 1, 'Might curve of the units')
assert(near(s.avgEnergy, (3 * 2 + 9 + 3) / 7), 'average Energy')
assert(s.lines.length === 3 && s.lines.find((l) => l.name === 'a').qty === 3 && s.lines[0].name === 'zap', 'prints share a line, cheapest first')
assert(s.runes[0].join() === 'Fury,8' && s.domains[0].join() === 'Fury,7' && s.domains[1].join() === 'Body,1', 'runes and domains')
assert(s.power.get('Fury') === 5 && s.power.get('Body') === 2, 'Power per domain, two domains count for both')

console.log('check_deckstats ok')
