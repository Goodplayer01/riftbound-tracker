// Bakes public/meta.json from the tournaments on Riot's event platform (the same public pages the app reads the user's own
// matches from): all of Europe, Germany on its own, only since the newest bans or the newest set. Runs in the "Bake meta"
// workflow. Every event is read once, its sums stay in .meta-cache.json between the runs. The app loads the file live from
// main like prices.json, so a commit of {"off":true} takes these numbers out of every app; this script then leaves it alone.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { isGermanEvent } from '../src/stores.ts'
import { buildMeta, eventSums, formats } from './meta_parse.mjs'

const { askRiot } = createRequire(import.meta.url)('../electron/rbEvents.cjs')
const SOURCE = 'https://events.playriftbound.com/'
const OUT = new URL('../public/meta.json', import.meta.url)
const CACHE = new URL('../.meta-cache.json', import.meta.url)
const read = (url) => (existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : null)

/** Tournaments only: at Nexus Nights and learning events nobody hands in a deck list. */
const TYPES = ['SUMMONER_SKIRMISH', 'OPEN_PLAY', 'SHOWDOWN_SERIES', 'CHALLENGE_SERIES', 'NEXUS_CUP', 'REGIONAL', 'CONTINENTAL', 'WORLD_CHAMPIONSHIP', 'CONVENTION_EVENT', 'SIDE_EVENT']
/** The search answers 160 km around a point: circles 180 km apart from Crete to Helsinki, from Portugal to the Bosporus. */
const CIRCLES = []
for (let lat = 36; lat <= 62; lat += 1.62) for (let lng = -9.5; lng <= 30; lng += 1.62 / Math.cos((lat * Math.PI) / 180)) CIRCLES.push({ latitude: lat, longitude: lng })
const AT_ONCE = 6
const DAY = 86400000
/** Results that come late: a finished event is read again for two days, one that never got finished for two weeks. */
const FINAL = { done: 2 * DAY, open: 14 * DAY }
/** A new set or ban list needs this many matches before the numbers start over with it. */
const ENOUGH = { eu: 1000, de: 200 }

const old = read(OUT)
if (old?.off) {
  console.log('meta.json is switched off')
  process.exit(0)
}
const catalog = read(new URL('../public/cards.json', import.meta.url))
const now = Date.now()
const all = formats(read(new URL('../public/roadmap.json', import.meta.url)), catalog, new Date(now).toISOString().slice(0, 10))
const since = all.at(-1).from

let asked = 0
async function ask(op, variables) {
  for (let i = 0; ; i++) {
    asked++
    try {
      return await askRiot(op, variables, { version: '1.0.0', agent: 'meta-bake' })
    } catch (e) {
      // Riot still lists some events it has deleted.
      if (/404 Not Found/.test(e.message)) return null
      if (i >= 2) throw e
      await new Promise((go) => setTimeout(go, 1000 * (i + 1)))
    }
  }
}
const inTurns = (todo, work) => Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let x = todo.shift(); x; x = todo.shift()) await work(x) }))

// Every past tournament since the first of these days.
const found = new Map()
let silent = 0
await inTurns([...CIRCLES], async (coords) => {
  let after
  try {
    for (let more = true; more;) {
      const filter = { rb: { coords, startDate: `${since}T00:00:00.000Z`, distanceMeters: 160000, types: TYPES, formats: ['CONSTRUCTED'], playerFormats: ['ONE_V_ONE'] } }
      const page = (await ask('search', { sport: 'rb', first: 50, filter, ...(after ? { after } : {}) }))?.competeTournamentSearch
      const end = page?.pageInfo?.hasNextPage ? page.pageInfo.endCursor : null
      more = !!end && end !== after
      after = end ?? undefined
      for (const { node } of page?.edges ?? []) {
        const e = node?.tournament
        if (!e?.id || !e.startsAt) continue
        // Sorted by start time: from here on everything is still to come.
        if (Date.parse(e.startsAt) > now) { more = false; break }
        const players = (e.registrantCounts ?? []).reduce((n, r) => n + (r.status === 'REGISTERED' ? r.count || 0 : 0), 0)
        if (players >= 2) found.set(e.id, { at: e.startsAt, de: isGermanEvent(e.tournamentLocation) })
      }
    }
  } catch (e) {
    silent++
    console.log(`circle ${coords.latitude.toFixed(1)} ${coords.longitude.toFixed(1)}: ${e.message}`)
  }
})
console.log(`${found.size} tournaments since ${since}, ${asked} requests`)
if (silent > CIRCLES.length / 20) throw new Error(`${silent} of ${CIRCLES.length} circles did not answer`)

// What is in them. An event without Legends stays in the cache as null, so it is not read again.
const cache = new Map(Object.entries(read(CACHE) ?? {}).filter(([, e]) => e.at >= since))
const fresh = new Map()
let lost = 0
await inTurns([...found].filter(([id]) => !cache.has(id)), async ([id, { at, de }]) => {
  let data
  try { data = await ask('event', { tournamentId: id, includeAdminFields: false }) } catch { lost++; return }
  const done = data?.competeTournaments?.[0]?.status === 'COMPLETED'
  const age = now - Date.parse(at)
  // One that is still going on is not counted in parts.
  if (!done && age < FINAL.done && data) return
  const e = { at: at.slice(0, 10), de, ...(eventSums(data) ?? { seats: null }) }
  ;(age > (done || !data ? FINAL.done : FINAL.open) ? cache : fresh).set(id, e)
})
writeFileSync(CACHE, JSON.stringify(Object.fromEntries(cache)))
const events = [...cache.values(), ...fresh.values()].filter((e) => e.seats)
console.log(`${events.length} name Legends, ${lost} did not answer, ${asked} requests`)

/** The newest format with enough matches; until then the one before it, without what came after. */
const enough = (b) => b.eu.matches >= ENOUGH.eu && b.de.matches >= ENOUGH.de
const built = all.map((f) => buildMeta(events.filter((e) => e.at >= f.from && (!f.until || e.at < f.until)), f, catalog.cards)).find((b) => enough(b.body))
if (!built) throw new Error('too few matches')
const { body, unknown } = built
if (unknown.length) console.log(`Legends the catalogue does not know: ${unknown.join(', ')}`)
if (old?.from === body.from && body.eu.matches < old.eu.matches * 0.97) throw new Error(`${body.eu.matches} matches, there were ${old.eu.matches}`)

const { updatedAt: _u, source: _s, ...before } = old ?? {}
if (JSON.stringify(before) === JSON.stringify(body)) {
  console.log('meta unchanged')
  process.exit(0)
}
writeFileSync(OUT, JSON.stringify({ updatedAt: new Date(now).toISOString(), source: SOURCE, ...body }) + '\n')
for (const [area, a] of Object.entries({ Germany: body.de, Europe: body.eu })) {
  console.log(`${area}: ${a.events} events, ${a.players} decks, ${a.matches} matches from ${body.from} to ${body.to}`)
  for (const [i, n, w, l, d, won] of a.rows.slice(0, 8)) console.log(`  ${body.names[i]}: ${((100 * n) / a.players).toFixed(1)} %, ${w}-${l}-${d}, ${won} won`)
}
