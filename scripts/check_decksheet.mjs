import { readFileSync } from 'node:fs'
import pdf from '../electron/pdf.cjs'
import { banStatus } from '../src/banlist.ts'
import { t } from '../src/i18n.ts'
import { legendChooser, sheetHtml, sheetIssues, sheetLines, standardSets } from '../src/deckSheet.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)
const real = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards
/** Any name on today's ban list. */
const banned = real.find((c) => !c.subtitle && banStatus(c) === 'banned').name

// ---- a made-up catalogue ----
const cards = []
const card = (id, name, types, o = {}) => {
  cards.push({ id, name, types, code: `ONE-${id}/100`, cn: cards.length + 1, set: 'ONE', superTypes: [], domains: ['Fury'], rulesText: '', ...o })
  return id
}
card('legend', 'Mirko', ['Legend'], { subtitle: 'Iron Smith' })
card('sig', 'Hammer Time', ['Spell'], { subtitle: 'Mirko', superTypes: ['Signature'] })
card('sig2', 'Anvil', ['Gear'], { superTypes: ['Signature'] })
card('other-legend', 'Tilda', ['Legend'], { subtitle: 'Storm Caller' })
card('other-sig', 'Thunder', ['Spell'], { superTypes: ['Signature'] })
card('lost-sig', 'Nobody Knows', ['Spell'], { superTypes: ['Signature'], cn: 90 })
card('champ', 'Mirko', ['Unit'], { subtitle: 'Hot Headed', superTypes: ['Champion'] })
card('champ2', 'Mirko', ['Unit'], { subtitle: 'Cold Blooded', superTypes: ['Champion'] })
card('other-champ', 'Tilda', ['Unit'], { subtitle: 'Windy', superTypes: ['Champion'] })
card('wolf', 'Wolf', ['Unit'])
card('wolf-alt', 'Wolf', ['Unit'], { code: 'ONE-wolf*/100', altArt: true })
card('wolf-promo', 'Wolf', ['Unit'], { code: 'ONE-wolf-TOP8', set: 'PROMO' })
card('zebra', 'Zebra', ['Unit'])
card('ant', 'Ant', ['Unit'])
card('bolt', 'Bolt', ['Spell'])
card('bomb', 'Bomb', ['Gear'])
card('unique', 'Lone Star', ['Unit'], { rulesText: '[Unique] (Only one of these.)' })
card('banned', banned, ['Gear'])
card('puddle', 'Puddle', ['Battlefield', 'Token'])
card('three', 'Shape Shifter', ['Unit'], { rulesText: 'If this is in your deck, choose 3 different legends in addition to your starting legend.' })
card('new', 'From Tomorrow', ['Unit'], { set: 'NEW' })
card('old', 'From Yesterday', ['Unit'], { set: 'OLD' })
card('old-over', 'From Yesterday', ['Unit'], { code: 'ONE-120/100', overnumbered: true })
card('again', 'Seen Before', ['Unit'], { set: 'OLD' })
card('again-new', 'Seen Before', ['Unit'])
for (const d of ['Fury', 'Body']) for (const p of ['', '-alt']) card(`rune-${d}${p}`, `${d} Rune`, ['Rune'], { domains: [d], altArt: !!p })
for (const n of [1, 2, 3, 4]) card(`field${n}`, `Field ${n}`, ['Battlefield'])
for (const n of [1, 2, 3]) card(`l${n}`, `Legend ${n}`, ['Legend'], { subtitle: 'Extra' })
const byId = new Map(cards.map((c) => [c.id, c]))

const deck = (parts, name = 'Test Deck') => ({
  id: 'd', name, updatedAt: '',
  cards: Object.entries(parts).flatMap(([section, list]) => list.map((x) => { const [id, qty] = x.split('='); return { id, qty: Number(qty ?? 1), section } })),
})
const legal = {
  legend: ['legend'], champion: ['champ'], battlefield: ['field1', 'field2', 'field3'], rune: ['rune-Fury=7', 'rune-Body=5'],
  main: ['wolf=3', 'zebra=3', 'ant=3', 'bolt=3', 'bomb=3', 'champ=2', 'champ2=3', 'unique', 'sig=2', 'again=16'], sideboard: ['sig2'],
}
const rules = [
  { n: '601.3.c', t: 'The Standard consists of:' },
  { n: '601.3.c.1', t: 'The first one (ONE)' },
  { n: '601.3.c.2', t: 'The second one (Two)' },
  { n: '601.3.c.2.a', t: 'Out on a (day) in spring' },
  { n: '601.3.d', t: 'Not a set (OLD)' },
]
const info = { name: 'Mira Feld', riotId: 'Mira#EUW', event: 'Nexus Night', date: '2026-12-24' }

