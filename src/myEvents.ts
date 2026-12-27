/** The events the user is signed up for. Riot's public search knows no players, so the app reads the player lists of
 *  the events in Germany and around the home place. It remembers every event's sign-up counts and reads a list again
 *  only when they changed: about 100 searches each time, plus 700 lists the first time (Dec 2026). */
import { t, type Lang } from './i18n.ts'
import { EVENT_SEARCH_MAX_KM, GERMANY_CIRCLES, eventPlayersFrom, geocodeQuery, isGermanEvent, rbEvents, type EventEdge, type EventPlayer } from './stores.ts'

/** Riot ID, and the Riot player id once it is known (a changed name still matches). */
export type Me = { id: string | null; name: string; tag: string }

export type MyEvent = {
  id: string
  name: string
  store: string
  city: string
  address: string
  startsAt: string
  registered: number
  capacity: number | null
  /** place in line on the waitlist, null when registered */
  waitlist: number | null
  checkedIn: boolean
}

/** `rb.official.upcoming.v1`, a cache (never in a backup). `who` / `home`: what it was searched for, `at`: when that
 *  search was complete, 0 while none was. `player` is the Riot player id, `seen` holds the sign-up counts of every
 *  event whose list was read. */
export type MyEventsFile = {
  at: number
  who: string
  home: string
  lat: number
  lng: number
  player?: string
  seen: Record<string, string>
  items: MyEvent[]
}
export type MyEventsState = 'idle' | 'busy' | 'error' | 'noplace'

/** The home place does not exist, so there is nothing to search around. */
export class PlaceNotFound extends Error {}

/** How far ahead the search looks. */
export const DAYS_AHEAD = 45
const HOUR = 3600000
/** Riot has no real end time: an event its store never closes counts as over this long after its start. */
const OVER_AFTER = 8 * HOUR
/** 50 events a page. shortcut: later events than the first 1000 of a circle are left out, raise it when an area gets that dense. */
const MAX_PAGES = 20
/** Player lists at the same time, and how often each of them may ask: 20 requests a second at most. */
const AT_ONCE = 4
const PACE_MS = 200
/** This many player lists in a row without an answer: the platform is gone, stop asking. */
const MAX_FAILS = 5

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null)
const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
const same = (a: unknown, b: string) => typeof a === 'string' && a.trim().toLowerCase() === b.trim().toLowerCase()

export const riotKey = (p: { name: string; tag: string }) => `${p.name}#${p.tag}`.toLowerCase()
export const isOver = (e: MyEvent, now = Date.now()) => Date.parse(e.startsAt) + OVER_AFTER <= now

type Tournament = NonNullable<NonNullable<EventEdge['node']>['tournament']>
type RawPlayer = { id?: string | null; displayName?: string | null; tagLine?: string | null } | null | undefined
type Registrant = {
  status?: string
  checkedIn?: boolean | null
  waitlistPosition?: number | null
  acceptedTermsAt?: string | null
  player?: RawPlayer
  team?: { players?: RawPlayer[] | null } | null
} | null
type RawEvent = Tournament & {
  status?: string
  description?: string | null
  entryFee?: { minorUnits?: number | null; currency?: string | null } | null
  tournamentRegistrants?: Registrant[] | null
}
type RawConfig = {
  deckSubmissionPolicy?: string
  deckSubmissionDueAt?: string | null
  format?: string | null
  matchFormat?: string | null
  playerFormat?: string | null
  roundCount?: number | null
  finalBracketStage?: { participantCount?: number | null } | null
}

/** What an event says about itself; everything Riot leaves out is null. */
export type EventInfo = {
  deckListDue: string | null
  /** "Constructed, Bo3" */
  format: string | null
  team: boolean
  rounds: number | null
  topCut: number | null
  fee: number | null
  currency: string | null
  about: string | null
}

