// The filters over a list of cards, and the keywords a card has itself.
import { readFileSync } from 'node:fs'
import { NO_FILTER, passesFilter, RARITIES } from '../src/cardFilter.ts'
import { KEYWORD_IDS, ownKeywords } from '../src/keywords.ts'

function assert(ok, msg) {
  if (!ok) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}, not ${JSON.stringify(b)}`)

// Keywords stand at the start of a line, several of them one after the other. In the middle it only talks about them.
same(ownKeywords('[Assault 2], [Shield 2] (+2 [S] while I am an attacker or defender.)'), ['assault', 'shield'], 'two in one line')
same(ownKeywords('When you play me, draw 1.\n[Deathknell] Give a unit [Assault 3].'), ['deathknell'], 'the second line')
same(ownKeywords('Give a unit [Ganking] this turn.'), [], 'only talked about')
same(ownKeywords('[Equip] [Fury] ([Fury]: Attach this to a unit you control.)'), ['equip'], 'a rune is no keyword')
same(ownKeywords('Hidden (Hide now for [A] to react with later for [0].)'), ['hidden'], 'without brackets')
same(ownKeywords('Hidden cards here cost [1] less.'), [], 'a sentence that starts with such a word')
same(ownKeywords('[Quick-Draw] [Show Off]\n[Hunt X]'), ['quickDraw', 'showOff', 'hunt'], 'two words, a hyphen, an X')
same(ownKeywords(''), [], 'no text')

const card = (more) => ({ id: 'x', code: 'OGN-001', name: 'Card', set: 'OGN', cn: 1, types: ['Unit'], domains: ['Fury'], energy: 3, rarity: 'Common', ...more })
const pass = (c, f, keywords) => passesFilter(c, { ...NO_FILTER, ...f }, keywords)
assert(pass(card(), {}), 'nothing picked')
assert(pass(card(), { rarities: ['Rare', 'Common'] }) && !pass(card(), { rarities: ['Rare'] }), 'one of the rarities')
assert(pass(card({ signed: true }), { rarities: ['Signed'] }) && pass(card({ overnumbered: true }), { rarities: ['Overnumbered'] }), 'special prints')
assert(pass(card({ set: 'OGN-NN' }), { rarities: ['Promo'] }) && pass(card({ tags: ['promo'] }), { rarities: ['Promo'] }), 'promos')
assert(pass(card({ energy: 9 }), { costs: [7] }) && !pass(card({ energy: 9 }), { costs: [6] }), '7 and more')
assert(!pass(card({ energy: null }), { costs: [0] }), 'a card without a cost is not free')
assert(pass(card(), { keywords: ['hidden', 'tank'] }, ['tank', 'hidden']) && !pass(card(), { keywords: ['hidden', 'tank'] }, ['tank']), 'every keyword')
assert(!pass(card(), { domains: ['Calm'] }) && pass(card({ domains: ['Calm', 'Mind'] }), { domains: ['Calm'] }), 'one of the domains')

// Every entry of the two menus finds cards.
const { cards } = JSON.parse(readFileSync('public/cards.json', 'utf8'))
for (const r of RARITIES) assert(cards.some(r.has), `no card for ${r.id}`)
const found = new Map()
for (const c of cards) for (const k of ownKeywords(c.rulesText ?? '')) found.set(k, (found.get(k) ?? 0) + 1)
same(KEYWORD_IDS.filter((k) => !found.has(k)), [], 'keywords no card has')
console.log(`card filters ok: ${[...found].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', ')}`)
