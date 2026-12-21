import { cleanGames, gameRecord, gameResult, newestFirst, recordsBy, streak } from '../src/games.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const g = (id, at, won, lost, opp = 'Vex, Gloomist', deckId = 'd1', first) => ({ id, at, deckId, deck: 'Rengar', legend: 'Rengar, Pridestalker', opp, won, lost, ...(first == null ? {} : { first }) })
// Newest entry first, like the app stores them.
const log = [
  g('5', '2026-12-20', 2, 1, 'Vex, Gloomist', 'd1', true),
  g('4', '2026-12-20', 2, 0, 'Ahri, Nine-Tailed Fox', 'd1', false),
  g('3', '2026-12-19', 1, 1, 'Vex, Gloomist', 'd2'),
  g('2', '2026-12-18', 0, 2),
  g('1', '2026-12-21', 1, 0, ''),
]

assert(gameResult(log[0]) === 'win' && gameResult(log[2]) === 'draw' && gameResult(log[3]) === 'loss', 'result from the games of a match')
const all = gameRecord(log)
assert(all.wins === 3 && all.losses === 1 && all.draws === 1 && all.n === 5 && all.wr === 0.75, `draws stay out of the win rate: ${JSON.stringify(all)}`)
assert(gameRecord([]).wr === null, 'no games, no win rate')

const byOpp = recordsBy(log, (x) => x.opp)
assert(byOpp.length === 2 && byOpp[0].key === 'Vex, Gloomist' && byOpp[0].n === 3 && byOpp[0].wr === 0.5, 'per opponent, most played first, unknown ones left out')

assert(newestFirst(log).map((x) => x.id).join('') === '15432', 'by day, then in logged order')
assert(streak(log).result === 'win' && streak(log).n === 3, `three wins in a row: ${JSON.stringify(streak(log))}`)
assert(streak([]) === null, 'no streak without games')

const clean = cleanGames([log[0], null, { ...log[1], won: -1 }, { ...log[1], at: 'gestern' }, { at: '2026-12-01', won: 1, lost: 0, first: 'x', note: '  gut  ', event: ' ' }])
assert(clean.length === 2 && clean[0].first === true && clean[0].deckId === 'd1', 'valid entries survive, broken ones drop out')
assert(clean[1].note === 'gut' && clean[1].opp === '' && clean[1].id && !('event' in clean[1]) && !('first' in clean[1]), 'missing fields get their empty form')
assert(cleanGames({}).length === 0 && cleanGames(null).length === 0, 'a stored value of the wrong shape is an empty log')

console.log('check_games ok')