function eventInfo(ev: RawEvent): EventInfo {
  const c = (ev.config ?? {}) as RawConfig
  const words = [str(c.format), str(c.matchFormat)].filter((x): x is string => !!x).map((x) => x[0] + x.slice(1).toLowerCase().replace(/_/g, ' '))
  const due = str(c.deckSubmissionDueAt)
  return {
    deckListDue: c.deckSubmissionPolicy === 'REQUIRED' && due && !Number.isNaN(Date.parse(due)) ? due : null,
    format: words.join(', ') || null,
    team: c.playerFormat === 'TWO_V_TWO',
    rounds: num(c.roundCount),
    topCut: num(c.finalBracketStage?.participantCount),
    fee: num(ev.entryFee?.minorUnits),
    currency: str(ev.entryFee?.currency),
    about: str(ev.description),
  }
}

const rawEvent = (data: unknown) => (data as { competeTournaments?: RawEvent[] | null } | null)?.competeTournaments?.[0]

/** The user's entry in one event's answer, as a player or as part of a 2v2 team; null when they are not (or no
 *  longer) on its list. `known` fills in what the answer does not say, like the store. */
export function myEntry(data: unknown, who: Me, known: MyEvent): { event: MyEvent; player: string | null; over: boolean } | null {
  const ev = rawEvent(data)
  const regs = list(ev?.tournamentRegistrants)
  const isMe = (p: RawPlayer) => (who.id && p?.id ? p.id === who.id : same(p?.displayName, who.name) && same(p?.tagLine, who.tag))
  // Whoever signed off stays in Riot's list with another status.
  const meIn = (r: Registrant) => (r?.status === 'REGISTERED' || r?.status === 'WAITLISTED' ? [r.player, ...list(r.team?.players)].find(isMe) : undefined)
  const mine = regs.find(meIn)
  if (!ev || !mine) return null
  const line = regs.filter((r) => r?.status === 'WAITLISTED').sort((a, b) =>
    (a!.waitlistPosition ?? Infinity) - (b!.waitlistPosition ?? Infinity) || String(a!.acceptedTermsAt).localeCompare(String(b!.acceptedTermsAt)))
  return {
    player: meIn(mine)?.id ?? null,
    over: ev.status === 'COMPLETED',
    event: {
      ...known,
      name: str(ev.name) ?? known.name,
      startsAt: Number.isNaN(Date.parse(ev.startsAt ?? '')) ? known.startsAt : ev.startsAt!,
      city: str(ev.tournamentLocation?.city) ?? known.city,
      address: str(ev.tournamentLocation?.formattedAddress) ?? known.address,
      capacity: num(ev.config?.participantCapacity) ?? known.capacity,
      registered: regs.filter((r) => r?.status === 'REGISTERED').length,
      waitlist: mine.status === 'WAITLISTED' ? line.indexOf(mine) + 1 : null,
      checkedIn: mine.checkedIn === true,
    },
  }
}

/** One event's answer, null when the event is gone: Riot answers "404 Not Found" for the ones it deleted. */
const askEvent = (id: string, ask: typeof rbEvents) => ask({ op: 'event', id }).catch((e) => {
  if (/404 Not Found/.test(String(e))) return null
  throw e
})

/** One event right now: everybody on its list and the user's own entry (null: not signed up any more). Null when
 *  the event is gone. */
export async function readEvent(who: Me, known: MyEvent, ask: typeof rbEvents = rbEvents): Promise<{ mine: MyEvent | null; players: EventPlayer[]; info: EventInfo } | null> {
  const data = await askEvent(known.id, ask)
  const ev = rawEvent(data)
  return ev ? { mine: myEntry(data, who, known)?.event ?? null, players: eventPlayersFrom(data), info: eventInfo(ev) } : null
}

/** An event of the search; `counts` is empty while nobody signed up. */
type Listed = { event: MyEvent; counts: string; again?: boolean }

/** Upcoming events in Germany and within 160 km of `home` that have the user on their list. Reads the lists of events whose sign-up
 *  counts changed since `prev` (`all`: every list); events already found are always read again until they are over.
 *  `onProgress` gets the file so far when an event was found and now and then in between, so a search that was cut
 *  off goes on where it stopped; returning false stops the search. Throws when the place or Riot's platform is not
 *  there. A single event that fails keeps its old entry. */
