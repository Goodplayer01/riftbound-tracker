// Turns Riot's tournaments into public/meta.json: how often each Legend is played, how it does and how two of them fare
// against each other. Sums only, no player and no event is named in it.
import { BANS } from '../src/banlist.ts'
import { displayCardName } from '../src/deckHelpers.ts'
import { legendsByPrint } from '../src/playerRecords.ts'
import { setOf } from '../src/roadmap.ts'

const list = (v) => (Array.isArray(v) ? v : [])
const DAY = 86400000
const WON = { WIN: 0, LOSS: 1, TIE: 2 }

/** A win in a smaller event says little. */
export const MIN_FIELD = 8
/** Days at the end of the time that show where a Legend's share is going. */
export const RECENT_DAYS = 14
/** A set with fewer cards (a starter box) leaves the game as it is. */
const MAIN_SET = 100

/**
 * The formats so far, the newest first: since the newest bans, and since every main set that came out after them.
 * `until` is the first day of the next one.
 */
export function formats(roadmap, catalog, today) {
  const size = {}
  for (const c of catalog.cards) size[c.set] = (size[c.set] ?? 0) + 1
  const releases = roadmap.items.filter((i) => i.kind === 'release' && i.from > BANS.from && i.from <= today).filter((i) => {
    const set = setOf(i, catalog.sets)
    return !set || size[set] >= MAIN_SET
  })
  return [...releases.map((i) => ({ from: i.from, set: i.name, ban: false })), { ...BANS, ban: true }]
    .sort((a, b) => b.from.localeCompare(a.from))
    .map((f, i, all) => ({ ...f, until: all[i - 1]?.from ?? null }))
}

/**
 * What one event says: `seats` has for every Legend (by Riot's print id) its players, whether it won and how often it was
 * in the Top 4, `pairs` the results between two of them as "a|b": [won by a, won by b, drawn]. Null when nobody's Legend is
 * known: Riot names them since Dec 2026, at finished events that asked for deck lists.
 */
export function eventSums(data) {
  const ev = data?.competeTournaments?.[0]
  const rounds = list(ev?.stages).flatMap((s) => list(s.sections)).flatMap((s) => list(s.rounds).map((r) => ({ r, cut: s.type !== 'SWISS' })))
  const legendOf = new Map()
  const pairs = {}
  let best = null
  for (const { r, cut } of rounds) {
    const matches = list(r.matches)
    for (const m of matches) {
      const teams = list(m.teams)
      // Byes have one team, a 2v2 two players each.
      if (teams.length !== 2 || teams.some((t) => list(t.players).length !== 1)) continue
      const result = WON[list(m.teamOutcomes).find((o) => o.esportsTeamId === teams[0].esportsTeamId)?.outcome]
      if (result === undefined) continue
      // The last match of a Top Cut is the final.
      if (cut && matches.length === 1 && result < 2) best = teams[result].esportsTeamId
      const [a, b] = teams.map((t) => {
        const print = t.players[0].tournamentConfig?.deck?.legend
        if (typeof print !== 'string' || !/^[a-z]+-\d[a-z0-9-]*$/.test(print)) return null
        legendOf.set(t.esportsTeamId, print)
        return print
      })
      if (!a || !b) continue
      const turned = a > b
      const sums = (pairs[turned ? `${b}|${a}` : `${a}|${b}`] ??= [0, 0, 0])
      sums[result < 2 && turned ? 1 - result : result]++
    }
  }
  if (!legendOf.size) return null
  // The last round with standings covers everybody, the Top Cut included.
  const table = list([...rounds].reverse().find(({ r }) => list(r.endOfRoundStandings).length)?.r.endOfRoundStandings)
  const finish = table.length >= MIN_FIELD
  best ??= table.find((x) => x.rank === 1)?.esportsTeamId
  const seats = {}
  for (const [team, print] of legendOf) {
    const s = (seats[print] ??= [0, 0, 0])
    s[0]++
    if (!finish) continue
    if (team === best) s[1]++
    if (team === best || table.find((x) => x.esportsTeamId === team)?.rank <= 4) s[2]++
  }
  return { seats, pairs }
}

/**
 * The file's body from `[{ at, de, seats, pairs }]`, names and shares by the catalogue's Legends: an alternate art is the
 * same Legend. A mirror match counts as one, but says nothing about either side.
 */
export function buildMeta(events, format, cards) {
  const prints = legendsByPrint(cards)
  const nameOf = (print) => { const c = prints.get(print); return c && displayCardName(c) }
  const unknown = new Set()
  const to = events.reduce((a, e) => (e.at > a ? e.at : a), '')
  const recent = new Date(Date.parse(to) - (RECENT_DAYS - 1) * DAY).toISOString().slice(0, 10)
  const pairs = new Map()
  const area = (some) => {
    const sum = { events: some.length, players: 0, matches: 0, recent: 0, rows: new Map() }
    const row = (name) => sum.rows.get(name) ?? sum.rows.set(name, [0, 0, 0, 0, 0, 0, 0]).get(name)
    for (const e of some) {
      for (const [print, [n, won, top4]] of Object.entries(e.seats)) {
        const name = nameOf(print)
        if (!name) { unknown.add(print); continue }
        const r = row(name)
        r[0] += n
        r[4] += won
        r[5] += top4
        sum.players += n
        if (e.at >= recent) { r[6] += n; sum.recent += n }
      }
      for (const [key, [a, b, d]] of Object.entries(e.pairs)) {
        const [x, y] = key.split('|').map(nameOf)
        if (!x || !y) continue
        sum.matches += a + b + d
        if (x === y) continue
        const [rx, ry] = [row(x), row(y)]
        rx[1] += a; rx[2] += b; rx[3] += d
        ry[1] += b; ry[2] += a; ry[3] += d
      }
    }
    return sum
  }
  const [de, eu] = [area(events.filter((e) => e.de)), area(events)]
  for (const e of events) for (const [key, [a, b, d]] of Object.entries(e.pairs)) {
    const [x, y] = key.split('|').map(nameOf)
    if (!x || !y || x === y) continue
    const p = pairs.get(`${x}|${y}`) ?? pairs.get(`${y}|${x}`)
    if (!p) pairs.set(`${x}|${y}`, { x, y, n: [a, b, d] })
    else for (const [i, n] of (p.x === x ? [a, b, d] : [b, a, d]).entries()) p.n[i] += n
  }
  const names = [...eu.rows].sort((a, b) => b[1][0] - a[1][0] || a[0].localeCompare(b[0])).map(([name]) => name)
  const at = new Map(names.map((name, i) => [name, i]))
  const rows = ({ rows, ...rest }) => ({ ...rest, rows: [...rows].map(([name, r]) => [at.get(name), ...r]).sort((a, b) => b[1] - a[1] || a[0] - b[0]) })
  return {
    unknown: [...unknown],
    body: {
      from: format.from, to, set: format.set, ban: format.ban, names, de: rows(de), eu: rows(eu),
      pairs: [...pairs.values()].map(({ x, y, n }) => [at.get(x), at.get(y), ...n]).sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    },
  }
}
