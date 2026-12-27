// Checks for src/playerRecords.ts: everybody's record out of the events read for the own matches, each event once.
// Everybody in here is made up.
import fs from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { RIOT_START, loadOfficial } from '../src/official.ts'
import { cleanRecords, countEvent, fromTally, legendsByPrint, recordOf, toTally } from '../src/playerRecords.ts'

const eq = (a, b, what) => { if (!isDeepStrictEqual(a, b)) throw new Error(`${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`) }
const uid = (n) => `01a0ec81-26c0-7ad5-9cc9-${String(n).padStart(12, '0')}`
const FLIP = { WIN: 'LOSS', LOSS: 'WIN', TIE: 'TIE' }
const team = (n, legend) => ({ esportsTeamId: `t${n}`, players: [{ id: uid(n), displayName: `P${n}`, tagLine: 'EUW', tournamentConfig: legend ? { deck: { legend } } : null }] })
const match = (a, b, outcome, la, lb) => ({ esportsMatchId: `${a}-${b}`, teams: [team(a, la), team(b, lb)], teamOutcomes: outcome ? [{ esportsTeamId: `t${a}`, outcome }, { esportsTeamId: `t${b}`, outcome: FLIP[outcome] }] : null, games: [] })
const event = (startsAt, matches, status = 'COMPLETED', id = '1') => ({ competeTournaments: [{ id, name: 'E', startsAt, status, stages: [{ sections: [{ type: 'SWISS', rounds: [{ matches }] }] }] }] })
const fresh = () => toTally({ from: RIOT_START, done: [], players: {} })
const rec = (t, n) => recordOf(fromTally(t).players, uid(n))

const t = fresh()
countEvent(t, event('2026-12-19T10:00:00Z', [match(1, 2, 'WIN', 'ven-145', 'ogn-249'), match(1, 3, 'TIE', 'ven-145'), match(2, 3, null), { teams: [team(3)], teamOutcomes: [{ esportsTeamId: 't3', outcome: 'WIN' }] }]))
countEvent(t, event('2026-12-01T10:00:00Z', [match(2, 1, 'WIN', 'rad-1', 'sfd-9')]))
const day = Date.parse('2026-12-19T00:00:00Z') / 86400000
eq(rec(t, 1), { wins: 1, losses: 1, draws: 1, legend: 'ven-145', day }, 'record, and the Legend of the newest event, whichever is read first')
eq(rec(t, 2), { wins: 1, losses: 1, draws: 0, legend: 'ogn-249', day }, 'the other side')
eq(rec(t, 3), { wins: 0, losses: 0, draws: 1 }, 'a bye and a match without a result do not count, no Legend known')
countEvent(t, event('2026-12-20T10:00:00Z', [match(1, 3, 'LOSS')]))
eq(rec(t, 1), { wins: 1, losses: 2, draws: 1, legend: 'ven-145', day }, 'an event without Legends keeps the last known one')
countEvent(t, event('2026-12-20T10:00:00Z', [match(4, 5, 'WIN', 'none')]))
eq(rec(t, 4), { wins: 1, losses: 0, draws: 0 }, 'Riot also writes "none"')
const legends = legendsByPrint(JSON.parse(fs.readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards)
eq(['ven-145', 'ogn-249', 'rad-143', 'rad-153'].map((id) => legends.get(id)?.name), ['Nasus', 'Volibear', 'Mordekaiser', 'Evelynn'], 'Legends by print id, with and without a set size in ours')
eq([rec(t, 9), recordOf({}, null)], [null, null], 'nobody')
for (const bad of [null, {}, { competeTournaments: [null] }, { competeTournaments: [{ stages: [{ sections: null }] }] }]) countEvent(t, bad)
const file = JSON.parse(JSON.stringify(fromTally(t)))
eq(cleanRecords(file), file, 'a good file stays as it is')
eq([null, {}, { from: 'x', done: [], players: {} }, { from: RIOT_START, done: 1, players: {} }].map(cleanRecords), [null, null, null, null], 'broken files')

// Along with the own matches: a user who already has their history gets everybody's record in one more pass.
const ago = (n) => new Date(Date.now() - n * 86400000).toISOString()
const world = { 1: ago(40), 2: ago(20), 3: ago(2), 4: ago(1) }
let running = true
let asked = []
const ask = async (req) => {
  if (req.op === 'event') {
    asked.push(req.id)
    return event(world[req.id], [match(1, 2, 'WIN')], req.id === '4' && running ? 'IN_PROGRESS' : 'COMPLETED', req.id)
  }
  return { competeTournamentSearch: { edges: Object.keys(world).filter((id) => world[id] >= req.from).map((id) => ({ node: { tournament: {
    id, startsAt: world[id], registrantCounts: [{ status: 'REGISTERED', count: 8 }], tournamentLocation: { formattedAddress: 'Köln, Germany', latitude: 50.9, longitude: 6.9 },
  } } })), pageInfo: { hasNextPage: false } } }
}
const me = { name: 'P1', tag: 'EUW' }
let own = await loadOfficial(me, null, undefined, ask)
const all = fresh()
asked = []
own = await loadOfficial(me, own, undefined, ask, all)
eq([asked.sort(), rec(all, 1).wins, own.events.length], [['1', '2', '3', '4'], 3, 4], 'one more pass, the running event does not count yet')
asked = []
running = false
own = await loadOfficial(me, own, undefined, ask, all)
eq([asked, rec(all, 1).wins, rec(all, 2).losses], [['4'], 4, 4], 'then only what is new, nothing twice')
asked = []
await loadOfficial(me, own, undefined, ask, all)
eq([asked, rec(all, 1).wins], [[], 4], 'nothing new, nothing asked')

// Stopped half way: the next run counts the rest.
const cut = fresh()
let half
await loadOfficial(me, null, (_d, _n, soFar) => { if (soFar) { half ??= soFar; return false } }, ask, cut)
eq(cut.from, RIOT_START, 'cut off: not finished')
await loadOfficial(me, half, undefined, ask, toTally(JSON.parse(JSON.stringify(fromTally(cut)))))
const rest = toTally(fromTally(cut))
await loadOfficial(me, half, undefined, ask, rest)
eq(rec(rest, 1).wins, 4, 'every event once after a stop')

console.log('check_playerrecords ok')
