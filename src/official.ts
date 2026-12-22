/** The player's official matches, straight from Riot's event platform (events.playriftbound.com). Riot shows
 *  a player's own history only after a login, but the public query of a single event returns every pairing
 *  with its games and the standings. So the app goes through the past events around a place, keeps those the
 *  player took part in, and later only looks at new ones. No Legends: Riot leaves them empty. */
import { rbEvents, type EventEdge } from './stores.ts'

/** Where to look for events. The search answers at most 160 km around a point. */
export type OfficialArea = { label: string; lat: number; lng: number; km: number }
export const AREA_KM = [25, 50, 100, 160] as const

/** Riot ID ("Name#TAG") and the area whose events are searched (`rb.player.v2`). */
export type OfficialPlayer = { name: string; tag: string; area: OfficialArea }

/** One match with its games won : lost. A match without a clear game score counts 1:0, 0:1 or 0:0. */
export type OfficialMatch = { id: string; at: string; opp: string; won: number; lost: number; round: number; cut?: boolean }

/** One event with the player's matches in the order they were played; `rank` of `of` is the final place. */
export type OfficialEvent = { id: string; at: string; name: string; store: string; rank: number | null; of: number; matches: OfficialMatch[] }

/** What was found so far (`rb.official.v2`): it only grows, so a second area adds its events.
 *  `player` is the Riot player id once an event had them (a changed name still matches), `done` the events
 *  that need no second look, `area` the last area that was searched completely. */
export type OfficialFile = { player: string | null; at: number; area: string; done: string[]; events: OfficialEvent[] }

/** Riot's platform has no results before this day (the first pre-release events ran on it that weekend). */
export const RIOT_START = '2026-09-26T00:00:00.000Z'
const DAY = 86400000
/** An event still not finished after this many days never will be (stores that did not enter results). */
const GIVE_UP_DAYS = 14

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
const same = (a: unknown, b: string) => typeof a === 'string' && a.trim().toLowerCase() === b.toLowerCase()

/** "Le Viper#EUW" -> name and tag, null while the tag is missing. */
export function parseRiotId(raw: string): { name: string; tag: string } | null {
  const [name, tag, more] = raw.split('#').map((s) => s.trim())
  return name && tag && more === undefined ? { name: name.slice(0, 40), tag: tag.slice(0, 10) } : null
}

const areaKey = (a: OfficialArea) => `${a.lat.toFixed(3)},${a.lng.toFixed(3)},${a.km}`

type Outcome = { esportsTeamId?: string; outcome?: string }
type RawMatch = {
  esportsMatchId?: string
  teams?: { esportsTeamId?: string; players?: { id?: string; displayName?: string; tagLine?: string }[] | null }[] | null
  teamOutcomes?: Outcome[] | null
  games?: { teamOutcomes?: Outcome[] | null }[] | null
}
type RawRound = { matches?: RawMatch[] | null; endOfRoundStandings?: { rank?: number; esportsTeamId?: string }[] | null }
type RawEvent = {
  id?: string
  name?: string
  startsAt?: string
  status?: string
  stages?: { sections?: { type?: string; rounds?: RawRound[] | null }[] | null }[] | null
}

const rawEvent = (data: unknown) => (data as { competeTournaments?: RawEvent[] | null } | null)?.competeTournaments?.[0]

/** The player's part of one event, null when they did not play in it. Byes have no opponent and stay out. */
export function eventFrom(data: unknown, who: { id: string | null; name: string; tag: string }, store = ''): { player: string | null; event: OfficialEvent } | null {
  const ev = rawEvent(data)
  if (!ev?.id || !ev.startsAt || Number.isNaN(Date.parse(ev.startsAt))) return null
  const at = ev.startsAt
  const rounds = list(ev.stages).flatMap((s) => list(s.sections)).flatMap((s) => list(s.rounds).map((r) => ({ r, cut: s.type !== 'SWISS' })))
  const isMe = (p: { id?: string; displayName?: string; tagLine?: string }) => (who.id ? p.id === who.id : same(p.displayName, who.name) && same(p.tagLine, who.tag))
  let player: string | null = null
  let team: string | undefined
  const matches: OfficialMatch[] = []
  rounds.forEach(({ r, cut }, i) => {
    for (const m of list(r.matches)) {
      const mine = list(m.teams).find((x) => list(x.players).some(isMe))
      if (!mine) continue
      const outcomeOf = (o: Outcome[] | null | undefined) => list(o).find((x) => x.esportsTeamId === mine.esportsTeamId)?.outcome
      const result = outcomeOf(m.teamOutcomes)
      if (result !== 'WIN' && result !== 'LOSS' && result !== 'TIE') continue // not played yet
      player = list(mine.players).find(isMe)?.id ?? player
      team = mine.esportsTeamId
      const games = list(m.games).map((g) => outcomeOf(g.teamOutcomes))
      const score = [games.filter((x) => x === 'WIN').length, games.filter((x) => x === 'LOSS').length]
      const want = result === 'WIN' ? 1 : result === 'LOSS' ? -1 : 0
      const [won, lost] = Math.sign(score[0] - score[1]) === want ? score : [want > 0 ? 1 : 0, want < 0 ? 1 : 0]
      const opp = list(m.teams).filter((x) => x !== mine).flatMap((x) => list(x.players)).flatMap((p) => str(p.displayName) ?? []).join(' & ')
      matches.push({ id: m.esportsMatchId ?? `${ev.id}-${i}`, at, opp, won, lost, round: i + 1, ...(cut ? { cut } : {}) })
    }
  })
  if (!matches.length) return null
  // The last round with standings covers everybody, the Top Cut included.
  const table = list([...rounds].reverse().find(({ r }) => list(r.endOfRoundStandings).length)?.r.endOfRoundStandings)
  const rank = table.find((x) => x.esportsTeamId === team)?.rank
  return { player, event: { id: ev.id, at, name: str(ev.name) ?? '', store, rank: typeof rank === 'number' ? rank : null, of: table.length, matches } }
}

