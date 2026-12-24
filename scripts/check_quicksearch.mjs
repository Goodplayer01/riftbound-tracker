// Quick search (src/quickSearch.ts) on the real cards and rules, with made-up decks, sets, actions and answers.
import { readFileSync } from 'node:fs'
import { cardKey, displayCardName } from '../src/deckHelpers.ts'
import { ruleWithParts, spotIndex, spotSearch } from '../src/quickSearch.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const json = (file) => JSON.parse(readFileSync(new URL(`../public/${file}`, import.meta.url), 'utf8'))
const { cards } = json('cards.json')
const rules = json('rules.json')

const legendOf = (d) => cards.find((c) => c.id === d.cards[0]?.id)
const deck = (id, name, champion) => {
  const legend = cards.find((c) => c.types.includes('Legend') && c.name === champion)
  return { id, name, updatedAt: '', cards: legend ? [{ id: legend.id, qty: 1, section: 'legend' }] : [] }
}
const decks = [deck('d1', 'Vex Control', 'Vex'), deck('d2', 'Rengar-Aggro', 'Rengar'), deck('d3', '???', '')]
const sets = [['OGN', 'Origins'], ['VEN', 'Vendetta'], ['VEN-NN', 'Vendetta | Nexus Night']].map(([id, name]) => ({ id, name, owned: 1, total: 2, pct: 50 }))
const actions = [
  ['catalog', 'Katalog', 'Catalogue karten cards'],
  ['stores', 'Events & Termine', 'Events & Dates läden stores'],
  ['trade', 'Trade-Rechner', 'tausch'],
  ['new', 'Neues Deck', 'new create'],
].map(([id, label, words]) => ({ id, label, words, icon: 'plus', run() {} }))
const rulings = {
  at: 0,
  sources: [{ path: '/a/', title: 'Made-up FAQ', at: '2026-01-01', mod: '' }],
  items: [
    { id: 'q1', src: 0, q: 'What happens to a sleepy wombat?', a: ['It waits.'], rules: [] },
    { id: 'q2', src: 0, topic: 'Wombats', q: 'Who goes first?', a: ['The one with the Nap-Time token.'], rules: [] },
  ],
}
const source = { cards, owned: () => false, decks, legendOf, sets, actions, rules, rulings }
const index = spotIndex(source)

const search = (q, recent = [], i = index) => spotSearch(i, q, recent)
const hits = (q, i) => search(q, [], i).flatMap((g) => g.hits)
const top = (q, i) => {
  const [first] = search(q, [], i)
  assert(first?.id === 'top' && first.hits.length === 1, `"${q}" has one top hit`)
  return first.hits[0]
}
const topKey = (q, key) => assert(top(q).key === key, `"${q}" leads to ${key}, not ${top(q).key}`)

// Every card comes first under its full name, and every print under its code.
for (const c of new Map(cards.map((x) => [cardKey(x), x])).values()) {
  const h = top(displayCardName(c))
  assert(h.kind === 'card' && displayCardName(h.card) === displayCardName(c), `full name: ${displayCardName(c)} → ${h.key}`)
}
for (const c of cards.filter((x) => /^\w{3}-[A-Z]*\d/.test(x.code))) assert(top(c.code).card?.code === c.code, `code: ${c.code} → ${top(c.code).key}`)

// Names the way people type them.
for (const [q, name] of [
  ["kha'zix", "Kha'Zix"], ['khazix', "Kha'Zix"], ['kha’zix', "Kha'Zix"], ['KAI SA', "Kai'Sa"], ['leesin', 'Lee Sin'], ['lee sin', 'Lee Sin'],
  ['bf sword', 'B.F. Sword'], ['foxfire', 'Fox-Fire'], ['fox fire', 'Fox-Fire'], ['blazing sc', 'Blazing Scorcher'], ['  vex  ', 'Vex'],
]) assert(top(q).card?.name === name, `"${q}" finds ${name}, not ${top(q).key}`)

