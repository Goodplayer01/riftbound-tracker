// Checks for src/official.ts: parsing eloshowdown's search, match history and rank.
import { byEvent, matchesFrom, playersFrom, rankFrom, searchName } from '../src/official.ts'
import { gameRecord, recordsBy, streak } from '../src/games.ts'

function eq(a, b, what) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`)
}

eq(searchName('  Le Viper#EUW '), 'Le Viper', 'the Riot tag is dropped')
eq(playersFrom([{ id: 7, display_name: 'LeViper', primary_community: 'Cologne', country: null }, { id: 'x' }, null]), [{ id: 7, name: 'LeViper', community: 'Cologne', country: null }], 'players')
eq(playersFrom({ detail: 'no' }), [], 'no players')

const point = (match_id, date, result, opponent_name, elo_change) => ({ match_id, date, result, opponent_name, elo_change, elo_after: 1000 + elo_change })
const list = matchesFrom({ points: [
  point(12, '2026-12-01T18:00:00Z', 'win', 'A', 20),
  point(11, '2026-12-01T18:00:00Z', 'loss', 'B', -15),
  point(20, '2026-12-08T18:00:00Z', 'draw', 'A', 0),
  point(21, '2026-12-08T18:00:00Z', 'win', 'A', 18),
  point(22, 'never', 'win', 'A', 1),
  point(23, '2026-12-08T18:00:00Z', 'bye', 'A', 1),
  null,
] })
eq(list.map((m) => m.id), [21, 20, 12, 11], 'newest first, broken and unknown results dropped')
eq(gameRecord(list), { wins: 2, losses: 1, draws: 1, n: 4, wr: 2 / 3 }, 'record, draws out of the win rate')
eq(streak(list), { result: 'win', n: 1 }, 'streak')
eq(byEvent(list).map((e) => [e.at, e.list.length, e.change]), [['2026-12-08T18:00:00Z', 2, 18], ['2026-12-01T18:00:00Z', 2, 5]], 'events')
eq(recordsBy(list, (m) => m.opp).map((r) => [r.key, r.wins, r.draws]), [['A', 2, 1], ['B', 0, 0]], 'opponents')
eq(matchesFrom(null), [], 'no history')

eq(rankFrom({ tier: 'gold', is_placement: false, rank_in_community: 5, total_ranked: 80 }), { tier: 'gold', rank: 5, ranked: 80 }, 'rank')
eq(rankFrom({ tier: 'gold', is_placement: true, rank_in_community: 5, total_ranked: 80 })?.tier, 'placement', 'placement')
eq(rankFrom({ detail: 'No season stats' }), null, 'no rank')

console.log('check_official ok')
