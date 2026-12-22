import { readFileSync } from 'node:fs'
import { buildToplists, parseTopDecks, LISTS_PER_LEGEND } from './toplists_parse.mjs'
import { adviceFor, fitPlan, isEmptyPlan, mostPlayed, opponentProfile, swapCount, swapLines, trickKind, typicalTricks } from '../src/sideboard.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)

// Riot's article markup: colon inside or after the bold label, the count glued to an entity, a standings table before.
const html = `<script>"Sideboard:"</script><table><tr><td><p>Sett</p></td><td><p>3</p></td></tr></table>
<h3>Player</h3><p><strong>Legend Rank</strong>: #1/14</p>
<p><strong>Legend</strong>:<br>1 Sett, The Boss</p><p><strong>Champion</strong>:<br>1 Sett, Kingpin</p>
<p><strong>Main Deck:</strong><br>36 Doran&#x27;s Shield<br>2 Salvage</p><p><strong>Battlefields</strong>:<br>1 Navori</p>
<p><strong>Rune Pool</strong>:<br>12 Body Rune</p><p><strong>Sideboard</strong>:<br>3 Salvage<br>1 Unknown Card</p><p>&nbsp;</p>
<h3>Next player</h3><p>5 Salvage</p>`
const [deck, ...more] = parseTopDecks(html)
assert(more.length === 0, 'one deck')
same(deck, { legend: 'Sett, The Boss', champion: [[1, 'Sett, Kingpin']], main: [[36, "Doran's Shield"], [2, 'Salvage']], bf: [[1, 'Navori']], side: [[3, 'Salvage'], [1, 'Unknown Card']] }, 'sections read, nothing after the deck')

const card = (name, subtitle, types, extra = {}) => ({ id: name, name, subtitle, types, domains: [], might: null, ...extra })
const cards = [
  card('Sett', 'The Boss', ['Legend']), card('Sett', 'Kingpin', ['Unit'], { might: 5 }), card("Doran's Shield", null, ['Gear']),
  card('Salvage', null, ['Spell']), card('Navori', null, ['Battlefield']),
]
const built = buildToplists([{ date: '2026-01-01', decks: [deck] }, { date: '2026-05-01', decks: [deck, { ...deck, side: [] }, { ...deck, legend: 'Nobody' }, { ...deck, main: [[5, 'Salvage']] }] }], cards)
assert(built.lists === 2, 'decks without sideboard, Legend or most of the Main Deck left out')
const sett = built.legends['Sett, The Boss']
same([sett.n, sett.from, sett.to], [2, '2026-01-01', '2026-05-01'], 'lists and dates')
same(sett.main['Salvage'], [2, 4], 'lists and copies')
same(sett.side, { Salvage: [2, 6] }, 'unknown names dropped')
const many = buildToplists([{ date: '2026-01-01', decks: [deck] }, { date: '2026-05-01', decks: Array(LISTS_PER_LEGEND).fill(deck) }], cards)
assert(many.legends['Sett, The Boss'].from === '2026-05-01', 'only the newest lists count')

// What the opponent plays.
const cardOf = (n) => cards.find((c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name) === n)
const profile = opponentProfile(sett, cardOf, () => '')
same(profile, { gear: 36, spells: 2, trash: 0, small: 0, big: 1 }, 'average copies per Main Deck')
same(mostPlayed({ B: [1, 1], A: [2, 2] }, 2), [{ name: 'A', share: 1 }, { name: 'B', share: 0.5 }], 'share of the lists')
assert(trickKind('[Hidden] (Hide now.)\n[Action] (Play on your turn.)\nStun a unit.') === 'hidden', 'hidden beats action')
assert(trickKind('[Quick-Draw] (This has [Reaction].)\n[Equip] [1]') === 'reaction', 'quick-draw is a reaction')
assert(trickKind('Deal 3 to a unit.\nYour spells have [Reaction].') === null, 'a mention in prose is no trick')
same(typicalTricks({ n: 4, main: { X: [4, 9], Y: [1, 1], Z: [3, 3] } }, (n) => (n === 'Z' ? 'Draw 1.' : '[Action] Deal 2.')).map((x) => x.name), ['X', 'Y'], 'tricks in a quarter of the lists')

// Advice, on the real cards' texts.
const real = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards
const none = { gear: 0, spells: 0, trash: 0, small: 0, big: 0 }
const all = { gear: 99, spells: 99, trash: 99, small: 99, big: 99 }
const ask = (name, p, domains = []) => {
  const c = real.find((x) => (x.subtitle ? `${x.name}, ${x.subtitle}` : x.name) === name)
  assert(c, `${name} is in the catalogue`)
  const a = adviceFor(c, c.rulesText || '', domains, p)
  return a && `${a.verdict} ${a.target ?? a.domain}`
}
for (const [name, target] of [['Salvage', 'gear'], ['Disarming Rake', 'gear'], ['Thermo Beam', 'gear'], ['Turn to Dust', 'gear'], ['Not So Fast', 'spells'], ['Unyielding Spirit', 'spells'], ['Disposal Order', 'trash'], ['Gust', 'small']]) {
  assert(ask(name, all) === `good ${target}`, `${name} is good against ${target}: ${ask(name, all)}`)
  assert(ask(name, none) === `bad ${target}`, `${name} is dead without ${target}: ${ask(name, none)}`)
}
assert(ask('Vengeance', all) === 'good big' && ask('Vengeance', none) === null, 'hard removal is never called weak')
assert(ask('Baron Nashor', none) === null, 'a unit is not taken out for a side effect')
assert(ask('Aspiring Engineer', all) === null, 'gear from the own trash is no answer')
assert(ask('Salvage', { ...none, gear: 4 }) === null, 'an ordinary count gives no advice')
assert(ask('Salvage', null) === null, 'no lists, no advice')
assert(ask('Decree of Focus', null, ['Fury', 'Body']) === 'good Fury' && ask('Decree of Focus', all, ['Calm']) === 'bad Fury', 'domain cards need the domain, lists or not')

// The plan follows the deck.
const main = swapLines([{ card: cards[3], qty: 2 }, { card: cards[2], qty: 1 }, { card: { ...cards[3], id: 'alt' }, qty: 1 }])
same(main.map((l) => [l.name, l.qty]), [['Salvage', 3], ["Doran's Shield", 1]], 'prints of a card are one line')
const plan = fitPlan({ out: { Salvage: 9, Gone: 2, "Doran's Shield": -1 }, in: { Salvage: 1 }, first: 'Navori', second: 'Sold one', note: 'x' }, main, [], ['Navori'])
same(plan, { out: { Salvage: 3 }, in: {}, first: 'Navori', note: 'x' }, 'clamped to the deck, unknown cards and Battlefields dropped')
assert(swapCount(plan.out) === 3 && !isEmptyPlan(plan), 'swap count')
for (const broken of [undefined, null, 5, { out: 3, in: null, note: 7 }]) assert(isEmptyPlan(fitPlan(broken, main, main, [])), 'broken plans read as empty')

// The baked file: names must be the catalogue's, or cards would show without art.
const file = JSON.parse(readFileSync(new URL('../public/toplists.json', import.meta.url), 'utf8'))
const names = new Set(real.map((c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name)))
for (const [legend, l] of Object.entries(file.legends)) {
  assert(names.has(legend) && l.n > 0 && l.from <= l.to, `${legend} is a Legend with lists`)
  for (const name of [...Object.keys(l.main), ...Object.keys(l.side), ...Object.keys(l.bf)]) assert(names.has(name), `${name} is in the catalogue`)
}

console.log('check_sideboard: ok')
