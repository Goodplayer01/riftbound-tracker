import { readFileSync } from 'node:fs'
import { copiesOf, deckFrom, nameFinder, nearestCard, planDeck, readList, resolveToken } from '../src/cardList.ts'
import { displayCardName } from '../src/deckHelpers.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const cards = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url))).cards
const read = (text) => readList(text, cards)
/** "3x OGN-185/298 foil", with the name for a card nobody knows. */
const short = (text) => read(text).map((i) => `${i.qty}x ${i.card?.code ?? `? ${i.name}`}${i.foil ? ' foil' : ''}`).join(', ')
const is = (text, want) => assert(short(text) === want, `${JSON.stringify(text)} reads as ${short(text) || 'nothing'}, not ${want || 'nothing'}`)

// Every printed code and every name finds its own card, with the count in front or behind.
assert(cards.every((c) => resolveToken(c.code, cards) === c), `code of another card: ${cards.find((c) => resolveToken(c.code, cards) !== c)?.code}`)
for (const c of cards) {
  const [a, more] = read(`2 ${c.code}`)
  assert(a.card === c && a.qty === 2 && !more, `a line with ${c.code}`)
}
for (const name of new Set(cards.map(displayCardName))) for (const line of [`2 ${name}`, `${name} x2`]) {
  const [a, more] = read(line)
  assert(a.card && displayCardName(a.card) === name && a.qty === 2 && !more, `the line ${line}`)
}

const byName = nameFinder(cards)
assert(byName('Traveling Merchant').code === 'OGN-185/298' && byName('Traveling Merchant') === byName('traveling merchant') && byName('No such card') === undefined && byName('No such card') === undefined, 'names looked up again and again')

// The count, as people write it.
for (const line of ['3 Traveling Merchant', '3x Traveling Merchant', '3 x Traveling Merchant', '3× Traveling Merchant', '3xTraveling Merchant', 'x3 Traveling Merchant', '(3) Traveling Merchant', '[3] Traveling Merchant', '- 3 Traveling Merchant', '3\tTraveling Merchant', 'Traveling Merchant x3', 'Traveling Merchant 3', 'Traveling Merchant (3)', 'Traveling Merchant (x3)']) is(line, '3x OGN-185/298')
is('Traveling Merchant', '1x OGN-185/298')
is('0 Traveling Merchant\n0x OGN-056', '')

// Codes: with a blank, without zeros or the size of the set, several in a row, in the columns of a table.
for (const line of ['OGN-056/298', 'ogn 56', 'OGN56', 'OGN-56', 'OGN-056z']) is(line, '1x OGN-056/298')
for (const line of ['3 OGN-056', '3x OGN 056', 'OGN-056 x3', 'OGN-056;3', '3;OGN-056', 'OGN-056;Adaptatron;3', 'Adaptatron;OGN;056;3', '3 Adaptatron (OGN-056)', '3 OGN-056/298 Adaptatron']) is(line, '3x OGN-056/298')
is('OGN-011, OGN-012; OGN-013 OGN-014', '1x OGN-011/298, 1x OGN-012/298, 1x OGN-013/298, 1x OGN-014/298')
is('3x OGN-011 2x OGN-012', '3x OGN-011/298, 2x OGN-012/298')
is('OGN-011 x3 OGN-012 x2', '3x OGN-011/298, 2x OGN-012/298')
// A promo whose code looks like an alt art of the base set, a set that is not in the boxes, a signed print.
is('OGN-007B\nOGN-275A\nARC-002\nOGN-299★\nOGN-299', '1x OGN-007B, 1x OGN-275A, 1x ARC-002, 1x OGN-299*/298, 1x OGN-299/298')
is('OGN-998', '1x ? OGN-998')
// The lists for Tabletop Simulator: every copy on its own, with a number for the artwork behind it.
is('OGN-214-1 OGN-214-1 OGN-004-2', '1x OGN-214/298, 1x OGN-214/298, 1x OGN-004/298')

// Names: punctuation does not count, nor does what some sites put behind them.
for (const line of ["2 Kai'Sa, Survivor", '2 Kai’Sa Survivor', '2 kaisa survivor', "2 Kai'Sa - Survivor", "2 Kai'Sa: Survivor", "2 Kai'Sa (Survivor)", "2 Kai'Sa, Survivor [Origins]"]) is(line, '2x OGN-039/298')
is('2 Cleave *F*\n1 Cleave (Foil)\n1 OGN-004 foil\n1 Cleave', '2x OGN-004/298 foil, 1x OGN-004/298 foil, 1x OGN-004/298 foil, 1x OGN-004/298')
is('3 Traveling Merchant; 2 Cleave', '3x OGN-185/298, 2x OGN-004/298')
is('2 Jinx, Rebel\n1 Not A Card', `2x ${read('Jinx, Rebel')[0].card.code}, 1x ? Not A Card`)

