import { readFileSync } from 'node:fs'
import { BANS, banStatus } from '../src/banlist.ts'
import { displayCardName } from '../src/deckHelpers.ts'
import { articleHead, buildToplists, parseTopDecks, playedBanned, LISTS_PER_LEGEND } from './toplists_parse.mjs'
import { adviceFor, asOneList, fitPlan, isEmptyPlan, knownCards, opponentProfile, suggestCards, swapCount, swapLines, trickKind } from '../src/sideboard.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)

// Riot's article markup: colon inside or after the bold label, the count glued to an entity, a standings table before.
const html = `<meta property="og:title" content="Somewhere&#x27;s Top Decks" data-next-head=""/><script>"publishDate":"2026-12-17T17:00:00.000Z" "Sideboard:"</script><table><tr><td><p>Sett</p></td><td><p>3</p></td></tr></table>
<h3>Player</h3><p><strong>Legend Rank</strong>: #1/14&nbsp;</p><p><strong>Overall Ranking</strong>: #12</p>
<p><strong>Legend</strong>:<br>1 Sett, The Boss</p><p><strong>Champion</strong>:<br>1 Sett, Kingpin</p>
<p><strong>Main Deck:</strong><br>36 Doran&#x27;s Shield<br>2 Salvage</p><p><strong>Battlefields</strong>:<br>1 Navori</p>
<p><strong>Rune Pool</strong>:<br>12 Body Rune</p><p><strong>Sideboard</strong>:<br>3 Salvage<br>1 Unknown Card</p><p>&nbsp;</p>
<h3>Next player</h3><p>5 Salvage</p>`
const [deck, ...more] = parseTopDecks(html)
assert(more.length === 0, 'one deck')
same(deck, { legend: 'Sett, The Boss', rank: 12, champion: [[1, 'Sett, Kingpin']], main: [[36, "Doran's Shield"], [2, 'Salvage']], bf: [[1, 'Navori']], side: [[3, 'Salvage'], [1, 'Unknown Card']] }, 'sections read, nothing after the deck')
same(articleHead(html), { title: "Somewhere's Top Decks", date: '2026-12-17' }, 'title and day of an article')
same([articleHead('<p>x</p>'), parseTopDecks('<p>Sideboard: none today</p>')], [{ title: '', date: '' }, []], 'news without lists')
let unread = ''
try { parseTopDecks('<h4>Main Deck:</h4><ul><li>3 Salvage</li></ul>') } catch (e) { unread = e.message }
assert(unread, 'lists in a form nobody knows are an error, not "no lists"')

const card = (name, subtitle, types, extra = {}) => ({ id: name, name, subtitle, types, domains: [], might: null, ...extra })
const cards = [
  card('Sett', 'The Boss', ['Legend']), card('Sett', 'Kingpin', ['Unit'], { might: 5 }), card("Doran's Shield", null, ['Gear']),
  card('Salvage', null, ['Spell']), card('Navori', null, ['Battlefield']),
]
const other = { ...deck, rank: 3, side: [[2, 'Salvage']] }
const built = buildToplists([{ date: '2026-01-01', decks: [other] }, { date: '2026-05-01', decks: [deck, { ...deck, rank: 0, main: [...deck.main].reverse() }, { ...deck, side: [] }, { ...deck, legend: 'Nobody' }, { ...deck, main: [[5, 'Salvage']] }] }], cards)
assert(built.lists === 2, 'decks without sideboard, Legend or most of the Main Deck left out, a list printed twice counts once')
const sett = built.legends['Sett, The Boss']
same([sett.n, sett.from, sett.to, sett.rank], [2, '2026-01-01', '2026-05-01', 3], 'lists, dates and the best place')
same(sett.main['Salvage'], [2, 4], 'lists and copies')
same(sett.side, { Salvage: [2, 5] }, 'unknown names dropped')
const many = buildToplists([{ date: '2026-01-01', decks: [deck] }, { date: '2026-05-01', decks: Array.from({ length: LISTS_PER_LEGEND }, (_, i) => ({ ...deck, main: [[36 - i % 3, "Doran's Shield"], [2, 'Salvage']], side: [[1 + Math.floor(i / 3), 'Salvage']] })) }], cards)
assert(many.legends['Sett, The Boss'].n === LISTS_PER_LEGEND && many.legends['Sett, The Boss'].from === '2026-05-01', 'only the newest lists count')
const whole = buildToplists([{ date: '2026-01-01', decks: [{ ...deck, main: [[36, "Doran's Shield"], [3, 'Salvage'], [1, 'Sett, Kingpin']] }] }], cards)
same(whole.legends['Sett, The Boss']?.main['Sett, Kingpin'], [1, 1], 'a champion that already stands among the 40 cards is not added again')
const banned = [card('Baited Hook', null, ['Gear']), ...cards]
assert(playedBanned([deck, { ...deck, side: [[1, 'baited hook']] }], banned) && !playedBanned([deck], banned), 'one banned card tells that a tournament was before the ban')
const signed = buildToplists([{ date: '2026-01-01', decks: [{ ...deck, side: [[2, 'Showstopper']] }] }], [...cards, card('Showstopper', 'Sett', ['Spell'], { superTypes: ['Signature'] })])
same(signed.legends['Sett, The Boss'].side, { 'Showstopper, Sett': [1, 2] }, 'a Signature card is found by its printed name')

