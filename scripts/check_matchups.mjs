import { nextPayload, findMatrixData, buildMatchups } from './matchups_parse.mjs'
import { legendKey, matchupRows } from '../src/matchups.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

// A page as Next.js streams it: two push chunks, the data line split across them.
const line = JSON.stringify(['$', 'div', null, { children: [
  ['$', '$L1e', null, { matches: [
    { result: 'Win', myChampion: 'Rengar', oppChampion: 'Akali', deckSnapshot: { legend: 'Rengar', champion: [{ qty: 1, name: 'Rengar, Trophy Hunter' }], mainDeck: [{ qty: 3, name: 'Decree of Rage' }, { qty: 2, name: 'Cannon Barrage' }], sideboard: [{ qty: 1, name: 'Repulse' }] } },
    { result: 'Loss', myChampion: 'Rengar', oppChampion: 'Akali', deckSnapshot: { legend: 'Rengar', mainDeck: [{ qty: 3, name: 'Cannon Barrage [OGN-127]' }] } },
    { result: 'Win', myChampion: 'Vex', oppChampion: 'Akali', deckSnapshot: { legend: 'Vex', mainDeck: [{ qty: 3, name: 'Decree of Rage' }] } },
    { result: 'Win', myChampion: 'Rengar', oppChampion: 'Akali', superseded: true, deckSnapshot: { legend: 'Rengar', mainDeck: [{ qty: 3, name: 'Decree of Rage' }] } },
    { result: 'Draw', myChampion: 'Rengar', oppChampion: 'Akali', deckSnapshot: { legend: 'Rengar', mainDeck: [{ qty: 3, name: 'Decree of Rage' }] } },
    { result: 'Win', myChampion: 'Rengar', oppChampion: 'Kennen', deckSnapshot: null },
  ] }],
  ['$', '$L1f', null, { matrix: { rows: ['Rengar', 'Akali'], matrixReadyMatchCount: 9, cells: [
    { myLegend: 'Rengar', oppLegend: 'Akali', wins: 3, losses: 2, draws: 1 },
    { myLegend: 'Akali', oppLegend: 'Rengar', wins: 2, losses: 3, draws: 1 },
    { myLegend: 'Rengar', oppLegend: 'Rengar', wins: 4, losses: 4, draws: 0 },
    { myLegend: 'Rengar', oppLegend: 'Kennen', wins: 0, losses: 0, draws: 0 },
  ] } }],
] }])
const stream = `1:I[1,["a.js"]]\n12:${line}\n13:"$Sreact.suspense"\n`
const cut = 40
const html = `<script>self.__next_f.push([1,${JSON.stringify(stream.slice(0, cut))}])</script>` +
  `<script>self.__next_f.push([1,${JSON.stringify(stream.slice(cut))}])</script>`

const payload = nextPayload(html)
assert(payload === stream, 'push chunks joined and unescaped')
const { matrix, matches } = findMatrixData(payload)
assert(matrix?.cells?.length === 4 && matches?.length === 6, 'matrix and matches found in the stream')

const m = buildMatchups(matrix, matches)
assert(m.matches === 9, 'match count from the matrix')
assert(JSON.stringify(m.matrix.Rengar.Akali) === '[3,2,1]', 'matrix cell kept as wins, losses, draws')
assert(!m.matrix.Rengar.Kennen, 'empty cell dropped')
assert(JSON.stringify(m.legends.Rengar) === '[3,2]', 'legend total leaves the mirror out')
assert(m.decks === 3, 'superseded, draws, mirrors and matches without deck are not counted')
const vsAkali = m.vs.Akali
assert(JSON.stringify(vsAkali.n) === '[3,2]', 'decks facing Akali: 3 games, 2 won')
assert(JSON.stringify(vsAkali.cards['Decree of Rage']) === '[2,2]', 'card counted over every legend facing Akali')
assert(JSON.stringify(vsAkali.cards['Cannon Barrage']) === '[2,1]', 'card in a won and a lost deck, print code stripped')
assert(!vsAkali.cards['Repulse'], 'sideboard does not count')
assert(!vsAkali.cards['Rengar, Trophy Hunter'], 'cards seen once are pruned')
assert(JSON.stringify(m.pair.Rengar.Akali.n) === '[2,1]', 'pair keeps only that legend\'s decks')
assert(!m.pair.Rengar.Akali.cards['Decree of Rage'], 'pair prunes by its own count')

assert(JSON.stringify(m.by.Rengar.n) === '[2,1]' && JSON.stringify(m.by.Rengar.cards['Cannon Barrage']) === '[2,1]', 'all decks of a legend')

// Compact cells since Dec 2026: [row, col, w, l, d, n, w2, l2, d2, n2], pooled as w + l2 / l + w2 / d + d2.
{
  const compact = buildMatchups({ rows: ['Nasus', 'Kennen'], matrixReadyMatchCount: 50, cells: [
    [0, 1, 16, 7, 0, 27, 7, 8, 0, 21],
    [1, 0, 7, 8, 0, 21, 16, 7, 0, 27],
    [0, 0, 21, 9, 0, 33, 0, 0, 0, 0],
  ] }, null)
  assert(JSON.stringify(compact.matrix.Nasus.Kennen) === '[24,14,0]', 'compact cell pooled from both sides')
  assert(JSON.stringify(compact.matrix.Kennen.Nasus) === '[14,24,0]', 'the mirror view of the same games')
  assert(JSON.stringify(compact.legends.Nasus) === '[24,14]' && compact.decks === 0, 'mirror left out, no decks')
}

// App side: which Legend is which, and the win rate rows.
const file = {
  updatedAt: '', source: '', matches: 0, decks: 0,
  legends: { Rengar: [10, 10], 'Master Yi, Wuju Bladesman': [1, 0] },
  matrix: { Rengar: { Akali: [3, 3, 0], Kennen: [1, 4, 1], Vex: [4, 1, 0], Rengar: [5, 5, 0], Ezreal: [0, 0, 2] } },
}
assert(legendKey(file, 'Rengar', 'Rengar, Pridestalker') === 'Rengar', 'legend by champion name')
assert(legendKey(file, 'Master Yi', 'Master Yi, Wuju Bladesman') === 'Master Yi, Wuju Bladesman', 'full name wins')
assert(legendKey(file, 'Teemo', 'Teemo, Swift Scout') === null, 'unknown legend')
const rows = matchupRows(file, 'Rengar')
assert(rows.map((r) => r.opp).join(' ') === 'Vex Akali Kennen Ezreal', 'best first, mirror left out, no decisive games last')
assert(rows[2].games === 6 && Math.abs(rows[2].wr - 0.2) < 1e-9, 'games include draws, win rate does not')

console.log('check_matchups: ok')