// Headings, totals, comments and lines are no cards.
is('# Deakrix\n// note\n-----\n40\nTotal: 40\nMain Deck (39)\nMain Deck: 39\nMain Deck 39/39\nBattlefields (3):\nSideboard', '')
const [legend, champion, main] = read('Legend: Rengar, Pridestalker\nChampion:\n1 Rengar, Trophy Hunter\nMain Deck (39)\n3 Inferna')
assert(legend.section === 'legend' && champion.section === 'champion' && main.section === 'main', 'headings name the section')

// Where each card stands in the text: what a better name takes the place of.
const text = 'Legend:\r\n1 Foo\n  OGN-011 x3 OGN-998\n- 2 Cleave foil\nChampion:  1 Bar\n3 Baz ; 2 Cleave'
const places = read(text).map((i) => text.slice(i.from, i.to)).join('|')
assert(places === '1 Foo|OGN-011|OGN-998|2 Cleave foil|1 Bar|3 Baz|2 Cleave', `the places in the text: ${places}`)

// The copies of a card add up, foils on their own.
const sums = copiesOf(read('2 Cleave\n1 OGN-056\nOGN-004 foil\n1 Cleave\n1 Foo'))
assert(sums.map((s) => `${s.card.code} ${s.qty} ${s.foil}`).join() === 'OGN-004/298 3 1,OGN-056/298 1 0', 'copies per card')

// A deck without any heading: everything goes where its kind belongs, one copy of the Legend's Champion is the chosen one.
const deck = (text) => deckFrom(read(text)).map((c) => `${c.qty} ${c.id} ${c.section}`).join()
assert(deck("3 Inferna\n1 Rengar, Pridestalker\n3 Rengar, Trophy Hunter\n1 Emperor's Dais\n7 Fury Rune") === '3 unl-002-219 main,1 unl-183-219 legend,1 unl-120-219 champion,2 unl-120-219 main,1 sfd-207-221 battlefield,7 ogn-007-298 rune', `no headings: ${deck("3 Inferna\n1 Rengar, Pridestalker\n3 Rengar, Trophy Hunter\n1 Emperor's Dais\n7 Fury Rune")}`)
// With headings nobody is made the Champion, and a card that cannot stand under its heading goes to its own place.
assert(deck('Main Deck:\n1 Rengar, Pridestalker\n3 Rengar, Trophy Hunter\n7 Fury Rune') === '1 unl-183-219 legend,3 unl-120-219 main,7 ogn-007-298 rune', 'cards under the wrong heading')
assert(deck('Main:\n2 Inferna\nSideboard:\n1 Inferna\n1 Inferna') === '2 unl-002-219 main,2 unl-002-219 sideboard', 'sections stay apart')
// What a deck has no room for, and why: a token, another domain, a fourth copy, a second Battlefield of one name, a full section.
const byId = new Map(cards.map((c) => [c.id, c]))
const planned = planDeck(read("1 Rengar, Pridestalker\n4 Inferna\n2 Adaptatron\n2 Emperor's Dais\n14 Fury Rune\n1 Buff\n3 Traveling Merchant"), byId)
const refused = planned.out.map((c) => `${c.n} ${c.card.name} ${c.why}`).join()
assert(planned.cards.length === 4 && refused === "1 Buff token,1 Inferna copies,2 Adaptatron domain,1 Emperor's Dais copies,2 Fury Rune rune,3 Traveling Merchant domain", `what a deck refuses: ${refused}`)

// What was meant by a name nobody knows, and silence when it is not clear.
const near = (name) => { const c = nearestCard(cards, name); return c ? displayCardName(c) : '' }
for (const [name, want] of [['Travelling Merchant', 'Traveling Merchant'], ['Kadregin the Infernal', 'Kadregrin the Infernal'], ['Kaisa Survivr', "Kai'Sa, Survivor"], ['Rengar Trophy', 'Rengar, Trophy Hunter'], ['Pride stalker', 'Rengar, Pridestalker'], ['Mundo', 'Dr. Mundo, Expert'], ['Clevae', 'Cleave'], ['Foo Bar', ''], ['Rengar Aggro', ''], ['abc', '']]) assert(near(name) === want, `${name} is taken for ${near(name) || 'nothing'}`)

// Lists are read with every letter typed.
const long = cards.map((c, i) => `${(i % 3) + 1} ${i % 2 ? c.code : displayCardName(c)}`).join('\n')
const start = performance.now()
assert(read(long).length === cards.length, 'the whole catalogue as a list')
assert(performance.now() - start < 400, `reading ${cards.length} lines took ${Math.round(performance.now() - start)} ms`)

console.log('ok')
