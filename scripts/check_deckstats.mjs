import { betterRunes, cardsSeen, chanceAtLeast, curveOf, deckStats, onTime, runesSeen } from '../src/deckStats.ts'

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
  card('axe', { types: ['Gear'], might: 2, energy: 2 }),
  card('fury', { types: ['Rune'], energy: null, might: null }),
  card('champ', { superTypes: ['Champion'] }),
])
const s = deckStats([
  { id: 'zap', qty: 3, section: 'main' },
  { id: 'axe', qty: 1, section: 'main' },
  { id: 'a', qty: 2, section: 'main' },
  { id: 'a-alt', qty: 1, section: 'main' },
  { id: 'big', qty: 1, section: 'main' },
  { id: 'zap', qty: 1, section: 'sideboard' },
  { id: 'champ', qty: 1, section: 'champion' },
  { id: 'fury', qty: 8, section: 'rune' },
], byId)
assert(s.total === 8 && s.champion.name === 'champ', 'only the Main Deck counts, the Champion is named beside it')
assert(s.lines.map((l) => `${l.name}${l.qty}${l.type}`).join() === 'a3Unit,big1Unit,zap3Spell,axe1Gear', `prints share a line, by kind and copies: ${s.lines.map((l) => l.name + l.qty + l.type)}`)
assert(near(s.avgEnergy, (3 * 2 + 9 + 3 + 2) / 8), 'average Energy')
assert(s.runes.join(';') === 'Fury,8', 'runes')

// Every card lies on what is under it in its column: Units at the bottom, then Spells, then Gear.
const energy = curveOf(s.lines, 'energy')
assert(energy.tall.join() === '0,3,4,0,0,0,0,1', `Energy curve, 7 and more in the last column: ${energy.tall}`)
assert(energy.at.get('a').under === 0 && energy.at.get('axe').under === 3 && energy.at.get('big').col === 7, 'places in the Energy curve')
const might = curveOf(s.lines, 'might')
assert(might.tall.join() === '0,0,0,3,0,0,0,1' && !might.at.has('zap') && !might.at.has('axe'), 'only Units stand in the Might curve')

// Power on time: a card for 2 Energy and 1 Power is paid in turn 1 when one of the 2 runes has its domain.
const line = (o, qty = 1) => ({ name: o.name ?? 'x', qty, type: 'Unit', card: { types: ['Unit'], energy: 2, domains: ['Fury'], power: 1, ...o } })
const runes = [['Fury', 6], ['Body', 6]]
const one = 1 - (choose(6, 2) / choose(12, 2))
assert(near(onTime([line({})], runes, true), one), 'one Power out of two runes')
assert(near(onTime([line({}, 3), line({ domains: ['Fury', 'Body'] }, 1)], runes, true), (3 * one + 1) / 4), 'every copy counts, and two domains take either rune')
assert(near(onTime([line({})], [['Fury', 12]], true), 1) && onTime([line({ power: null })], runes, true) === null, 'one domain is always there, no Power no number')
assert(onTime([line({})], runes, false) > one, 'going second there is a rune more')

const split = betterRunes([line({ power: 2, energy: 3 }, 3)], [['Body', 8], ['Fury', 4]], true)
assert(split.join(';') === 'Body,4;Fury,8', `the runes go where the Power is needed, but at least 4 of each stay: ${split}`)
assert(betterRunes([line({ power: 2, energy: 3 }, 3)], [['Fury', 8], ['Body', 4]], true) === null, 'nothing to say when it cannot get better')
assert(betterRunes([line({ power: null })], runes, true) === null && betterRunes([line({})], [['Fury', 12]], true) === null, 'nothing to say without Power or with one domain')

console.log('check_deckstats ok')
