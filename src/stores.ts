/** Riftbound stores near a place, from Riot's official event search on playriftbound.com/events
 *  (every store that runs upcoming events, with its events and contact details). It is the only
 *  source: the old UVS retailer list reached end of life. Each event's registered players come from
 *  the same API (the public event page). */

export const STORE_LOCATOR_URL = 'https://playriftbound.com/de-DE/events/'

/** Entry fee as text, or null when the event is free (no fee, or 0). Uses the currency's own number of
 *  decimals (JPY has none); an unknown currency code never throws, it falls back to "12.50 XYZ". */
export function formatEntryFee(feeMinor: number | null, currency: string | null, locale: string): string | null {
  if (feeMinor == null || feeMinor <= 0) return null
  if (!currency) return (feeMinor / 100).toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  try {
    const nf = new Intl.NumberFormat(locale, { style: 'currency', currency })
    return nf.format(feeMinor / 10 ** (nf.resolvedOptions().maximumFractionDigits ?? 2))
  } catch {
    return `${(feeMinor / 100).toFixed(2)} ${currency}`
  }
}

/** Link to one event on the official events page. */
export function eventUrl(id: string, lang: 'de' | 'en') {
  return `https://playriftbound.com/${lang === 'de' ? 'de-DE' : 'en-US'}/events/${encodeURIComponent(id)}`
}
const NOMINATIM = 'https://nominatim.openstreetmap.org/search'

/** UI / filter radius limits (km). */
export const STORE_RADIUS_KM_MIN = 1
export const STORE_RADIUS_KM_MAX = 250
export const STORE_RADIUS_KM_DEFAULT = 50

export type GeoPoint = { lat: number; lng: number; label: string }

export type StoreHit = {
  id: string
  name: string
  address: string
  city: string
  website: string | null
  phone: string | null
  email: string | null
  lat: number | null
  lng: number | null
  distanceKm: number | null
  /** Upcoming events of this store, soonest first. */
  events: StoreEvent[]
}

/** One upcoming event from the official event search. */
export type StoreEvent = {
  id: string
  name: string
  startsAt: string
  /** e.g. NEXUS_NIGHT, SUMMONER_SKIRMISH */
  type: string | null
  /** Entry fee in the smallest unit (cents), null when free or unknown. */
  feeMinor: number | null
  currency: string | null
  registered: number
  capacity: number | null
}

async function fetchJson(url: string): Promise<unknown> {
  if (typeof window !== 'undefined' && window.riftbound?.fetchJson) {
    const res = await window.riftbound.fetchJson(url)
    if (!res.ok) throw new Error(res.error || 'fetch failed')
    return res.data
  }
  const r = await fetch(url, { headers: { Accept: 'application/json' } })
  if (!r.ok) throw new Error(`HTTP ${r.status}`)
  return r.json()
}