// What the opponent plays.
const cardOf = (n) => cards.find((c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name) === n)
const profile = opponentProfile(sett, cardOf, () => '')
same(profile, { gear: 36, spells: 2, trash: 0, small: 0, big: 1 }, 'average copies per Main Deck')
same(asOneList({ B: [1, 1], C: [4, 8], A: [4, 11] }, 4), [{ name: 'A', copies: 3, share: 1 }, { name: 'C', copies: 2, share: 1 }, { name: 'B', copies: 1, share: 0.25 }], 'several lists as one')
same(asOneList({ B: [1, 1], A: [4, 11] }, 4, 0.5).map((c) => c.name), ['A'], 'without what hardly any of them runs')
assert(trickKind('[Hidden] (Hide now.)\n[Action] (Play on your turn.)\nStun a unit.') === 'hidden', 'hidden beats action')
assert(trickKind('[Quick-Draw] (This has [Reaction].)\n[Equip] [1]') === 'reaction', 'quick-draw is a reaction')
assert(trickKind('Deal 3 to a unit.\nYour spells have [Reaction].') === null, 'a mention in prose is no trick')

// Advice, on the real cards' texts.
const real = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards
const none = { gear: 0, spells: 0, trash: 0, small: 0, big: 0 }
const all = { gear: 99, spells: 99, trash: 99, small: 99, big: 99 }
const errata = JSON.parse(readFileSync(new URL('../public/card-errata.json', import.meta.url), 'utf8'))
const ask = (name, p, domains = []) => {
  const c = real.find((x) => (x.subtitle ? `${x.name}, ${x.subtitle}` : x.name) === name)
  assert(c, `${name} is in the catalogue`)
  const a = adviceFor(c, errata.byName[name.toLowerCase()]?.newText || c.rulesText || '', domains, p)
  return a && `${a.verdict} ${a.target ?? a.domain}`
}
for (const [name, target] of [['Salvage', 'gear'], ['Disarming Rake', 'gear'], ['Thermo Beam', 'gear'], ['Turn to Dust', 'gear'], ['Not So Fast', 'spells'], ['Unyielding Spirit', 'spells'], ['Disposal Order', 'trash'], ['Gust', 'small']]) {
  assert(ask(name, all) === `good ${target}`, `${name} is good against ${target}: ${ask(name, all)}`)
  assert(ask(name, none) === `bad ${target}`, `${name} is dead without ${target}: ${ask(name, none)}`)
}
for (const name of ['Vengeance', 'Unchecked Power', 'Singularity', 'The Ruination']) assert(ask(name, all) === 'good big' && ask(name, none) === null, `${name}: hard removal is never called weak`)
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

