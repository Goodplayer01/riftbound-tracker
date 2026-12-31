/** The player's official matches, straight from Riot's event platform (events.playriftbound.com). Riot shows
 *  a player's own history only after a login, but the public query of a single event returns every pairing
 *  with its games and the standings. So the app goes through all past events in Germany once, keeps those the
 *  player took part in, and later only looks at new ones. Everybody's record is counted on the way
 *  (`playerRecords.ts`). */
import { countEvent, type Tally } from './playerRecords.ts'
import { EVENT_SEARCH_MAX_KM, GERMANY_CIRCLES, distanceKm, isGermanEvent, rbEvents, type EventEdge } from './stores.ts'

/** Riot ID, "Name#TAG" (`rb.player.v2`; version 2.3.0 also stored an area there, which is ignored). */
export type OfficialPlayer = { name: string; tag: string }

/** One match with its games won : lost. A match without a clear game score counts 1:0, 0:1 or 0:0. */
export type OfficialMatch = { id: string; at: string; opp: string; won: number; lost: number; round: number; cut?: boolean }

/** One event with the player's matches in the order they were played; `rank` of `of` is the final place. */
export type OfficialEvent = { id: string; at: string; name: string; store: string; rank: number | null; of: number; matches: OfficialMatch[] }

/** What was found so far (`rb.official.v2`). `player` is the Riot player id once an event had them (a changed
 *  name still matches) and `riotId` the ID as Riot spells it. `from` is where the next search starts, `done`
 *  the events after it that need no second look. `similar`: the same name with another tag, for a typo. */
export type OfficialFile = { player: string | null; riotId?: string; similar?: string; at: number; from: string; done: string[]; events: OfficialEvent[] }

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