export async function loadMyEvents(
  who: Me,
  home: string,
  prev: MyEventsFile | null,
  all = false,
  onProgress: (soFar: MyEventsFile | null) => boolean | void = () => {},
  ask: typeof rbEvents = rbEvents,
  locate: typeof geocodeQuery = geocodeQuery,
): Promise<MyEventsFile> {
  const key = riotKey(who)
  const old = prev?.who === key ? prev : null
  const place = prev?.home === home ? prev : await locate(home)
  if (!place) throw new PlaceNotFound(home)
  // About 10 km are enough for a circle of 160: a home place can be a full address, and that is nobody's business.
  const [lat, lng] = [place.lat, place.lng].map((x) => Math.round(x * 10) / 10)
  const now = Date.now()
  const before = old?.home === home ? old.at : 0
  const items = new Map(list(old?.items).filter((e) => !isOver(e, now)).map((e) => [e.id, e]))
  // Lists that were only searched by name say nothing about a player whose id is known now.
  const seen: Record<string, string> = who.id && who.id !== old?.player ? {} : { ...old?.seen }
  let player = who.id ?? old?.player
  const file = (at: number): MyEventsFile => ({
    at, who: key, home, lat, lng, ...(player ? { player } : {}), seen: { ...seen },
    items: [...items.values()].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt)),
  })
  let going = true
  let error: unknown

  const listed = new Map<string, Listed>()
  /** All pages of one circle. Around home every event counts, elsewhere only the German ones. */
  const searchCircle = async (c: { lat: number; lng: number }, atHome: boolean) => {
    let after: string | undefined
    for (let page = 0, more = true; more && going && page < MAX_PAGES; page++) {
      try {
        const data = (await ask({ op: 'search', lat: c.lat, lng: c.lng, distanceMeters: EVENT_SEARCH_MAX_KM * 1000, after })) as {
          competeTournamentSearch?: { edges?: EventEdge[]; pageInfo?: { endCursor?: string | null; hasNextPage?: boolean } }
        }
        const found = data?.competeTournamentSearch
        const end = found?.pageInfo?.hasNextPage ? found.pageInfo.endCursor : null
        more = !!end && end !== after
        after = end ?? undefined
        for (const e of list(found?.edges)) {
          const tr = e.node?.tournament
          const start = Date.parse(tr?.startsAt ?? '')
          if (!tr?.id || Number.isNaN(start)) continue
          // Sorted by start time: from here on everything is too far away.
          if (start > now + DAYS_AHEAD * 24 * HOUR) { more = false; break }
          if (!atHome && !isGermanEvent(tr.tournamentLocation)) continue
          listed.set(tr.id, {
            counts: list(tr.registrantCounts).filter((c) => c.count).map((c) => `${c.status} ${c.count}`).sort().join(),
            event: {
              id: tr.id, name: str(tr.name) ?? 'Riftbound Event', store: str(e.node?.organizer?.name) ?? '', startsAt: tr.startsAt!,
              city: str(tr.tournamentLocation?.city) ?? '', address: str(tr.tournamentLocation?.formattedAddress) ?? '',
              registered: 0, capacity: num(tr.config?.participantCapacity), waitlist: null, checkedIn: false,
            },
          })
        }
      } catch (e) {
        if (atHome && !page) throw e
        // Events are missing: go through the ones there are, then say so.
        error = e
        more = false
      }
      if (onProgress(null) === false) going = false
    }
  }
  // Home first: when Riot is not there, that one request says so.
  await searchCircle({ lat, lng }, true)
  const circles = [...GERMANY_CIRCLES]
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let c = circles.shift(); c && going; c = circles.shift()) await searchCircle(c, false)
  }))

  // Events already found come first, then the lists that changed, soonest event first.
  // shortcut: one signs off, the user signs up, same counts: only `all` finds that, until the counts change again.
  const changed = [...listed.values()].filter(({ event, counts }) => counts && !items.has(event.id) && (all || seen[event.id] !== counts))
    .sort((a, b) => Date.parse(a.event.startsAt) - Date.parse(b.event.startsAt))
  const todo: Listed[] = [...[...items.values()].map((event) => listed.get(event.id) ?? { event, counts: '' }), ...changed]
  let next = 0
  let read = 0
  let fails = 0
  let failure: unknown
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (going && next < todo.length) {
      const job = todo[next++]
      const { event, counts } = job
      const pace = new Promise((r) => setTimeout(r, PACE_MS))
      let hit = false
      try {
        const data = await askEvent(event.id, ask)
        fails = 0
        const mine = myEntry(data, { ...who, id: player ?? null }, event)
        hit = !!mine || items.has(event.id)
        if (mine && !mine.over) items.set(event.id, mine.event)
        else items.delete(event.id)
        player = mine?.player ?? player
        if (counts) seen[event.id] = counts
      } catch (e) {
        failure = e
        if (++fails >= MAX_FAILS) { next = todo.length; error ??= e }
        else if (!job.again) todo.push({ ...job, again: true })
      }
      if (going && onProgress(hit || ++read % 50 === 0 ? file(before) : null) === false) going = false
      await pace
    }
  }))
  // Not one new list came through: that is no answer, and not "signed up for nothing".
  if (changed.length && fails === todo.length) error ??= failure
  if (error) {
    if (going) onProgress(file(before))
    throw error
  }
  for (const id of Object.keys(seen)) if (!listed.has(id)) delete seen[id]
  return file(going ? Date.now() : before)
}

