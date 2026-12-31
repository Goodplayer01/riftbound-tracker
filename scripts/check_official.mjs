// Checks for src/official.ts: the player's matches out of Riot's event data, and loading only what is new.
import { RIOT_START, allMatches, cleanOfficial, eventFrom, finishes, loadOfficial, oldEvents, parseRiotId, similarId } from '../src/official.ts'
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
eq([got.player, got.riotId], ['me', 'ME#EUW'], 'the Riot player id and the spelling are taken over')
eq([similarId(event('1', '2026-12-01T18:00:00Z'), 'Me'), similarId(event('1', '2026-12-01T18:00:00Z'), 'nobody'), similarId(null, 'me')], ['ME#EUW', undefined, undefined], 'the same name with another tag')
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

// Loading: a fake platform that gives every search circle the same two pages: a future event, one abroad and
// one nobody signed up for are never read.
const day = (n) => new Date(Date.now() - n * 86400000).toISOString()
const world = {
  1: ['COMPLETED', day(40)], 2: ['UNSTARTED', day(30)], 3: ['IN_PROGRESS', day(1)], 4: ['UNSTARTED', day(-3)],
  5: ['COMPLETED', day(20), 'AT'], 6: ['UNSTARTED', day(10), 'DE', 0],
}
let asked = []
let froms = new Set()
let broken = () => false
let searches = 0
let badSearch = () => false
const byStart = Object.keys(world).sort((a, b) => world[a][1].localeCompare(world[b][1]))
const ask = async (req) => {
  if (req.op === 'event') {
    asked.push(req.id)
    if (broken(req.id)) throw new Error('timeout')
    return event(req.id, world[req.id][1], world[req.id][0])
  }
  froms.add(req.from)
  if (badSearch(++searches)) throw new Error('timeout')
  const ids = byStart.filter((id) => world[id][1] >= req.from)
  const page = req.after ? ids.slice(2) : ids.slice(0, 2)
  return { competeTournamentSearch: {
    edges: page.map((id) => ({ node: { organizer: { name: 'S' }, tournament: {
      id, startsAt: world[id][1], registrantCounts: [{ status: 'REGISTERED', count: world[id][3] ?? 8 }],
      tournamentLocation: { formattedAddress: world[id][2] === 'AT' ? '1010 Wien, Austria' : '50667 Köln, Germany', latitude: 50.9, longitude: 6.9 },
    } } })),
    pageInfo: { hasNextPage: !req.after && ids.length > 2, endCursor: 'x' },
  } }
}
const player = { name: 'me', tag: 'EUW' }
const steps = []
const first = await loadOfficial(player, null, (d, n, soFar) => { steps.push([d, n, soFar?.events.length ?? null]) }, ask)
eq(asked.sort(), ['1', '2', '3'], 'every past German event with players once')
eq([first.events.map((e) => e.id), first.player, first.riotId], [['3', '2', '1'], 'me', 'ME#EUW'], 'newest first')
eq([steps[0], steps.at(-1)], [[0, 3, null], [3, 3, 3]], 'progress carries what was found so far')
eq(first.done, [], 'events before the next search need no note, the running one stays open')
asked = []
froms = new Set()
const second = await loadOfficial(player, first, undefined, ask)
eq([asked, [...froms], second.events.length], [['3'], [first.from], 3], 'the next run only looks at the last two weeks')

// A run cut off half way goes on where it stopped.
let half = null
await loadOfficial(player, null, (_d, _n, soFar) => { if (soFar) { half ??= soFar; return false } }, ask)
eq([half.at, half.from, half.done.length < 3], [0, RIOT_START, true], 'cut off: not finished')
asked = []
const resumed = await loadOfficial(player, half, undefined, ask)
eq([resumed.events.length, asked.some((id) => half.done.includes(id))], [3, false], 'resumed without reading events twice')

// One event does not answer: a second try, then the next search still reaches back to it.
asked = []
broken = (id) => id === '1'
const gap = await loadOfficial(player, null, undefined, ask)
eq([asked.filter((id) => id === '1').length, gap.from, gap.events.length], [2, world[1][1], 2], 'a failed event is asked again next time')
broken = () => false
eq((await loadOfficial(player, gap, undefined, ask)).events.length, 3, 'and found then')
asked = []
broken = (id) => { if (id === '1') throw new Error('feign.FeignException$NotFound: [404 Not Found] during [GET]') }
const gone = await loadOfficial(player, null, undefined, ask)
eq([asked.filter((id) => id === '1').length, gone.from > world[1][1], gone.events.length], [1, true, 2], 'an event Riot deleted is not asked again')
broken = () => false
searches = 0
badSearch = (n) => n === 1
eq((await loadOfficial(player, null, undefined, ask)).from, RIOT_START, 'a missing part of the country is searched again')
badSearch = () => false
const typo = await loadOfficial({ name: 'me', tag: 'EUWW' }, null, undefined, ask)
eq([typo.events, typo.player, typo.similar], [[], null, 'ME#EUW'], 'a typo in the tag names the player it most likely is')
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

// The best finish: the place first, then the bigger field, then the newer event; without a usable place it does not count.
const place = (id, rank, of, at) => ({ id, rank, of, at: `2026-12-${at}T18:00:00Z`, matches: [] })
eq(finishes([place('a', 2, 40, '20'), place('b', 1, 8, '19'), place('c', 1, 12, '02'), place('d', 1, 12, '09'), place('e', null, 9, '10'), place('f', 5, 4, '11')]).map((e) => e.id), ['d', 'c', 'b', 'a'], 'finishes, best first')
eq(finishes([]), [], 'no event, no finish')

eq([cleanOfficial(null), cleanOfficial({ at: 1 })], [null, null], 'broken files')
eq([cleanOfficial(first), cleanOfficial({ player: 'me', at: 5, area: 'x', done: ['1'], events: [] })], [first, { player: 'me', at: 0, from: RIOT_START, done: ['1'], events: [] }], 'a 2.3.0 file searches the whole country right away')
eq(cleanOfficial({ ...first, events: [...first.events, null, { id: 1 }] }).events.length, 3, 'broken events dropped')

console.log('check_official ok')