type Outcome = { esportsTeamId?: string; outcome?: string }
type RawPlayer = { id?: string; displayName?: string; tagLine?: string }
type RawMatch = {
  esportsMatchId?: string
  teams?: { esportsTeamId?: string; players?: RawPlayer[] | null }[] | null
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

const riotIdOf = (p: RawPlayer | undefined) => (p?.displayName && p.tagLine ? `${p.displayName}#${p.tagLine}` : undefined)
const rawEvent = (data: unknown) => (data as { competeTournaments?: RawEvent[] | null } | null)?.competeTournaments?.[0]

/** The player's part of one event, null when they did not play in it. Byes have no opponent and stay out. */
export function eventFrom(data: unknown, who: { id: string | null; name: string; tag: string }, store = ''): { player: string | null; riotId?: string; event: OfficialEvent } | null {
  const ev = rawEvent(data)
  if (!ev?.id || !ev.startsAt || Number.isNaN(Date.parse(ev.startsAt))) return null
  const at = ev.startsAt
  const rounds = list(ev.stages).flatMap((s) => list(s.sections)).flatMap((s) => list(s.rounds).map((r) => ({ r, cut: s.type !== 'SWISS' })))
  const isMe = (p: RawPlayer) => (who.id ? p.id === who.id : same(p.displayName, who.name) && same(p.tagLine, who.tag))
  let me: RawPlayer | undefined
  let team: string | undefined
  const matches: OfficialMatch[] = []
  rounds.forEach(({ r, cut }, i) => {
    for (const m of list(r.matches)) {
      const mine = list(m.teams).find((x) => list(x.players).some(isMe))
      if (!mine) continue
      const outcomeOf = (o: Outcome[] | null | undefined) => list(o).find((x) => x.esportsTeamId === mine.esportsTeamId)?.outcome
      const result = outcomeOf(m.teamOutcomes)
      if (result !== 'WIN' && result !== 'LOSS' && result !== 'TIE') continue // not played yet
      me = list(mine.players).find(isMe)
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
  const riotId = riotIdOf(me)
  return { player: me?.id ?? null, ...(riotId ? { riotId } : {}), event: { id: ev.id, at, name: str(ev.name) ?? '', store, rank: typeof rank === 'number' ? rank : null, of: table.length, matches } }
}

/** A player of the event with this name but another tag: most likely a typo in the tag. */
export function similarId(data: unknown, name: string): string | undefined {
  const players = list(rawEvent(data)?.stages).flatMap((s) => list(s.sections)).flatMap((s) => list(s.rounds)).flatMap((r) => list(r.matches))
    .flatMap((m) => list(m.teams)).flatMap((x) => list(x.players))
  return riotIdOf(players.find((p) => same(p.displayName, name)))
}

/** All matches, newest first (within an event the last round first), with the name of their event. */
export function allMatches(events: OfficialEvent[]) {
  return events.flatMap((e) => [...e.matches].reverse().map((m) => ({ ...m, event: e.name })))
}

/** Every finish, the best first: the place, then the bigger field, then the newer event. */
export function finishes(events: OfficialEvent[]) {
  return events.filter((e) => e.rank != null && e.rank > 0 && e.rank <= e.of)
    .sort((a, b) => a.rank! - b.rank! || b.of - a.of || Date.parse(b.at) - Date.parse(a.at))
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

type Found = { id: string; at: string; store: string; lat: number | null; lng: number | null; again?: boolean }

/** Past German events since `from` that had at least two players, newest first. `gap`: a part of the country
 *  did not answer. Throws when no part did. */
async function pastEvents(from: string, ask: typeof rbEvents): Promise<{ found: Found[]; gap: boolean }> {
  const found = new Map<string, Found>()
  const now = Date.now()
  let next = 0
  let failed = 0
  let lastError: unknown
  await Promise.all(Array.from({ length: 5 }, async () => {
    while (next < GERMANY_CIRCLES.length) {
      const c = GERMANY_CIRCLES[next++]
      let after: string | undefined
      try {
        for (let more = true; more;) {
          const data = (await ask({ op: 'search', ...c, distanceMeters: EVENT_SEARCH_MAX_KM * 1000, from, after })) as {
            competeTournamentSearch?: { edges?: EventEdge[]; pageInfo?: { endCursor?: string | null; hasNextPage?: boolean } }
          }
          const page = data?.competeTournamentSearch
          const end = page?.pageInfo?.hasNextPage ? page.pageInfo.endCursor : null
          more = !!end && end !== after
          after = end ?? undefined
          for (const e of page?.edges ?? []) {
            const tr = e.node?.tournament
            if (!tr?.id || !tr.startsAt) continue
            // Sorted by start time: from here on everything is still to come.
            if (Date.parse(tr.startsAt) > now) { more = false; break }
            const players = list(tr.registrantCounts).reduce((s, r) => s + (r.status === 'REGISTERED' ? r.count || 0 : 0), 0)
            if (players < 2 || !isGermanEvent(tr.tournamentLocation)) continue
            found.set(tr.id, { id: tr.id, at: tr.startsAt, store: e.node?.organizer?.name ?? '', lat: tr.tournamentLocation?.latitude ?? null, lng: tr.tournamentLocation?.longitude ?? null })
          }
        }
      } catch (e) {
        failed++
        lastError = e
      }
    }
  }))
  if (failed === GERMANY_CIRCLES.length) throw lastError
  return { found: [...found.values()].sort((a, b) => Date.parse(b.at) - Date.parse(a.at)), gap: failed > 0 }
}

/** This many events in a row without an answer: the platform is gone, stop asking. */
const MAX_FAILS = 12

/** Riot still lists some events it has deleted: reading them always ends in this error, so they count as read. */
const isGone = (e: unknown) => /404 Not Found/.test(String(e))

/** Adds the player's new events to `prev`. The first run reads every past event in Germany (about 20 a second),
 *  later runs only what is new. `onProgress` also gets the file so far whenever an event was found and now and
 *  then in between, so a run that is cut off goes on where it stopped; returning false stops the run.
 *  `tally` counts the same events for every player and is changed in place; a new one takes all events once more.
 *  Throws when Riot's event platform is not reachable. */
export async function loadOfficial(
  player: OfficialPlayer,
  prev: OfficialFile | null,
  onProgress: (done: number, total: number, soFar: OfficialFile | null) => boolean | void = () => {},
  ask: typeof rbEvents = rbEvents,
  tally?: Tally,
): Promise<OfficialFile> {
  const now = Date.now()
  const giveUp = now - GIVE_UP_DAYS * DAY
  const from = prev?.from ?? RIOT_START
  const { found, gap } = await pastEvents(tally && tally.from < from ? tally.from : from, ask)
  const done = new Set(prev?.done)
  const events = new Map((prev?.events ?? []).map((e) => [e.id, e]))
  let id = prev?.player ?? null
  let riotId = prev?.riotId
  let similar = prev?.similar
  const file = (at: number, start: string, ids: string[]): OfficialFile => ({
    player: id, ...(riotId ? { riotId } : {}), ...(similar && !id ? { similar } : {}), at, from: start, done: ids, events: newestEvents([...events.values()]),
  })
  const uncounted = (e: Found) => !!tally && e.at >= tally.from && !tally.done.has(e.id)
  const todo = found.filter((e) => (e.at >= from && !done.has(e.id)) || uncounted(e))
  let stopped = false
  const total = todo.length
  const failed: Found[] = []
  let next = 0
  let read = 0
  let inARow = 0
  let near = events.size > 0
  onProgress(0, total, null)
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (next < todo.length) {
      const e = todo[next++]
      let hit = false
      try {
        const data = await ask({ op: 'event', id: e.id }).catch((err) => { if (isGone(err)) return null; throw err })
        inARow = 0
        const mine = eventFrom(data, { id, name: player.name, tag: player.tag }, e.store)
        if (mine) {
          hit = true
          id = mine.player ?? id
          riotId = mine.riotId ?? riotId
          events.set(e.id, mine.event)
          // Most people play close to home: go on around the first hit, so the history fills up fast.
          if (!near && e.lat != null && e.lng != null) {
            near = true
            const far = (x: Found) => (x.lat == null || x.lng == null ? Infinity : distanceKm(e.lat!, e.lng!, x.lat, x.lng))
            todo.push(...todo.splice(next).map((x) => ({ x, km: far(x) })).sort((a, b) => a.km - b.km).map(({ x }) => x))
          }
        } else if (!id && !similar) {
          similar = similarId(data, player.name)
          hit = !!similar
        }
        if (rawEvent(data)?.status === 'COMPLETED' || Date.parse(e.at) < giveUp) {
          done.add(e.id)
          if (uncounted(e)) { countEvent(tally!, data); tally!.done.add(e.id) }
        }
      } catch (err) {
        if (++inARow >= MAX_FAILS) { next = todo.length; throw err }
        if (!e.again) { todo.push({ ...e, again: true }); continue }
        failed.push(e)
      }
      read++
      if (onProgress(read, total, hit || read % 200 === 0 ? file(0, from, [...done]) : null) === false) { stopped = true; next = todo.length }
    }
  }))
  // What the next search has to cover: the last days, and further back only for events that did not answer.
  const start = gap ? from : new Date(Math.min(giveUp, ...failed.map((e) => Date.parse(e.at)))).toISOString()
  const old = new Set(found.filter((e) => e.at < start).map((e) => e.id))
  if (tally && tally.from < start && !stopped && !gap) {
    tally.from = start
    tally.done = new Set(found.filter((e) => tally.done.has(e.id) && !old.has(e.id)).map((e) => e.id))
  }
  return file(now, start, gap ? [...done] : found.filter((e) => done.has(e.id) && !old.has(e.id)).map((e) => e.id))
}

/** Drops anything malformed from the stored file. */
export function cleanOfficial(raw: unknown): OfficialFile | null {
  const f = raw as Partial<OfficialFile> | null
  if (!f || typeof f.at !== 'number' || !Array.isArray(f.events)) return null
  return {
    player: str(f.player),
    ...(str(f.riotId) ? { riotId: str(f.riotId)! } : {}),
    ...(str(f.similar) ? { similar: str(f.similar)! } : {}),
    // Files of 2.3.0 covered one area: go through the country once, right away. Their `done` events are skipped.
    at: typeof f.from === 'string' ? f.at : 0,
    from: typeof f.from === 'string' && !Number.isNaN(Date.parse(f.from)) ? f.from : RIOT_START,
    done: list(f.done).filter((x) => typeof x === 'string'),
    events: f.events.filter((e) => e && typeof e.id === 'string' && typeof e.at === 'string' && Array.isArray(e.matches)),
  }
}