/** "heute", "morgen", "in 5 Tagen" by the calendar of this PC, "läuft" from the start on. */
export function countdown(lang: Lang, startsAt: string, now = Date.now()) {
  const at = Date.parse(startsAt)
  if (at <= now) return t(lang, 'roadmap.running')
  const noon = (ms: number) => new Date(ms).setHours(12, 0, 0, 0)
  // Rounded: noon to noon is 23 or 25 hours when the clocks change in between.
  const n = Math.round((noon(at) - noon(now)) / (24 * HOUR))
  return t(lang, n === 0 ? 'roadmap.today' : n === 1 ? 'roadmap.tomorrow' : 'roadmap.inDays', { n })
}

/** A calendar line holds at most 75 bytes, a longer one goes on after a line break and a space. */
function fold(line: string) {
  const bytes = new TextEncoder()
  let out = ''
  let size = 0
  for (const ch of line) {
    const n = bytes.encode(ch).length
    if (size + n > 75) { out += '\r\n '; size = 1 }
    out += ch
    size += n
  }
  return out
}

/** The event as a calendar file (RFC 5545), three hours long: Riot only says when it starts. Nothing about the user. */
export function eventIcs(e: MyEvent, url: string, now = Date.now()) {
  const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '')
  const text = (s: string) => s.replace(/\p{Cc}+/gu, ' ').replace(/[\\;,]/g, '\\$&')
  const start = Date.parse(e.startsAt)
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Deakrix Riftbound Tracker//EN',
    'BEGIN:VEVENT',
    `UID:${e.id}@deakrix-riftbound-tracker`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(start)}`,
    `DTEND:${utc(start + 3 * HOUR)}`,
    `SUMMARY:${text(e.name)}`,
    `LOCATION:${text([e.store, e.address || e.city].filter(Boolean).join(', '))}`,
    `URL:${url}`,
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(fold).join('\r\n')
}

/** Drops anything malformed from the stored file. */
export function cleanMyEvents(raw: unknown): MyEventsFile | null {
  const f = raw as Partial<MyEventsFile> | null
  const at = num(f?.at)
  const lat = num(f?.lat)
  const lng = num(f?.lng)
  if (!f || at == null || lat == null || lng == null || !str(f.who) || !str(f.home) || !Array.isArray(f.items)) return null
  return {
    // A time in the future (the clock of this PC was wrong) would keep the search from running for good.
    at: at <= Date.now() ? at : 0,
    who: f.who!, home: f.home!, lat, lng,
    ...(str(f.player) ? { player: f.player } : {}),
    seen: Object.fromEntries(Object.entries(f.seen ?? {}).filter(([, v]) => typeof v === 'string')),
    items: f.items.flatMap((e: Partial<MyEvent> | null) => (!str(e?.id) || Number.isNaN(Date.parse(String(e!.startsAt))) ? [] : [{
      id: e!.id!, name: str(e!.name) ?? 'Riftbound Event', store: str(e!.store) ?? '', city: str(e!.city) ?? '', address: str(e!.address) ?? '',
      startsAt: String(e!.startsAt), registered: num(e!.registered) ?? 0, capacity: num(e!.capacity), waitlist: num(e!.waitlist), checkedIn: e!.checkedIn === true,
    }])),
  }
}