// A champion alone is the Legend, but an owned card of that name goes first. Prints share a line, the ordinary one speaks.
assert(top('vex').card.types.includes('Legend'), 'vex: the Legend')
const vexUnit = cards.find((c) => c.name === 'Vex' && c.types.includes('Unit'))
assert(cardKey(top('vex', spotIndex({ ...source, owned: (c) => c.id === vexUnit.id })).card) === cardKey(vexUnit), 'vex: the owned one')
const vexLegend = hits('vex legend').filter((h) => h.kind === 'card')
assert(vexLegend.length === 1 && vexLegend[0].card.types.includes('Legend') && vexLegend[0].prints.length > 1, 'vex legend: one line for its prints')
const special = (c) => c.signed || c.altArt || c.overnumbered
for (const h of hits('ahri').filter((x) => x.kind === 'card')) {
  assert(h.prints[0] === h.card && (!special(h.card) || h.prints.every(special)), `ahri: ${h.card.code} is an ordinary print`)
}

// A name that starts with what was typed before one with it further in.
const orders = ['void', 'time', 'power', 'fury', 'rune', 'storm'].map((q) =>
  hits(q).filter((h) => h.kind === 'card').map((h) => (displayCardName(h.card).toLowerCase().startsWith(q) ? 'S' : '-')).join(''))
assert(orders.every((x) => /^S*-*$/.test(x)) && orders.some((x) => /S-/.test(x)), `name starts first: ${orders}`)

// A variant or a set in the query tells the prints apart.
for (const [q, is] of [['ahri signed', (c) => c.signed], ['teemo alt art', (c) => c.altArt], ['sett overnumbered', (c) => c.overnumbered], ['ahri spiritforged', (c) => c.setName.startsWith('Spiritforged')]]) {
  const found = hits(q).filter((h) => h.kind === 'card')
  assert(found.length && found.every((h) => is(h.card) && h.prints.length === 1), `"${q}" only shows such prints, a line each`)
}
assert(hits('fury rune nexus night').filter((h) => h.kind === 'card').length > 1, 'a line for every such print')