// Suggestions: what the lists run and the deck lacks, and what it replaces.
const spell = (name, extra = {}) => card(name, null, ['Spell'], { domains: ['Fury'], set: 'OLD', superTypes: [], ...extra })
const pool = [
  card('Hero', 'Me', ['Legend'], { domains: ['Fury'], set: 'OLD' }),
  spell('Staple'), spell('Weak'), spell('Weaker'), spell('Fine'), spell('Fresh', { set: 'NEW' }), spell('Later', { set: 'LATE' }), spell('Tech'), spell('Rare Tech'),
  spell('Scrapheap'), spell('Blue', { domains: ['Mind'] }), spell('Foreign Sig', { superTypes: ['Signature'] }), spell('Own Sig', { superTypes: ['Signature'] }), spell('Dead'),
]
const inPool = (n) => pool.find((c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name) === n)
const world = { legends: {
  'Hero, Me': { n: 10, from: '2026-01-01', to: '2026-06-01', bf: {}, side: { Tech: [2, 4] }, main: { Staple: [9, 27], Fine: [8, 24], Weak: [1, 3], Scrapheap: [10, 30], Blue: [10, 30], 'Own Sig': [6, 6], Dead: [9, 27] } },
  'Other, Me': { n: 20, from: '2026-01-01', to: '2026-09-01', bf: {}, side: { 'Rare Tech': [2, 4], 'Foreign Sig': [20, 40], Tech: [9, 9] }, main: { Later: [1, 1] } },
} }
const known = knownCards(world, inPool)
same([known(inPool('Weak'), '2026-06-01'), known(inPool('Later'), '2026-06-01'), known(inPool('Later'), '2026-09-01'), known(inPool('Fresh'), '2026-09-01')], [true, false, true, false], 'a set counts once lists of that day could run it')
const lines = (...l) => l.map(([name, qty]) => ({ name, qty, card: inPool(name) }))
const answers = { Tech: 'good', 'Rare Tech': 'good', 'Foreign Sig': 'good', Dead: 'bad' }
const suggest = (extra) => suggestCards({
  legend: pool[0], main: lines(['Fine', 30], ['Weak', 2], ['Weaker', 1], ['Fresh', 6]), side: lines(['Staple', 1], ['Weak', 9]),
  file: world, cardOf: inPool, known, advise: (c) => (answers[c.name] ? { verdict: answers[c.name], target: 'gear', count: 9 } : null), ...extra,
}).map((s) => [s.to, s.qty, s.name, s.where, `${s.runs}/${s.of}`, s.instead.map((i) => `${i.qty} ${i.name}`).join('+')])
same(suggest(), [
  ['main', 2, 'Staple', 'main', '9/10', '1 Weaker+1 Weak'],
  ['main', 1, 'Own Sig', 'main', '6/10', '1 Weak'],
  ['side', 2, 'Tech', 'side', '2/10', '1 Staple+1 Weak'],
], 'the copy limit counts, weakest out first; no banned, off-domain, foreign Signature, dead or rare cards, newer cards stay in')
same(suggest({ side: [] }).at(-1), ['side', 2, 'Tech', 'side', '2/10', ''], 'free room replaces nothing')
same(suggest({ main: lines(['Fine', 33], ['Fresh', 6]), side: lines(['Tech', 2], ['Fresh', 8]) }), [], 'nothing weaker, nothing suggested')
same(suggest({ legend: { ...pool[0], subtitle: 'New' } }).map((s) => s.slice(0, 5)), [['side', 1, 'Tech', 'others', '11/30']], 'a Legend without lists gets answers from other sideboards')

// The baked file: names must be the catalogue's, or cards would show without art, and nothing in it may be from before the ban.
const file = JSON.parse(readFileSync(new URL('../public/toplists.json', import.meta.url), 'utf8'))
const byName = new Map(real.map((c) => [displayCardName(c), c]))
assert(file.since >= BANS.from && file.articles.every((a) => a.date >= file.since && a.title && a.url.startsWith('https://')), 'only articles since the ban')
for (const [legend, l] of Object.entries(file.legends)) {
  assert(byName.has(legend) && l.n > 0 && l.from <= l.to && l.from >= file.since, `${legend} is a Legend with lists since the ban`)
  for (const name of [...Object.keys(l.main), ...Object.keys(l.side), ...Object.keys(l.bf)]) {
    assert(byName.has(name), `${name} is in the catalogue`)
    assert(banStatus(byName.get(name)) !== 'banned', `${name} is banned`)
  }
}

console.log('check_sideboard: ok')
