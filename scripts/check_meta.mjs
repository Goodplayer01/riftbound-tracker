import { readFileSync } from 'node:fs'
import { BANS } from '../src/banlist.ts'
import { displayCardName } from '../src/deckHelpers.ts'
import { againstField, chances, field, isMetaFile, metaOf, strongest } from '../src/meta.ts'
import { MIN_FIELD, buildMeta, eventSums, formats } from './meta_parse.mjs'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)
const near = (a, b, msg) => assert(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`)

// —— What an event says ——
const LEGENDS = { A: 'ogn-001', B: 'ogn-002', C: 'rad-003a-star', none: 'none', '-': undefined }
/** "A1" is player 1 on Legend A. */
const team = (who) => ({ esportsTeamId: who, players: who.split('+').map((p) => ({ id: p, tournamentConfig: { deck: { legend: LEGENDS[p.slice(0, -1)] } } })) })
const match = (a, b, result) => ({ teams: [team(a), ...(b ? [team(b)] : [])], teamOutcomes: result && [{ esportsTeamId: a, outcome: result }, { esportsTeamId: b, outcome: { WIN: 'LOSS', LOSS: 'WIN', TIE: 'TIE' }[result] }] })
const standings = (...ids) => ids.map((id, i) => ({ esportsTeamId: id, rank: i + 1 }))
const event = (...sections) => ({ competeTournaments: [{ stages: [{ sections: sections.map(([type, ...rounds]) => ({ type, rounds: rounds.map(([matches, table]) => ({ matches, endOfRoundStandings: table ?? [] })) })) }] }] })

const eight = ['A1', 'B2', 'A3', 'C4', '-5', 'none6', 'B7', 'A8']
const swiss = ['SWISS', [[match('A1', 'B2', 'WIN'), match('B7', 'A3', 'WIN'), match('A8', 'A3', 'LOSS'), match('C4', 'A1', 'TIE'), match('A1', '-5', 'WIN'), match('B2', 'none6', 'LOSS'), match('A3', null, null), match('A1+A3', 'B2+B7', 'WIN'), match('C4', 'B2', null)], standings(...eight)]]
const plain = eventSums(event(swiss))
same(plain.seats, { 'ogn-001': [3, 1, 2], 'ogn-002': [2, 0, 1], 'rad-003a-star': [1, 0, 1] }, 'players, winner and Top 4 by Legend, nobody without one')
same(plain.pairs, { 'ogn-001|ogn-002': [1, 1, 0], 'ogn-001|ogn-001': [0, 1, 0], 'ogn-001|rad-003a-star': [0, 0, 1] }, 'results between two Legends; no byes, no teams, no open matches')
const cut = eventSums(event(swiss, ['SINGLE_ELIM', [[match('B2', 'A1', 'WIN'), match('C4', 'A3', 'WIN')]], [[match('C4', 'B2', 'WIN')]]]))
assert(cut.seats['rad-003a-star'][1] === 1 && cut.seats['ogn-001'][1] === 0, 'the winner of the final won the event, not the first of the Swiss rounds')
const small = eventSums(event(['SWISS', [[match('A1', 'B2', 'WIN')], standings('A1', 'B2', 'B7')]]))
assert(MIN_FIELD > 3 && small.seats['ogn-001'].join() === '1,0,0' && small.pairs['ogn-001|ogn-002'].join() === '1,0,0', 'a win at a tiny event is no event won, its matches count')
assert(eventSums(event(['SWISS', [[match('-1', 'none2', 'WIN')], standings('-1', 'none2')]])) === null, 'an event without Legends says nothing')
for (const broken of [null, {}, { competeTournaments: [] }, { competeTournaments: [{ stages: null }] }]) assert(eventSums(broken) === null, 'broken answers say nothing')

// —— The formats ——
const many = (set, n) => Array.from({ length: n }, () => ({ set }))
const catalog = { sets: { BOX: 'Starter Box', NEW: 'Newest', NXT: 'Next' }, cards: [...many('BOX', 20), ...many('NEW', 200), ...many('NXT', 200)] }
const day = (n) => new Date(Date.parse(BANS.from) + n * 86400000).toISOString().slice(0, 10)
const roadmap = { items: [{ kind: 'release', name: 'Older', from: day(-30) }, { kind: 'release', name: 'Starter Box', from: day(10) }, { kind: 'release', name: 'Newest', from: day(40) }, { kind: 'prerift', name: 'Next Pre-Rift', from: day(70) }, { kind: 'release', name: 'Next', from: day(80) }] }
same(formats(roadmap, catalog, day(5)), [{ ...BANS, ban: true, until: null }], 'nothing newer than the bans')
same(formats(roadmap, catalog, day(75)), [{ from: day(40), set: 'Newest', ban: false, until: null }, { ...BANS, ban: true, until: day(40) }], 'a main set starts over, a small box does not, nor does a set still to come')

// —— The file ——
const legend = (id, name) => ({ id, name, subtitle: 'X', types: ['Legend'] })
const cards = [legend('ogn-001-298', 'A'), legend('ogn-002-298', 'B'), legend('rad-003a-star-200', 'C'), legend('ogn-099-298', 'A')]
const { body, unknown } = buildMeta([
  { at: '2026-12-01', de: true, seats: { 'ogn-001': [3, 1, 2], 'ogn-002': [2, 0, 1] }, pairs: { 'ogn-001|ogn-002': [4, 2, 1], 'ogn-001|ogn-001': [1, 0, 0] } },
  { at: '2026-12-28', de: false, seats: { 'ogn-002': [1, 1, 1], 'ogn-099': [1, 0, 0], 'rad-003a-star': [2, 0, 0], 'xyz-1': [1, 0, 0] }, pairs: { 'ogn-002|ogn-099': [1, 0, 0], 'ogn-001|xyz-1': [1, 0, 0] } },
], { from: BANS.from, set: BANS.set, ban: true }, cards)
same(unknown, ['xyz-1'], 'a print the catalogue does not know is named')
same(body.names, ['A, X', 'B, X', 'C, X'], 'most played first, all prints of a Legend together')
same(body.de, { events: 1, players: 5, matches: 8, recent: 0, rows: [[0, 3, 4, 2, 1, 1, 2, 0], [1, 2, 2, 4, 1, 0, 1, 0]] }, 'Germany alone; a mirror is a match, but nobody\'s result')
same(body.eu, { events: 2, players: 9, matches: 9, recent: 4, rows: [[0, 4, 4, 3, 1, 1, 2, 1], [1, 3, 3, 4, 1, 1, 2, 1], [2, 2, 0, 0, 0, 0, 0, 2]] }, 'all of Europe')
same(body.pairs, [[0, 1, 4, 3, 1]], 'a pair is one line, whichever side stood first')

// —— What the app reads out of it ——
const file = { updatedAt: '', source: '', ...body }
assert(isMetaFile(file) && isMetaFile({ off: true }) && !isMetaFile({}) && !isMetaFile(null) && !isMetaFile({ ...file, de: {} }), 'valid files, switched off ones too')
assert(metaOf({ off: true }) === null && metaOf(null) === null && metaOf(file) === file, 'switched off is as good as nothing')
const de = field(file, 'de')
assert(de.length === 2 && de[0].name === 'A, X' && de[0].share === 0.6 && de[0].n === 7, 'a field in order, shares of all players')
near(de[0].wr, 4 / 6, 'draws stay out of the win rate')
const grown = field({ ...file, eu: { events: 9, players: 2000, matches: 0, recent: 1000, rows: [[0, 300, 0, 0, 0, 0, 0, 250], [1, 200, 0, 0, 0, 0, 0, 101]] } }, 'eu')
near(grown[0].trend, 20, 'a share that clearly went up')
assert(grown[1].trend === 0 && grown[0].wr === null, 'one point more or less is chance; no match, no win rate')

const won = (name, wins, losses) => ({ name, wins, losses })
assert(strongest([won('lucky', 3, 0), won('good', 120, 80), won('even', 300, 300)]).name === 'good' && strongest([]) === undefined, 'many good results are worth more than three lucky ones')

const a = chances(file, 'A, X')
const b = chances(file, 'B, X')
same([...a.keys()], ['B, X', 'C, X'], 'every other Legend')
near(a.get('B, X').p + b.get('A, X').p, 1, 'both sides see the same match')
same([a.get('B, X').wins, a.get('B, X').losses, b.get('A, X').wins, b.get('A, X').losses, b.get('A, X').draws], [4, 3, 3, 4, 1], 'their matches from both sides')
assert(a.get('B, X').p > 0.5 && a.get('B, X').p < 4 / 7, 'a few matches move the chance only a little')
assert(a.get('C, X').n === 0 && a.get('C, X').p > 0.5, 'two Legends that never met still have one')
assert(chances(file, 'Nobody').size === 0, 'a Legend without results has none')
const sure = { ...file, pairs: [[0, 1, 4000, 1000, 0]] }
assert(chances(sure, 'A, X').get('B, X').p > 0.79, 'many matches speak for themselves')
near(againstField('A, X', a, de), (0.5 * 0.6 + a.get('B, X').p * 0.4) / 1, 'a mirror is even, every opponent counts as often as it is played')
assert(againstField('Nobody', new Map(), de) === null, 'nothing known, nothing said')

// —— The baked file ——
const real = JSON.parse(readFileSync(new URL('../public/meta.json', import.meta.url), 'utf8'))
assert(isMetaFile(real), 'meta.json is readable')
const meta = metaOf(real)
if (meta) {
  const legends = new Set(JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards.filter((c) => c.types.includes('Legend')).map(displayCardName))
  for (const name of meta.names) assert(legends.has(name), `${name} is a Legend of the catalogue`)
  assert(meta.from >= BANS.from && meta.from <= meta.to, 'nothing from before the newest bans')
  for (const area of [meta.de, meta.eu]) {
    const sum = (i) => area.rows.reduce((s, r) => s + r[i], 0)
    assert(sum(1) === area.players && sum(7) === area.recent && area.recent <= area.players, 'players add up')
    assert(sum(2) === sum(3) && sum(4) % 2 === 0 && (sum(2) + sum(3) + sum(4)) / 2 <= area.matches, 'every win is somebody\'s loss')
    assert(sum(5) <= area.events && area.rows.every((r) => r[5] <= r[6] && r[6] <= r[1] && r.every((n) => n >= 0)), 'events won and Top 4 places fit')
  }
  const wins = meta.names.map(() => 0)
  for (const [x, y, won, lost] of meta.pairs) { wins[x] += won; wins[y] += lost }
  for (const [i, , won] of meta.eu.rows) assert(wins[i] === won, `${meta.names[i]}: the pairs add up to the record`)
}

console.log('check_meta: ok')