// Codes, typed loosely and half.
const first = cards.find((c) => /^OGN-001\//.test(c.code))
for (const q of ['ogn-001', 'OGN-001/298', 'ogn 1', 'ogn1', 'ogn-1', 'ogn001']) topKey(q, `card ${first.id}`)
assert(top('ogn-29').card.code.startsWith('OGN-029') && hits('ogn-29').some((h) => h.card.code.startsWith('OGN-290')), 'ogn-29: 029, then 290 and up')
assert(hits('ogn-0').every((h) => h.kind === 'card' && h.card.code.startsWith('OGN-0')), 'half a code only finds prints')
const star = cards.find((c) => c.signed && /\*/.test(c.code))
topKey(star.code.split('/')[0].replace('*', '★'), `card ${star.id}`)

// Rules by number. The numbers are taken from the file, because Riot renumbers them.
const [core] = rules.docs
const heading = core.rules.find((r) => r.h && /^[1-9]\d\d$/.test(r.n))
const part = core.rules.find((r) => !r.h && r.n.includes('.'))
for (const q of [heading.n, `regel ${heading.n}`, `rule ${heading.n}`, ` ${heading.n}. `]) topKey(q, `rule ${core.id} ${heading.n}`)
topKey(part.n, `rule ${core.id} ${part.n}`)
for (const h of hits('ogn')) assert(h.kind !== 'rule' || /\bogn/i.test(h.rule.t), `ogn: not inside a word (${h.rule?.n})`)

// Rules by what they are called: the closest heading, or the words before the colon.
const naps = { id: 'core', title: 'Made-up Rules', lastUpdated: '', url: '', rules: [
  { n: '100', t: 'Wombats and Naps', h: true }, { n: '100.1', t: 'A wombat naps [M] times.' },
  { n: '101', t: 'Swift Nap [Warning]: A wombat naps too fast.' }, { n: '101.1', t: 'It wakes up.' }, { n: '101.1.a', t: 'Slowly.' },
  { n: '102', t: 'Naps', h: true }, { n: '102.1', t: 'Burrow: The place for a Quick-Nap.' },
] }
const small = spotIndex({ ...source, cards: [], rulings: null, rules: { docs: [naps] } })
for (const [q, n] of [['naps', '102'], ['nap', '102'], ['wombat', '100'], ['swift nap', '101'], ['swift', '101'], ['burrow', '102.1'], ['quick nap', '102.1'], ['quicknap', '102.1'], ['101.1.', '101.1']]) {
  assert(top(q, small).rule?.n === n, `"${q}" finds rule ${n}, not ${top(q, small).key}`)
}

// The preview: a heading with everything up to the next one, any other rule with its sub-rules.
for (const [n, head, parts] of [['100', '100', '100.1 101 101.1 101.1.a'], ['101', '100', '101 101.1 101.1.a'], ['101.1', '100', '101.1 101.1.a'], ['102', '102', '102.1'], ['102.1', '102', '102.1']]) {
  const got = ruleWithParts(naps, naps.rules.find((r) => r.n === n))
  assert(got.head.n === head && got.parts.map((r) => r.n).join(' ') === parts, `preview of ${n}: ${got.parts.map((r) => r.n)}`)
}

// Decks, sets, actions and answers.
topKey('vex control', 'deck d1')
topKey('control', 'deck d1')
topKey('aggro', 'deck d2')
assert(hits('vex').some((h) => h.key === 'deck d1'), 'a deck under its Legend')
topKey('vendetta', 'set VEN')
topKey('ven', 'set VEN')
topKey('ven-nn', 'set VEN-NN')
topKey('catalogue', 'action catalog')
topKey('karte', 'action catalog')
topKey('rechner', 'action trade')
topKey('läden', 'action stores')
topKey('laden', 'action stores')
topKey('neues deck', 'action new')
topKey('new deck', 'action new')
topKey('sleepy wombat', 'faq q1')
topKey('nap time', 'faq q2')
assert(hits('wombat').map((h) => h.key).join() === 'faq q1,faq q2', 'the question before the topic')

// Nothing typed, or nothing that counts: what was opened last (what is gone drops out), then every tab and action once.
for (const q of ['', '   ', '(', '*', '.']) {
  assert(search(q).map((g) => g.id).join() === 'action' && hits(q).length === actions.length, `"${q}": tabs and actions`)
  const [recent, rest] = search(q, [`rule ${core.id} ${heading.n}`, 'deck gone', 'action trade', `card ${star.id}`])
  assert(recent.id === 'recent' && recent.hits.map((h) => h.key).join() === [`rule ${core.id} ${heading.n}`, 'action trade', `card ${star.id}`].join(), 'last opened first')
  assert(rest.hits.length === actions.length - 1 && rest.hits.every((h) => h.key !== 'action trade'), 'no action twice')
}
assert(search('xyzzyqq').length === 0 && search('vex xyzzyqq').length === 0, 'nonsense finds nothing')
const bare = spotIndex({ ...source, cards: [], decks: [], sets: [], rules: null, rulings: null })
assert(search('vex', [], bare).length === 0 && search('', [], bare).length === 1, 'without any data')

// Whatever is typed: the groups keep their order and size, nothing shows twice, nothing breaks, and it stays fast.
const ORDER = ['top', 'card', 'deck', 'set', 'action', 'rule', 'faq']
const times = []
for (const q of [
  ...'abcdefghijklmnopqrstuvwxyz0123456789', 'the', 'unit', 'when a player', 'vex', 'control', 'deck', 'nexus night', 'signed', 'ogn', '1', '1.1', '80',
  '.*', '[a-z]+', '\\', '$&', '\\d{3}', ')(', '%', '"vex"', '<b>', '♥ vex', 'ß', 'İ', 'ogn-', '-1', '/', 'a'.repeat(5000), 'a b '.repeat(500),
]) {
  const t = performance.now()
  const groups = search(q)
  times.push(performance.now() - t)
  if (!groups.length || groups[0].id !== 'top') continue
  const at = groups.map((g) => ORDER.indexOf(g.id))
  assert(at.every((x, i) => x >= 0 && (!i || x > at[i - 1])), `"${q.slice(0, 20)}": group order ${groups.map((g) => g.id)}`)
  assert(groups.every((g) => g.hits.length > 0 && g.hits.length <= 6), `"${q.slice(0, 20)}": a few of each`)
  const keys = groups.flatMap((g) => g.hits.map((h) => h.key))
  assert(new Set(keys).size === keys.length, `"${q.slice(0, 20)}": nothing twice`)
}
const median = times.sort((a, b) => a - b)[times.length >> 1]
assert(median < 15, `a query takes ${median.toFixed(1)} ms`)

console.log('check_quicksearch ok')