/** All matches, newest first (within an event the last round first), with the name of their event. */
export function allMatches(events: OfficialEvent[]) {
  return events.flatMap((e) => [...e.matches].reverse().map((m) => ({ ...m, event: e.name })))
}

/** Matches from before Riot's platform out of the history version 2.2 had loaded from eloshowdown.com
 *  (`rb.official.v1`): only who won, no event names. Taken when it is the same player name. */
export function oldEvents(player: unknown, file: unknown, name: string): OfficialEvent[] {
  if (!same((player as { name?: unknown } | null)?.name, name)) return []
  const byStart = new Map<string, OfficialMatch[]>()
  const raw = (file as { matches?: unknown } | null)?.matches
  // Stored newest first, kept here in the order they were played.
  for (const m of [...(Array.isArray(raw) ? raw : [])].reverse()) {
    if (typeof m?.at !== 'string' || !(Date.parse(m.at) < Date.parse(RIOT_START))) continue
    const l = byStart.get(m.at) ?? []
    l.push({ id: `elo:${m.id}`, at: m.at, opp: str(m.opp) ?? '', won: Number(m.won) || 0, lost: Number(m.lost) || 0, round: l.length + 1 })
    byStart.set(m.at, l)
  }
  return newestEvents([...byStart].map(([at, matches]) => ({ id: `elo:${at}`, at, name: '', store: '', rank: null, of: 0, matches })))
}

const newestEvents = (events: OfficialEvent[]) => events.sort((a, b) => Date.parse(b.at) - Date.parse(a.at))

type Found = { id: string; at: string; store: string }

/** Events in the area that started between `from` and now (the search lists them by start time). */
async function pastEvents(area: OfficialArea, from: string, ask: typeof rbEvents): Promise<Found[]> {
  const out: Found[] = []
  const now = Date.now()
  let after: string | undefined
  for (;;) {
    const data = (await ask({ op: 'search', lat: area.lat, lng: area.lng, distanceMeters: area.km * 1000, from, after })) as {
      competeTournamentSearch?: { edges?: EventEdge[]; pageInfo?: { endCursor?: string | null; hasNextPage?: boolean } }
    }
    const page = data?.competeTournamentSearch
    for (const e of page?.edges ?? []) {
      const tr = e.node?.tournament
      if (!tr?.id || !tr.startsAt) continue
      if (Date.parse(tr.startsAt) > now) return out
      out.push({ id: tr.id, at: tr.startsAt, store: e.node?.organizer?.name ?? '' })
    }
    const next = page?.pageInfo?.hasNextPage ? page.pageInfo.endCursor : null
    if (!next || next === after) return out
    after = next
  }
}

/** Adds the player's new events to `prev`. The first run in an area reads every past event there (about 25 a
 *  second), later runs only what is new. Throws when Riot's event platform is not reachable. */
export async function loadOfficial(
  player: OfficialPlayer,
  prev: OfficialFile | null,
  onProgress: (done: number, total: number) => void = () => {},
  ask: typeof rbEvents = rbEvents,
): Promise<OfficialFile> {
  const now = Date.now()
  const key = areaKey(player.area)
  const from = prev?.area === key ? new Date(prev.at - GIVE_UP_DAYS * DAY).toISOString() : RIOT_START
  const done = new Set(prev?.done)
  const events = new Map((prev?.events ?? []).map((e) => [e.id, e]))
  let id = prev?.player ?? null
  const todo = (await pastEvents(player.area, from, ask)).filter((e) => !done.has(e.id))
  let next = 0
  let read = 0
  let failed = 0
  let lastError: unknown
  onProgress(0, todo.length)
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < todo.length) {
      const e = todo[next++]
      try {
        const data = await ask({ op: 'event', id: e.id })
        const mine = eventFrom(data, { id, name: player.name, tag: player.tag }, e.store)
        if (mine) {
          id = mine.player ?? id
          events.set(e.id, mine.event)
        }
        if (rawEvent(data)?.status === 'COMPLETED' || Date.parse(e.at) < now - GIVE_UP_DAYS * DAY) done.add(e.id)
      } catch (err) {
        failed++
        lastError = err
      }
      onProgress(++read, todo.length)
    }
  }))
  if (failed && failed === todo.length) throw lastError
  // After a gap the next run goes through the whole area again (skipping what is done).
  return { player: id, at: now, area: failed ? '' : key, done: [...done], events: newestEvents([...events.values()]) }
}

/** Drops anything malformed from the stored file. */
export function cleanOfficial(raw: unknown): OfficialFile | null {
  const f = raw as Partial<OfficialFile> | null
  if (!f || typeof f.at !== 'number' || !Array.isArray(f.events)) return null
  return {
    player: str(f.player),
    at: f.at,
    area: str(f.area) ?? '',
    done: list(f.done).filter((x) => typeof x === 'string'),
    events: f.events.filter((e) => e && typeof e.id === 'string' && typeof e.at === 'string' && Array.isArray(e.matches)),
  }
}
