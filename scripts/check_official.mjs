// Checks for src/official.ts: the player's matches out of Riot's event data, and loading only what is new.
import { allMatches, cleanOfficial, eventFrom, loadOfficial, oldEvents, parseRiotId } from '../src/official.ts'
import { gameRecord, recordsBy, streak } from '../src/games.ts'

function eq(a, b, what) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`)
}

eq(parseRiotId('  Le Viper # EUW '), { name: 'Le Viper', tag: 'EUW' }, 'Riot ID')
eq([parseRiotId('Le Viper'), parseRiotId('#EUW'), parseRiotId('a#b#c')], [null, null, null], 'no tag, no name, too many parts')

// Two teams per match; `games` as seen by the first one: W, L, T.
const FLIP = { W: 'LOSS', L: 'WIN', T: 'TIE' }
const NAME = { W: 'WIN', L: 'LOSS', T: 'TIE' }
const out = (a, b, x) => [{ esportsTeamId: a, outcome: NAME[x] }, { esportsTeamId: b, outcome: FLIP[x] }]
const team = (id) => ({ esportsTeamId: `t-${id}`, players: [{ id, displayName: id.toUpperCase(), tagLine: 'EUW' }] })
const match = (a, b, result, games) => ({
  esportsMatchId: `${a}-${b}`,
  teams: [team(a), team(b)],
  teamOutcomes: result ? out(`t-${a}`, `t-${b}`, result) : null,
  games: [...games].map((g) => ({ teamOutcomes: g === '-' ? null : out(`t-${a}`, `t-${b}`, g) })),
})
const table = (...ids) => ids.map((id, i) => ({ rank: i + 1, esportsTeamId: `t-${id}` }))
const event = (id, startsAt, status = 'COMPLETED') => ({ competeTournaments: [{
  id, name: 'Nexus Night', startsAt, status,
  stages: [
    { sections: [{ type: 'SWISS', rounds: [
      { matches: [match('me', 'a', 'W', 'WLW'), match('b', 'c', 'W', 'W')], endOfRoundStandings: table('me', 'b', 'a', 'c') },
      { matches: [match('b', 'me', 'W', 'WW-')], endOfRoundStandings: table('b', 'me', 'a', 'c') },
      { matches: [match('me', 'c', 'T', 'WLT')], endOfRoundStandings: table('b', 'me', 'a', 'c') },
      // The store entered the result, the games say something else.
      { matches: [match('me', 'd', 'L', 'W')], endOfRoundStandings: table('b', 'me', 'a', 'c') },
    ] }] },
    { sections: [{ type: 'SINGLE_ELIM', rounds: [
      { matches: [match('me', 'b', 'W', 'WW')], endOfRoundStandings: table('me', 'b', 'a', 'c') },
      { matches: [match('me', 'x', null, '---')], endOfRoundStandings: null },
    ] }] },
  ],
}] })

const me = { id: null, name: 'me', tag: 'euw' }
const got = eventFrom(event('1', '2026-12-01T18:00:00Z'), me, 'Store')
eq(got.player, 'me', 'the Riot player id is taken over')
eq(got.event.matches.map((m) => [m.opp, m.won, m.lost, m.round, m.cut ?? false]), [['A', 2, 1, 1, false], ['B', 0, 2, 2, false], ['C', 1, 1, 3, false], ['D', 0, 1, 4, false], ['B', 2, 0, 5, true]], 'matches, seen from either side')
eq([got.event.rank, got.event.of, got.event.store], [1, 4, 'Store'], 'final place after the Top Cut')
eq(eventFrom(event('1', '2026-12-01T18:00:00Z'), { id: 'b', name: 'renamed', tag: 'x' }).event.matches.length, 3, 'found by id after a new name')
eq(eventFrom(event('1', '2026-12-01T18:00:00Z'), { ...me, tag: 'NA1' }), null, 'same name with another tag is somebody else')
eq([eventFrom(null, me), eventFrom({ competeTournaments: [] }, me), eventFrom({ competeTournaments: [{ id: '1', startsAt: 'never' }] }, me)], [null, null, null], 'broken answers')

const flat = allMatches([got.event])
eq(flat[0].round, 5, 'newest match first')
eq(gameRecord(flat), { wins: 2, losses: 2, draws: 1, n: 5, wr: 0.5 }, 'record')
eq(streak(flat), { result: 'win', n: 1 }, 'streak')
eq(recordsBy(flat, (m) => m.opp)[0].key, 'B', 'most played opponent')

// Loading: a fake platform with two pages, one event in the future.
const day = (n) => new Date(Date.now() - n * 86400000).toISOString()
const world = { 1: ['COMPLETED', day(40)], 2: ['UNSTARTED', day(30)], 3: ['IN_PROGRESS', day(1)], 4: ['UNSTARTED', day(-3)] }
let asked = []
let broken = ''
const ask = async (req) => {
  if (req.op === 'event') {
    asked.push(req.id)
    if (req.id === broken) throw new Error('timeout')
    return event(req.id, world[req.id][1], world[req.id][0])
  }
  const ids = Object.keys(world).filter((id) => world[id][1] >= req.from)
  const page = req.after ? ids.slice(2) : ids.slice(0, 2)
  return { competeTournamentSearch: { edges: page.map((id) => ({ node: { organizer: { name: 'S' }, tournament: { id, startsAt: world[id][1] } } })), pageInfo: { hasNextPage: !req.after && ids.length > 2, endCursor: 'x' } } }
}
const player = { name: 'me', tag: 'EUW', area: { label: 'Köln', lat: 50.94, lng: 6.96, km: 50 } }
const first = await loadOfficial(player, null, undefined, ask)
eq(asked.sort(), ['1', '2', '3'], 'every past event once, none from the future')
eq([first.events.map((e) => e.id), first.done.sort(), first.player], [['3', '2', '1'], ['1', '2'], 'me'], 'newest first; a running event stays open, an old unfinished one is given up')
asked = []
const second = await loadOfficial(player, first, undefined, ask)
eq([asked, second.events.length], [['3'], 3], 'the next run only asks for the open event')
asked = []
const wider = await loadOfficial({ ...player, area: { ...player.area, km: 100 } }, second, undefined, ask)
eq([asked, wider.events.length], [['3'], 3], 'another area skips known events and keeps what was found')
broken = '1'
const gap = await loadOfficial(player, null, undefined, ask)
eq([gap.area, gap.done.includes('1'), gap.events.length], ['', false, 2], 'a failed event is asked again next time')
let threw = false
await loadOfficial(player, null, undefined, async () => { throw new Error('offline') }).catch(() => { threw = true })
eq(threw, true, 'offline is an error, not an empty history')

// What version 2.2 had loaded from eloshowdown: only matches Riot's platform does not have.
const v1 = { matches: [
  { id: 9, at: '2026-12-01T18:00:00Z', opp: 'A', won: 1, lost: 0 },
  { id: 8, at: '2026-08-01T18:00:00Z', opp: 'B', won: 0, lost: 1 },
  { id: 7, at: '2026-08-01T18:00:00Z', opp: 'C', won: 1, lost: 0 },
] }
eq(oldEvents({ name: 'Me' }, v1, 'me').map((e) => [e.at, e.matches.map((m) => m.opp)]), [['2026-08-01T18:00:00Z', ['C', 'B']]], 'old matches in playing order')
eq([oldEvents({ name: 'Other' }, v1, 'me'), oldEvents(null, null, 'me')], [[], []], 'another player, nothing stored')

eq([cleanOfficial(null), cleanOfficial({ at: 1 })], [null, null], 'broken files')
eq(cleanOfficial({ ...first, events: [...first.events, null, { id: 1 }] }).events.length, 3, 'broken events dropped')

console.log('check_official ok')