// ---- lines ----
const lines = (parts, section) => sheetLines(deck(parts), section, byId).map((l) => `${l.qty} ${l.name}`)
same(lines({ main: ['zebra', 'wolf-alt', 'wolf-promo', 'ant=3', 'wolf'] }, 'main'), ['3 Ant', '3 Wolf', '1 Zebra'], 'prints of one card are one line, sorted by name')
same(sheetLines(deck({ main: ['wolf-promo', 'wolf-alt', 'wolf'] }), 'main', byId)[0].card.id, 'wolf', 'the ordinary print gives the number')
same(sheetLines(deck({ main: ['wolf-promo', 'wolf-alt'] }), 'main', byId)[0].card.id, 'wolf-alt', 'the best print the deck has')
same(lines({ main: ['champ', 'champ2'] }, 'main'), ['1 Mirko, Cold Blooded', '1 Mirko, Hot Headed'], 'another subtitle is another card')
same(lines({ main: ['sig'] }, 'main'), ['1 Hammer Time'], 'a Signature card without the champion the data adds')
same(lines({ main: ['gone-1', 'gone-1=2', 'wolf=0', 'ant=-1'] }, 'main'), ['3 gone-1'], 'unknown cards stay, empty lines do not')
same(sheetLines({ id: 'd', name: '', updatedAt: '', cards: [{ id: 'wolf', qty: 2 }] }, 'main', byId)[0].qty, 2, 'a card without a section is in the Main Deck')

// ---- the page, read back ----
const plain = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)).replace(/\s+/g, ' ').trim()
/** Every heading with its number and its rows. */
const read = (html) => [...html.split('<main>')[1].matchAll(/<h([23])>(.*?)<b>(.*?)<\/b><\/h\1>(?:<ul>(.*?)<\/ul>)?/g)]
  .map(([, , title, n, list]) => [plain(title), n, (list ?? '').split('</li>').slice(0, -1).map(plain)])
const page = read(sheetHtml('en', deck({ ...legal, main: ['bomb=2', 'zebra', 'bolt=3', 'ant=2', 'wolf', 'wolf-alt', 'gone-1'], rune: ['rune-Fury=4', 'rune-Fury-alt=3', 'rune-Body=5'] }), byId, info))
same(page, [
  ['Main Deck incl. Chosen Champion', '12', []],
  ['Chosen Champion', '1', ['1 Mirko, Hot Headed ONE-champ']],
  ['Units', '5', ['2 Ant ONE-ant', '2 Wolf ONE-wolf', '1 Zebra ONE-zebra']],
  ['Spells', '3', ['3 Bolt ONE-bolt']],
  ['Gear', '2', ['2 Bomb ONE-bomb']],
  ['Other', '1', ['1 gone-1']],
  ['Legend', '1', ['1 Mirko, Iron Smith ONE-legend']],
  ['Battlefields', '3', ['1 Field 1 ONE-field1', '1 Field 2 ONE-field2', '1 Field 3 ONE-field3']],
  ['Rune Deck', '12', ['5 Body Rune ONE-rune', '7 Fury Rune ONE-rune']],
  ['Sideboard', '1', ['1 Anvil ONE-sig2']],
], 'sections, totals, types and prints')
same(read(sheetHtml('de', deck({}), byId, info)), [
  ['Main Deck inkl. Chosen Champion', '', []],
  ['Chosen Champion', '', ['']],
  ['Legend', '', ['']],
  ['Battlefields', '', ['', '', '']],
  ['Rune Deck', '', ['']],
  ['Sideboard', '', ['Kein Sideboard']],
], 'an empty deck leaves lines to fill in')
same(read(sheetHtml('en', deck({ sideboard: ['three'] }), byId, { ...info, legends: ['Legend 1, Extra', '', ''] })).find((p) => /Shape/.test(p[0])), ['Legends for Shape Shifter', '1', ['1 Legend 1, Extra', '', '']], 'the Legends chosen while building are on the list')
assert(!/Legend 1/.test(sheetHtml('en', deck(legal), byId, { ...info, legends: ['Legend 1, Extra'] })), 'but only when a card asks for them')

