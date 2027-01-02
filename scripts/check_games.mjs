import { finePct, gameRecord, gameResult, pct, recordsBy, recordText, streak, wrClass } from '../src/games.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const g = (at, won, lost, opp = 'Vex') => ({ at, opp, won, lost })
// Newest first within a day, the days in any order.
const log = [g('2026-12-20', 2, 1), g('2026-12-20', 2, 0, 'Ahri'), g('2026-12-19', 1, 1), g('2026-12-18', 0, 2), g('2026-12-21', 1, 0, '')]

assert(gameResult(log[0]) === 'win' && gameResult(log[2]) === 'draw' && gameResult(log[3]) === 'loss', 'result from the games of a match')
const all = gameRecord(log)
assert(all.wins === 3 && all.losses === 1 && all.draws === 1 && all.n === 5 && all.wr === 0.75, `draws stay out of the win rate: ${JSON.stringify(all)}`)
assert(gameRecord([]).wr === null, 'no games, no win rate')
assert(recordText(all) === '3–1–1' && recordText(gameRecord(log.slice(0, 2))) === '2–0', 'draws only show when there are any')

assert(pct(0.456) === '46 %' && pct(null) === '—' && finePct('de', 0.1061) === '10,6 %' && finePct('en', 0.05) === '5.0 %', 'percents, with a decimal comma in German')
assert([0.6, 0.56, 0.5, 0.45, 0.44, 0].map(wrClass).join() === ' good, good, ok, meh, bad, bad' && wrClass(null) === '', 'the colour of a win rate')

const byOpp = recordsBy(log, (x) => x.opp)
assert(byOpp.length === 2 && byOpp[0].key === 'Vex' && byOpp[0].n === 3 && byOpp[0].wr === 0.5, 'per opponent, most played first, unknown ones left out')

assert(streak(log).result === 'win' && streak(log).n === 3, `three wins in a row: ${JSON.stringify(streak(log))}`)
assert(streak(log.slice(2, 4)).result === 'draw' && streak(log.slice(2, 4)).n === 1, 'the newest match alone')
assert(streak([]) === null, 'no streak without games')

console.log('check_games ok')