export async function geocodeQuery(query: string, countryBias = 'de'): Promise<GeoPoint | null> {
  const q = query.trim()
  if (!q) return null
  const params = new URLSearchParams({
    q,
    format: 'json',
    limit: '1',
    addressdetails: '0',
  })
  if (countryBias) params.set('countrycodes', countryBias)
  const data = (await fetchJson(`${NOMINATIM}?${params}`)) as Array<{
    lat: string
    lon: string
    display_name: string
  }>
  if (!Array.isArray(data) || !data.length) return null
  const hit = data[0]
  return {
    lat: Number(hit.lat),
    lng: Number(hit.lon),
    label: hit.display_name,
  }
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number) {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

export function clampStoreRadiusKm(km: number) {
  if (!Number.isFinite(km)) return STORE_RADIUS_KM_DEFAULT
  return Math.min(STORE_RADIUS_KM_MAX, Math.max(STORE_RADIUS_KM_MIN, Math.round(km)))
}

function textOrNull(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return s || null
}

type Place = { lat: number; lng: number }
const kmFrom = (from: Place | null, lat: number | null, lng: number | null) => (from && lat != null && lng != null ? distanceKm(from.lat, from.lng, lat, lng) : null)
/** Stores by distance, without a place to measure from by their next event. */
export const nearestFirst = (a: StoreHit, b: StoreHit) => (a.distanceKm ?? 1e9) - (b.distanceKm ?? 1e9) || a.events[0].startsAt.localeCompare(b.events[0].startsAt)

// ---- Official event search (playriftbound.com/events) ----

type EventLocation = { city?: string | null; formattedAddress?: string | null; latitude?: number | null; longitude?: number | null }
/** One edge of competeTournamentSearch, only the fields used here. */
export type EventEdge = {
  node?: {
    organizer?: { id?: string; name?: string } | null
    tournament?: {
      id?: string
      name?: string
      startsAt?: string
      tournamentLocation?: EventLocation | null
      entryFee?: { currency?: string; minorUnits?: number } | null
      registrantCounts?: { status?: string; count?: number }[] | null
      config?: { tournamentType?: string; participantCapacity?: number } | null
    } | null
  } | null
}

/** Groups event search results into one store per organizer, nearest to `from` first, events soonest first. */
export function eventsToStores(edges: EventEdge[], from: Place | null): StoreHit[] {
  const byOrg = new Map<string, StoreHit>()
  for (const e of edges) {
    const org = e.node?.organizer
    const tr = e.node?.tournament
    if (!org?.id || !tr?.id) continue
    const loc = tr.tournamentLocation || {}
    let hit = byOrg.get(org.id)
    if (!hit) {
      const lat = typeof loc.latitude === 'number' ? loc.latitude : null
      const lng = typeof loc.longitude === 'number' ? loc.longitude : null
      hit = {
        id: org.id,
        name: org.name || 'Store',
        address: loc.formattedAddress || '',
        city: loc.city || '',
        website: null,
        phone: null,
        email: null,
        lat,
        lng,
        distanceKm: kmFrom(from, lat, lng),
        events: [],
      }
      byOrg.set(org.id, hit)
    }
    if (hit.events.some((x) => x.id === tr.id)) continue
    hit.events.push({
      id: tr.id,
      name: tr.name || '',
      startsAt: tr.startsAt || '',
      type: tr.config?.tournamentType || null,
      feeMinor: tr.entryFee?.minorUnits ?? null,
      currency: tr.entryFee?.currency ?? null,
      registered: (tr.registrantCounts || []).filter((r) => r.status === 'REGISTERED').reduce((s, r) => s + (r.count || 0), 0),
      capacity: tr.config?.participantCapacity ?? null,
    })
  }
  const out = [...byOrg.values()]
  for (const h of out) h.events.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  return out.sort(nearestFirst)
}

/** Riot's event search could not be reached at all (offline, blocked by a DNS filter, query ids changed). */
export class EventSearchError extends Error {}

/** One request to Riot's event platform through the main process. */
export async function rbEvents(req: Parameters<NonNullable<Window['riftbound']>['rbEvents']>[0]): Promise<unknown> {
  const api = typeof window !== 'undefined' ? window.riftbound?.rbEvents : undefined
  if (!api) throw new EventSearchError('event search needs the desktop app')
  const res = await api(req)
  if (!res.ok) throw new EventSearchError(res.error || 'event search failed')
  return res.data
}

/** Result of a store search. `truncated`: not every event could be loaded (page cap or a later page
 *  failed), so stores may be missing. `full`: the same stores a moment later, with their contact details. */
export type StoreSearch = { hits: StoreHit[]; truncated: boolean; full: Promise<StoreHit[]> }
/** Hears of the stores found so far while a search is still running. */
type OnSome = (hits: StoreHit[]) => void

/** Event search pages within the radius (50 events a page, at most `maxPages`), each handed over as it comes in.
 *  Only a failing first page throws. Says whether events are missing: a later page failed, or there are more. */
async function searchEvents(lat: number, lng: number, radiusKm: number, maxPages: number, onPage: (edges: EventEdge[]) => void): Promise<boolean> {
  let after: string | undefined
  for (let page = 0; page < maxPages; page++) {
    let data: { competeTournamentSearch?: { edges?: EventEdge[]; pageInfo?: { endCursor?: string | null; hasNextPage?: boolean } } }
    try {
      data = (await rbEvents({ op: 'search', lat, lng, distanceMeters: radiusKm * 1000, after })) as typeof data
    } catch (e) {
      if (page === 0) throw e
      return true
    }
    const conn = data?.competeTournamentSearch
    onPage(conn?.edges || [])
    if (!conn?.pageInfo?.hasNextPage || !conn.pageInfo.endCursor) return false
    after = conn.pageInfo.endCursor
  }
  return true
}

type OrganizerContact = { email: string | null; website: string | null; phone: string | null; address: string | null; lat: number | null; lng: number | null }
/** Organizer profiles hardly change: one lookup per store and app session. */
const contactCache = new Map<string, OrganizerContact>()

async function loadContact(id: string) {
  const d = (await rbEvents({ op: 'organizer', id })) as {
    organizerSummary?: {
      email?: string | null
      website?: string | null
      phone?: { countryDialingCode?: string; number?: string } | null
      physicalAddress?: EventLocation | null
    } | null
  }
  const o = d?.organizerSummary
  const a = o?.physicalAddress
  contactCache.set(id, {
    email: textOrNull(o?.email),
    website: textOrNull(o?.website),
    phone: o?.phone?.number ? `${o.phone.countryDialingCode || ''} ${o.phone.number}`.trim() : null,
    address: textOrNull(a?.formattedAddress),
    lat: typeof a?.latitude === 'number' ? a.latitude : null,
    lng: typeof a?.longitude === 'number' ? a.longitude : null,
  })
}

/** A store farther away from its event than this has gone elsewhere with it. */
const AWAY_KM = 30
/** Contact details and the store's own address and position instead of the first event's venue, as far as its profile is
 *  known by now. Whoever holds an event in another town stays where that is: a Leipzig store's tournament in Berlin. */
function withContacts(hits: StoreHit[], from: Place | null): StoreHit[] {
  return hits.map((h) => {
    const c = contactCache.get(h.id)
    if (!c) return h
    const found = { ...h, email: c.email, website: c.website, phone: c.phone }
    if (c.lat == null || c.lng == null) return { ...found, address: h.address || c.address || '' }
    if ((kmFrom({ lat: c.lat, lng: c.lng }, h.lat, h.lng) ?? 0) > AWAY_KM) return found
    return { ...found, address: c.address || h.address, lat: c.lat, lng: c.lng, distanceKm: kmFrom(from, c.lat, c.lng) }
  }).sort(nearestFirst)
}

/** The same once every profile is loaded. A store whose profile does not load keeps what its events say. */
async function loadContacts(hits: StoreHit[], from: Place | null): Promise<StoreHit[]> {
  const open = hits.filter((h) => !contactCache.has(h.id))
  await Promise.all(Array.from({ length: Math.min(4, open.length) }, async () => {
    for (let h = open.shift(); h; h = open.shift()) await loadContact(h.id).catch(() => {})
  }))
  return withContacts(hits, from)
}

/** Event search page cap per circle: 50 events a page, so up to 1000 events in one circle. */
const MAX_PAGES = 20

/** The event search answers at most ~160 km (100 miles) around a point, a larger distance returns the
 *  same events. Bigger areas are covered by several circles of this size. */
export const EVENT_SEARCH_MAX_KM = 160

function offsetPoint(lat: number, lng: number, northKm: number, eastKm: number) {
  return { lat: lat + northKm / 111.32, lng: lng + eastKm / (111.32 * Math.cos((lat * Math.PI) / 180)) }
}

/** Search circles for a radius around a point: one circle up to 160 km, else a 3×3 grid 180 km apart,
 *  so every spot within 250 km is inside a circle. */
export function searchCircles(lat: number, lng: number, radiusKm: number) {
  if (radiusKm <= EVENT_SEARCH_MAX_KM) return [{ lat, lng }]
  const out: { lat: number; lng: number }[] = []
  for (const n of [-180, 0, 180]) for (const e of [-180, 0, 180]) out.push(offsetPoint(lat, lng, n, e))
  return out
}

/** 5×4 grid over Germany, about 180 km apart: every German spot is within ~130 km of a circle center. */
export const GERMANY_CIRCLES = [47.8, 49.4, 51.0, 52.6, 54.2].flatMap((lat) => [6.8, 9.4, 12.0, 14.6].map((lng) => ({ lat, lng })))

/** Runs the event search for each circle (3 at a time), events once each even where circles overlap.
 *  Only throws when no circle answers at all; a failing circle marks the result as truncated. */
async function searchStores(circles: Place[], radiusKm: number, from: Place | null, wanted: (e: EventEdge) => boolean, onSome?: OnSome): Promise<StoreSearch> {
  const seen = new Set<string>()
  const edges: EventEdge[] = []
  let truncated = false
  let answered = 0
  let lastError: unknown
  let cursor = 0
  const workers = Array.from({ length: Math.min(3, circles.length) }, async () => {
    while (cursor < circles.length) {
      const c = circles[cursor++]
      try {
        const cut = await searchEvents(c.lat, c.lng, Math.min(radiusKm, EVENT_SEARCH_MAX_KM), MAX_PAGES, (page) => {
          const before = edges.length
          for (const e of page) {
            const id = e.node?.tournament?.id
            if (!id || seen.has(id) || !wanted(e)) continue
            seen.add(id)
            edges.push(e)
          }
          if (edges.length > before) onSome?.(withContacts(eventsToStores(edges, from), from))
        })
        answered++
        truncated ||= cut
      } catch (e) {
        lastError = e
        truncated = true
      }
    }
  })
  await Promise.all(workers)
  if (!answered) throw lastError ?? new EventSearchError('event search failed')
  const hits = withContacts(eventsToStores(edges, from), from)
  return { hits, truncated, full: loadContacts(hits, from) }
}

/**
 * Riftbound stores with upcoming events near a point, from the official event search.
 * Throws EventSearchError when the event search is not reachable.
 * @param radiusKm user-facing radius in kilometres.
 */
export const searchStoresNear = (place: Place, radiusKm: number, onSome?: OnSome) =>
  // Circles beyond the radius bring extra events; keep the ones inside it.
  searchStores(searchCircles(place.lat, place.lng, radiusKm), radiusKm, place, (e) => {
    const l = e.node?.tournament?.tournamentLocation
    return typeof l?.latitude !== 'number' || typeof l?.longitude !== 'number' || distanceKm(place.lat, place.lng, l.latitude, l.longitude) <= radiusKm + 0.05
  }, onSome)

/** Rough box around Germany; neighbours inside it are caught by their country name in the address. */
const GERMANY_BOX = { south: 47.27, north: 55.06, west: 5.87, east: 15.04 }
// \b does not work next to letters like Ö, so word edges are "no letter" (Unicode) instead.
const NOT_GERMANY = /(?<!\p{L})(netherlands|nederland|belgium|belgi[eë]|belgique|poland|polska|czechia|czech republic|česko|austria|österreich|switzerland|schweiz|suisse|svizzera|denmark|danmark|france|luxembourg|luxemburg)(?!\p{L})/iu

/** Whether an event takes place in Germany: the address names Germany, or it names no neighbour and
 *  lies inside Germany's box (addresses without a country). */
export function isGermanEvent(loc: EventLocation | null | undefined) {
  const text = loc?.formattedAddress || ''
  if (/\b(germany|deutschland)\b/i.test(text)) return true
  if (NOT_GERMANY.test(text)) return false
  const lat = loc?.latitude
  const lng = loc?.longitude
  return typeof lat === 'number' && typeof lng === 'number'
    && lat >= GERMANY_BOX.south && lat <= GERMANY_BOX.north && lng >= GERMANY_BOX.west && lng <= GERMANY_BOX.east
}

/** Every store in Germany with upcoming events, the nearest to `place` first. Throws EventSearchError when the event
 *  search is not reachable. */
export const searchStoresInGermany = (place: Place | null, onSome?: OnSome) =>
  searchStores(GERMANY_CIRCLES, EVENT_SEARCH_MAX_KM, place, (e) => isGermanEvent(e.node?.tournament?.tournamentLocation), onSome)

export function mapsUrl(hit: StoreHit) {
  if (hit.lat != null && hit.lng != null) {
    return `https://www.google.com/maps/search/?api=1&query=${hit.lat},${hit.lng}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(hit.address || hit.name)}`
}

export function websiteUrl(raw: string) {
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`
}

/** Event date filter of the Local Events view. */
export type EventWhen = 'all' | 'today' | 'tomorrow' | 'week'

/** Whether an event starting at `startsAt` falls in `when`, counted in local calendar days from `now`
 *  ("week" = today and the 6 days after it). */
export function inEventWindow(startsAt: string | null | undefined, when: EventWhen, now = new Date()): boolean {
  if (when === 'all') return true
  if (!startsAt) return false
  const start = new Date(startsAt)
  if (Number.isNaN(start.getTime())) return false
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
  // Rounded: a day across a DST change is 23 or 25 hours long.
  const days = Math.round((midnight(start) - midnight(now)) / 86400000)
  return when === 'today' ? days === 0 : when === 'tomorrow' ? days === 1 : days >= 0 && days <= 6
}

/** Event type filter of the Local Events view: the two weekly formats, or everything else
 *  (Pre-Rift, Nexus Cup, Open Play, Learn to Play, Challenge Series, ...). */
export type EventKind = 'all' | 'nexus' | 'skirmish' | 'other'

const KIND_TYPES: Record<'nexus' | 'skirmish', string> = { nexus: 'NEXUS_NIGHT', skirmish: 'SUMMONER_SKIRMISH' }

export function eventKindMatches(type: string | null, kind: EventKind): boolean {
  if (kind === 'all') return true
  if (kind === 'other') return type !== KIND_TYPES.nexus && type !== KIND_TYPES.skirmish
  return type === KIND_TYPES[kind]
}

/** A player signed up for an event: Riot ID name and tag. `waitlist` is the waitlist position, null
 *  for a registered player. 2v2 teams show as one entry with both names. */
export type EventPlayer = { id: string | null; name: string; tag: string | null; checkedIn: boolean; waitlist: number | null }

type RegistrantPlayer = { id?: string | null; displayName?: string | null; tagLine?: string | null } | null
type Registrant = {
  status?: string
  checkedIn?: boolean | null
  waitlistPosition?: number | null
  player?: RegistrantPlayer
  team?: { players?: RegistrantPlayer[] | null } | null
}

/** Registered players (by name) and the waitlist (by position) from the event query; dropped and
 *  deregistered entries are left out. */
export function eventPlayersFrom(data: unknown): EventPlayer[] {
  const regs = (data as { competeTournaments?: { tournamentRegistrants?: Registrant[] | null }[] } | null)
    ?.competeTournaments?.[0]?.tournamentRegistrants
  if (!Array.isArray(regs)) return []
  const out: EventPlayer[] = []
  for (const r of regs) {
    const registered = r?.status === 'REGISTERED'
    const waitlist = !registered && typeof r?.waitlistPosition === 'number' ? r.waitlistPosition : null
    if (!registered && waitlist == null) continue
    const solo = textOrNull(r.player?.displayName)
    const team = (r.team?.players || []).map((p) => textOrNull(p?.displayName)).filter((n): n is string => !!n)
    const name = solo ?? (team.length ? team.join(' & ') : null)
    if (!name) continue
    out.push({ id: solo ? textOrNull(r.player?.id) : null, name, tag: solo ? textOrNull(r.player?.tagLine) : null, checkedIn: r.checkedIn === true, waitlist })
  }
  return out.sort((a, b) =>
    a.waitlist == null && b.waitlist == null ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
      : (a.waitlist ?? -1) - (b.waitlist ?? -1))
}