// ---- the head ----
const head = (lang, i) => plain(sheetHtml(lang, deck(legal), byId, i).split('<dl>')[1].split('</dl>')[0])
same(head('de', info), 'Name Mira Feld Riot-ID Mira#EUW Datum 24. Dezember 2026 Event Nexus Night Deck Test Deck', 'fields')
same(head('en', info).match(/Date (.*) Event/)[1], '24 December 2026', 'English date')
for (const date of ['', 'soon', '2026-13-40']) same(head('en', { ...info, date }), 'Name Mira Feld Riot ID Mira#EUW Date Event Nexus Night Deck Test Deck', `no date for "${date}"`)

// ---- always one A4 page: the fixed heights add up, whatever the deck holds ----
function measure(html) {
  const css = html.split('<style>')[1].split('</style>')[0]
  const h = (sel) => Number(css.split(`\n${sel} {`)[1].split('}')[0].match(/(?:^|[ ;])height: ([\d.]+)mm/)[1])
  const [, top, bottom] = css.match(/padding: ([\d.]+)mm [\d.]+mm ([\d.]+)mm/).map(Number)
  const [gap] = css.split('\nmain > div {')[1].match(/(?<=gap: )[\d.]+/).map(Number)
  const row = Number(css.match(/--row: ([\d.]+)mm/)[1])
  const count = (s, x) => s.split(x).length - 1
  const columns = html.split('<main>')[1].split('</main>')[0].split('\n</div>\n<div>\n')
    .map((c) => count(c, '<h2>') * h('h2') + count(c.split('<section class="judges">')[0], '<h3>') * h('h3') + count(c, '<li>') * row + (count(c, '<section') - 1) * gap + count(c, 'class="judges"') * h('.judges'))
  return { row, columns, main: h('main'), header: h('header'), inHeader: h('h1') + 2 * h('dl div'), page: top + h('header') + h('main') + h('footer') + bottom, body: h('body') }
}
const many = (section, n, name) => Array.from({ length: n }, (_, i) => card(`${section}${i}`, `${name} ${i}`, [['Unit', 'Spell', 'Gear'][i % 3]]))
const long = 'Prophet of the Very Great and Never Ending Kraken Number'
const full = { ...legal, main: [...many('m', 38, long), 'gone-1'], sideboard: [...many('s', 9, long), 'three'] }
for (const c of cards) byId.set(c.id, c)
const broken = { ...full, rune: Array.from({ length: 12 }, (_, i) => `gone-rune-${i}`), battlefield: ['field1', 'field2', 'field3', 'field4'] }
for (const [name, d, smallest] of [['a full deck', full, 4.6], ['a broken deck', broken, 4.5], ['a usual deck', legal, 7], ['an empty deck', {}, 7]]) {
  for (const lang of ['de', 'en']) {
    const m = measure(sheetHtml(lang, deck(d), byId, info))
    assert(m.columns.length === 2 && m.columns.every((c) => c <= m.main + 0.05), `${name}: the columns fit: ${m.columns}`)
    assert(m.inHeader <= m.header && m.page <= m.body && m.body < 296.9, `${name}: the page fits on A4`)
    assert(m.row >= smallest && m.row <= 7, `${name}: rows of ${m.row} mm`)
  }
}
const fullPage = read(sheetHtml('en', deck(full), byId, info))
same(fullPage.slice(1, 6).map((p) => p[2].length), [1, 13, 13, 12, 1], 'every Main Deck card has its line')
same([fullPage[0][1], fullPage.at(-1)[1], fullPage.at(-1)[2].length], ['40', '10', 10], '40 and 10 cards')
assert(/font-size: 0\.6\d*em">Prophet of the Very Great/.test(sheetHtml('en', deck(full), byId, info)), 'a very long name gets smaller letters')

// ---- typed text stays text, and electron/pdf.cjs takes every page the app builds ----
const nasty = `</dd></title></style><script>alert(1)</script><img src=x onerror="a('b')">&lt;&amp; $& \u202e`
const typed = sheetHtml('en', { ...deck({}, nasty), cards: [{ id: nasty, qty: 1, section: 'main' }] }, byId, { name: nasty, riotId: nasty, event: nasty, date: nasty })
same((typed.match(/<(script|img|\/title|\/style)/g) ?? []).join(), '</title,</style', 'nothing typed becomes a tag')
assert(!/&(?!#\d+;)/.test(typed), 'and nothing typed becomes a character of its own')
same(plain(typed).split(nasty).length - 1, 6, 'all of it is there to read: title, four fields, one card')
for (const lang of ['de', 'en']) for (const d of [legal, full, broken, {}]) assert(pdf.cleanRequest({ html: sheetHtml(lang, deck(d), byId, info), name: 'x' }), 'a sheet passes')
assert(pdf.cleanRequest({ html: typed, name: 'x' }), 'a sheet with nasty text passes too')
const good = sheetHtml('en', deck(legal), byId, info)
assert(!/https?:|url\(|@import|<script|<link|<img|src=/i.test(good), 'nothing from outside, no scripts')
assert(good.split('<title>')[0].includes(`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">`), 'with its Content Security Policy')

// ---- requests that are not a sheet ----
for (const req of [
  undefined, null, 'x', {}, [], { html: good }, { name: 'x' }, { html: [good], name: 'x' }, { html: good, name: 1 }, { html: '', name: 'x' }, { html: good + ' '.repeat(200_000), name: 'x' },
  { html: ' ' + good, name: 'x' }, { html: good.replace(/<meta http-equiv.*>\n/, ''), name: 'x' }, { html: good.replace(`'none'`, '*'), name: 'x' }, { html: good.replace('lang="en"', 'lang="en" onload="x"'), name: 'x' },
  ...['<script>x</script>', '<SCRIPT src=x>', '<img src="file:///C:/x">', '<iframe src="x"></iframe>', '<link rel="preconnect" href="//x">', '<meta http-equiv="refresh" content="0;url=ms-x:">', '<a href="x">y</a>',
    '<form action="x">', '<object data="x">', '<svg onload="x">', '<base href="//x">', '<b/onclick=x>', '<!-- x -->', '<', '<bad>', '<h4>'].map((x) => ({ html: good.replace('<main>', x + '<main>'), name: 'x' })),
]) assert(pdf.cleanRequest(req) === null, `refused: ${JSON.stringify(req)?.slice(-80)}`)

// ---- file names ----
const file = (name) => pdf.cleanRequest({ html: good, name }).name
same(file('Deckliste Rengar Aggro 2026-12-24'), 'Deckliste Rengar Aggro 2026-12-24', 'an ordinary name')
same(file('..\\..\\Start: "a/b" <c>|?*'), 'Start a b c', 'no path and no reserved characters')
same(file('Deck\u202efdp.exe\u0000\n\u200b x'), 'Deck fdp.exe x', 'no invisible ones')
same(file('a. . .'), 'a', 'no dots at the end')
same(['', '...', 'CON', 'nul.txt', 'Com1', 'lpt9.a.b', 'console'].map(file), ['Deck', 'Deck', 'Deck CON', 'Deck nul.txt', 'Deck Com1', 'Deck lpt9.a.b', 'console'], 'never empty, never a device')
same([...file('😀'.repeat(300))].length, 100, 'long names are cut between characters')
assert(!/[\ud800-\udfff](?![\udc00-\udfff])(?<![\ud800-\udbff].)/.test(file('😀'.repeat(300))), 'and never inside one')

// ---- the current Standard ----
same([...standardSets(rules)], ['ONE', 'TWO'], 'set codes from rule 601.3.c')
same([...standardSets([...rules, { n: '601.3.c.3', t: 'A new one without a code' }])], [], 'no guess when a set has no code')
same([...standardSets([])], [], 'no rules, no sets')

// ---- what a deck check would find ----
const found = (parts, legends = [], r = rules) => sheetIssues(deck(parts), byId, legends, r).map((i) => {
  for (const lang of ['de', 'en']) assert(t(lang, i.key, i.vars) !== i.key && !/[{}]/.test(t(lang, i.key, i.vars)), `text of ${i.key} in ${lang}`)
  return [i.key.replace('sheet.w.', ''), ...Object.values(i.vars ?? {})].join(' ')
})
same(found(legal), [], 'a legal deck')
same(found({ ...legal, sideboard: [] }), [], 'the sideboard may be empty')
same(found({}), ['legend', 'champion', 'main 0', 'battlefield 0', 'rune 0'], 'an empty deck')
same(found({ ...legal, champion: [], main: [...legal.main, 'zebra'] }), ['champion'], 'the Chosen Champion is one of the 40')
same(found({ ...legal, main: legal.main.slice(1), battlefield: ['field1'], rune: ['rune-Fury=11'] }), ['main 37', 'battlefield 1', 'rune 11'], 'an incomplete deck')
same(found({ ...legal, champion: ['other-champ'] }), ['match Tilda, Windy Mirko, Iron Smith'], 'the Chosen Champion of another Legend')
same(found({ ...legal, main: [...legal.main.slice(1), 'banned=3'], sideboard: ['banned'] }), [`banned ${banned}`], 'a banned card, named once')
same(found({ ...legal, battlefield: ['field1', 'field2', 'puddle'] }), ['token Puddle'], 'a token Battlefield')
same(found({ ...legal, main: [...legal.main.slice(1), 'new=2', 'old-over'] }), ['sets From Tomorrow; From Yesterday'], 'cards of no legal set, a reprint beyond the numbering does not count')
same(found({ ...legal, main: [...legal.main.slice(1), 'new=2', 'old-over'] }, [], []), [], 'no word on sets without the rules')
same(found({ ...legal, sideboard: ['unique'] }), ['unique Lone Star'], 'Unique counts over Main Deck and sideboard')
same(found({ ...legal, sideboard: ['sig2=2'] }), ['signature 4'], 'more than 3 Signature cards')
same(found({ ...legal, sideboard: ['other-sig'] }), ['foreign Thunder'], "another champion's Signature card")
same(found({ ...legal, sideboard: ['lost-sig'] }), [], 'no guess when the Legend before it is missing')
same(found({ ...legal, sideboard: ['three'] }), ['legends Shape Shifter'], 'three more Legends are missing')
same(found({ ...legal, sideboard: ['three'] }, ['Legend 1, Extra', 'Legend 2, Extra', 'Legend 2, Extra']), ['legends Shape Shifter'], 'they must be different')
same(found({ ...legal, sideboard: ['three'] }, ['Legend 1, Extra', 'Legend 2, Extra', 'Mirko, Iron Smith']), ['legends Shape Shifter'], 'and not the own one')
same(found({ ...legal, sideboard: ['three'] }, ['Legend 1, Extra', 'Legend 2, Extra', 'Legend 3, Extra']), [], 'then the list is complete')
same(found(legal, ['Nobody, Nowhere']), [], 'chosen Legends do not matter without that card')
same(found({ ...legal, main: [...legal.main.slice(1), 'gone-1=3'] }), ['unknown gone-1'], 'cards the catalogue does not know')

// ---- the real cards: what the rules above read from them is still there ----
const realById = new Map(real.map((c) => [c.id, c]))
same([...new Set(real.filter((c) => legendChooser({ cards: [{ id: c.id, qty: 1 }] }, realById)).map((c) => c.name))], ['Neeko'], 'the sheet handles one card that asks for more Legends')
const legends = real.filter((c) => c.types.includes('Legend') && c.set.length === 3)
let told = 0
for (const c of real.filter((x) => x.superTypes?.includes('Signature') && x.set.length === 3)) {
  // Who the data says it belongs to, where it does: a tag, or the champion behind the name.
  const owner = legends.find((l) => c.tags?.includes(l.name) || (c.subtitle && l.name.endsWith(c.subtitle)))
  if (!owner) continue
  const foreign = (legend) => sheetIssues({ cards: [{ id: legend.id, qty: 1, section: 'legend' }, { id: c.id, qty: 1, section: 'main' }] }, realById, [], []).some((i) => i.key === 'sheet.w.foreign')
  assert(!foreign(owner), `${c.name} belongs to ${owner.name}`)
  // A set that is still being revealed may lack the Legend, then there is no warning.
  if (foreign(legends.find((l) => l.name !== owner.name))) told++
}
assert(told >= 20, `Signature cards told apart: ${told}`)

console.log('check_decksheet ok')
