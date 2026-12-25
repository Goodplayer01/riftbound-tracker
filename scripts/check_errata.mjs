import { readFileSync } from 'node:fs'
import { appSymbols, errataCard, parseErrata } from './bake_errata.mjs'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

// Heading levels differ between articles; section headings must not end up in a card's text.
const html =
  '<h1>Spiritforged Cards</h1><h2>Guards!</h2><p><strong>[NEW TEXT]&nbsp;</strong></p><p>New &#x27;one&#x27;</p>' +
  '<p>Line <em>two</em></p><p>▲</p><p><strong>[OLD TEXT]</strong></p><p>Old</p>' +
  '<h1>Vendetta Cards</h1><h2>Rek’Sai, Swarm Queen</h2><h5>[NEW TEXT]</h5><p>B new</p><h4>▲</h4><h5>[OLD TEXT]</h5><p>B old</p>'
const out = parseErrata(html)
assert(Object.keys(out).join('|') === "Guards!|Rek'Sai, Swarm Queen", 'card names, apostrophe normalised')
assert(out['Guards!'].newText === "New 'one'\nLine two", 'new text lines, inline tags stripped')
assert(out['Guards!'].oldText === 'Old', 'old text stops at the next section')
assert(out["Rek'Sai, Swarm Queen"].oldText === 'B old', 'h5/h4 markers')
// Radiance article: the arrow and the marker share a block, lines are split by <br>.
const oneBlock = parseErrata('<h2>Elnuk Herd</h2><p><strong>[NEW TEXT]</strong></p><p>New a<br/>[Empowered][&gt;] New b</p><p>▲<br>[OLD TEXT]</p><p>Old</p>')
assert(oneBlock['Elnuk Herd'].newText === 'New a\n[Empowered][>] New b' && oneBlock['Elnuk Herd'].oldText === 'Old', 'arrow and marker in one block')

// Riot's shorthand: [C] is the card's own domain, not the app's Chaos rune.
assert(appSymbols('[2][C], [E]: +1 [M]', ['Fury']) === '[2][Fury], [T]: +1 [S]', 'own domain, exhaust, Might')
assert(appSymbols('[C]', ['Chaos']) === '[C]' && appSymbols('[C]', ['Body', 'Order']) === '[A]' && appSymbols('[C]', []) === '[A]', 'Chaos, two domains, none')

// Every baked errata belongs to a catalog card (lookup is by lower case "name" or "name, subtitle").
const { byName } = JSON.parse(readFileSync(new URL('../public/card-errata.json', import.meta.url), 'utf8'))
const { cards } = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8'))
const names = new Set(cards.flatMap((c) => [c.name, `${c.name}, ${c.subtitle}`].map((n) => n.toLowerCase())))
const orphans = Object.keys(byName).filter((n) => !names.has(n))
assert(!orphans.length, `errata without a card: ${orphans.join(', ')}`)
const raw = Object.entries(byName).filter(([, e]) => /\[[ME]\]|&[a-z]+;|▲/.test(e.newText + e.oldText)).map(([n]) => n)
assert(!raw.length, `Riot's shorthand left in: ${raw.join(', ')}`)

// Legends stand in the articles with their title alone, spells by their name.
assert(errataCard('Dark Child, Starter', cards).key === 'annie, dark child' && errataCard('Unforgiven', cards).key === 'yasuo, unforgiven', 'Legend by title')
assert(errataCard('Astral Heron', cards).key === 'astral heron' && errataCard('No Such Card', cards) === null, 'plain name, unknown name')

console.log('check_errata ok')
