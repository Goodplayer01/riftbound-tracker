// Checks for src/eventSheet.ts: the shared player list as text, its Legends and the size of the picture.
// Everybody in here is made up.
import { isDeepStrictEqual } from 'node:util'
import { SHARE_MAX_PIXELS, shareScale } from '../src/deckScreenshot.ts'
import { sheetLayout, sheetLegends, sheetText } from '../src/eventSheet.ts'

const eq = (a, b, what) => { if (!isDeepStrictEqual(a, b)) throw new Error(`${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`) }
const ok = (x, what) => { if (!x) throw new Error(what) }

const row = (name, more = {}) => ({ name, tag: 'EUW', record: '', rate: '', rating: 'few', waiting: false, me: false, ...more })
const nasus = { legend: { name: 'Nasus', image: null }, day: '19.12.' }
const rows = [
  row('Mina', { record: '21–17–2', rate: '55 %', rating: 'ok', ...nasus }),
  row('Bob', { record: '3–1', rate: '75 %', legend: { name: 'Fiora', image: null }, day: '01.12.' }),
  row('=1+1', { tag: null, waiting: true }),
  row('Tab\tund\nZeile', nasus),
]
const sheet = { title: 'Testturnier', when: 'Montag, 28. Dezember, 10:00 · Köln', facts: ['4 Spieler', 'Constructed, Bo3'], rows, asOf: '27.12. 10:00' }

const lines = sheetText('de', sheet).split('\n')
eq(lines.slice(0, 4), ['Testturnier', 'Montag, 28. Dezember, 10:00 · Köln', '4 Spieler · Constructed, Bo3', ''], 'head')
eq(lines.slice(4).map((l) => l.split('\t')), [
  ['Spieler', 'Bilanz', 'Winrate', 'Letzte Legend', 'Gespielt am'],
  ['Mina#EUW', '21–17–2', '55 %', 'Nasus', '19.12.'],
  ['Bob#EUW', '3–1', '75 %', 'Fiora', '01.12.'],
  [' =1+1 (Warteliste)', '', '', '', ''],
  ['Tab und Zeile#EUW', '', '', 'Nasus', '19.12.'],
], 'five cells in every line, no formula, no line break out of a name')

eq(sheetLegends(rows).map((l) => [l.name, l.n]), [['Nasus', 2], ['Fiora', 1]], 'most played Legend first')
eq(sheetLegends([row('Bob')]), [], 'no Legend known')

for (const [players, legends] of [[1, 0], [8, 3], [40, 12], [88, 20], [121, 35], [600, 45]]) {
  const l = sheetLayout(players, legends)
  ok(l.cols * l.lines >= players && l.height > l.top && l.perLine > 0, `everybody has a place: ${players}`)
  const s = Math.min(2, shareScale(l.width, l.height))
  ok(Math.floor(l.width * s) * Math.floor(l.height * s) <= SHARE_MAX_PIXELS, `${players} players fit 16 megapixels`)
}
eq([8, 88, 200].map((n) => sheetLayout(n, 0).cols), [2, 3, 4], 'more columns for more players')

console.log('check_eventsheet ok')
