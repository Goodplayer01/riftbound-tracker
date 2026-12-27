// Checks for src/myEvents.ts: finding the user in the player lists with as few requests as possible, the countdown
// and the calendar file. Everybody in here is made up.
import { isDeepStrictEqual } from 'node:util'
import { PlaceNotFound, cleanMyEvents, countdown, eventIcs, isOver, loadMyEvents, myEntry, readEvent } from '../src/myEvents.ts'

process.env.TZ = 'Europe/Berlin'

function eq(a, b, what) {
  if (!isDeepStrictEqual(a, b)) throw new Error(`${what}: ${JSON.stringify(a)?.slice(0, 600)} != ${JSON.stringify(b)?.slice(0, 600)}`)
}
const ok = (x, what) => { if (!x) throw new Error(what) }

// A clock of its own: hundreds of requests and their pauses pass in no time, and the pace can be measured.
const HOUR = 3600000
const DAY = 24 * HOUR
const START = Date.parse('2026-12-24T11:00:00Z')
let clock = START
const timers = []
Date.now = () => clock
globalThis.setTimeout = (fn, ms = 0) => { timers.push({ at: clock + ms, fn }) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
async function run(promise) {
  let end
  promise.then((value) => { end = { value } }, (error) => { end = { error } })
  for (;;) {
    await new Promise((r) => setImmediate(r))
    if (end) break
    timers.sort((a, b) => a.at - b.at)
    const next = timers.shift()
    ok(next, 'the search hangs')
    clock = Math.max(clock, next.at)
    next.fn()
  }
  if (end.error) throw end.error
  return end.value
}
const fails = (promise) => run(promise).then(() => { throw new Error('should have failed') }, (e) => e)

// ---- a made-up platform ----
const iso = (ms) => new Date(ms).toISOString().replace('.000', '')
const reg = (name, more = {}) => ({ status: 'REGISTERED', checkedIn: false, waitlistPosition: null, player: { id: `id-${name}`, displayName: name, tagLine: 'EUW' }, team: null, ...more })
const wait = (name, waitlistPosition, more = {}) => reg(name, { status: 'WAITLISTED', waitlistPosition, ...more })
const others = (n, from = 0) => Array.from({ length: n }, (_, i) => reg(`Gast ${from + i}`))
let world
/** Events 1 to `n`, `perDay` a day from in one hour on; the ones in `lists` have those people, `signed` says who else has some. */
function build(n, perDay, lists = {}, signed = () => false) {
  clock = START
  world = new Map()
  for (let i = 1; i <= n; i++) {
    world.set(String(i), {
      id: String(i), name: `Event ${i}`, startsAt: iso(START + HOUR + ((i - 1) * DAY) / perDay), status: 'UNSTARTED', cap: 32,
      regs: lists[i] ?? (signed(i) ? others(1 + (i % 9), i) : []),
    })
  }
}
const countsOf = (e) => Object.entries(e.regs.reduce((m, r) => ({ ...m, [r.status]: (m[r.status] ?? 0) + 1 }), {}))
  .filter(([s]) => s !== 'UNREGISTERED').map(([status, count]) => ({ status, count }))
const place = (e) => ({ city: 'Musterstadt', formattedAddress: `Musterstraße ${e.id}, 10115 Musterstadt, ${e.abroad ? 'Schweiz' : 'Germany'}` })

let log = []
let broken = () => null
let flying = 0
let most = 0
const read = () => log.filter((r) => r.op === 'event').map((r) => r.id)
// The circle around home; the circles over Germany are one page each in here.
const isHome = (r) => r.lat === 52.5 && r.lng === 13.4
const searches = () => log.filter((r) => r.op === 'search' && isHome(r)).length
async function ask(req) {
  log.push({ ...req, at: clock })
  most = Math.max(most, ++flying)
  await sleep(req.op === 'event' ? 80 : 500)
  flying--
  const error = broken(req)
  if (error) throw new Error(error)
  if (req.op === 'event') {
    const e = world.get(req.id)
    if (!e) return { competeTournaments: [] }
    return { competeTournaments: [{ id: e.id, name: e.name, startsAt: e.startsAt, status: e.status, tournamentLocation: place(e), registrantCounts: countsOf(e), config: { participantCapacity: e.cap }, tournamentRegistrants: e.regs }] }
  }
  // Like the real one: from an hour ago on, sorted by start time, 50 a page.
  // `far`: only the circles over Germany reach it.
  const all = [...world.values()].filter((e) => !e.hidden && !e.far === isHome(req) && Date.parse(e.startsAt) >= clock - HOUR).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  const from = Number(req.after ?? 0)
  return { competeTournamentSearch: {
    edges: all.slice(from, from + 50).map((e) => ({ node: { organizer: { id: 'o', name: 'Kartenhaus' }, tournament: { id: e.id, name: e.name, startsAt: e.startsAt, tournamentLocation: place(e), registrantCounts: countsOf(e), config: { participantCapacity: e.cap } } } })),
    pageInfo: { hasNextPage: from + 50 < all.length, endCursor: String(from + 50) },
  } }
}
let located = []
const locate = async (q) => { located.push(q); return q === 'Nirgendwo' ? null : { lat: 52.5, lng: 13.4, label: q } }
const me = { id: null, name: 'testSpieler', tag: 'euw' } // as typed by the user
const search = (prev, { who = me, home = 'Musterstadt', all = false, onProgress } = {}) => {
  log = []
  located = []
  flying = 0
  most = 0
  return loadMyEvents(who, home, prev, all, onProgress, ask, locate)
}
const ids = (file) => file.items.map((e) => e.id)

// ---- a dense area: 10 events a day, the first 450 within 45 days, about 200 of them with sign-ups ----
build(700, 10, { 12: [...others(5), reg('Testspieler', { checkedIn: true })], 90: [...others(3), wait('Gast X', 1), wait('Testspieler', 2)] }, (i) => i % 9 < 4)
const withPlayers = () => [...world.values()].filter((e) => e.regs.length && Date.parse(e.startsAt) >= clock - HOUR && Date.parse(e.startsAt) <= clock + 45 * DAY).length
const signedUp = withPlayers()
let file = await run(search(null))
eq([located.length, searches(), read().length], [1, 10, signedUp], 'first search: the place, the pages up to the horizon, every list once')
ok(signedUp >= 195 && signedUp <= 205, `about 200 events with sign-ups, not ${signedUp}`)
ok(!read().some((id) => Number(id) > 450 || !world.get(id).regs.length), 'nothing beyond the horizon and no empty list')
ok(most === 4, `at most 4 at a time, not ${most}`)
const starts = log.filter((r) => r.op === 'event').map((r) => r.at)
ok(starts.every((at, i) => i < 20 || at - starts[i - 20] >= 1000), 'at most 20 a second')
eq(read()[0], '1', 'the next event is read first')
eq(ids(file), ['12', '90'], 'both events, soonest first')
eq(file.items.map((e) => [e.registered, e.capacity, e.waitlist, e.checkedIn, e.store, e.city]), [[6, 32, null, true, 'Kartenhaus', 'Musterstadt'], [3, 32, 2, false, 'Kartenhaus', 'Musterstadt']], 'registered and checked in, second on the waitlist')
eq([file.player, file.who, file.home, file.at], ['id-Testspieler', 'testspieler#euw', 'Musterstadt', clock], 'the player id is learned')

// Later: only what changed and what was found; nobody is missed who signs up in between.
clock += 2 * HOUR
world.get('40').regs = [...others(4), reg('Testspieler')]
world.get('41').regs.push(...others(1, 99))
file = await run(search(file))
eq([located.length, searches(), read().sort()], [0, 10, ['12', '40', '41', '451', '90']], 'a later search: found ones, changed ones and one that came into reach')
eq(ids(file), ['12', '40', '90'], 'a new sign-up')
eq([Object.keys(file.seen).length, '1' in file.seen], [withPlayers(), false], 'counts are kept for the events still to come')

// The refresh button: a swap of two players leaves the counts as they were, only reading all finds it.
world.get('10').regs[0] = reg('Testspieler')
file = await run(search(file))
eq([ids(file).includes('10'), read().length], [false, 3], 'same counts, not read again')
const now = withPlayers()
file = await run(search(file, { all: true }))
eq([ids(file).includes('10'), read().length, new Set(read()).size], [true, now, now], 'reading all')

// ---- far from home: all of Germany, abroad only around home ----
build(6, 1, { 1: [reg('Testspieler')], 2: [reg('Testspieler')], 3: [reg('Testspieler')], 4: [reg('Testspieler')] })
Object.assign(world.get('1'), { far: true })
Object.assign(world.get('2'), { far: true, abroad: true })
Object.assign(world.get('3'), { abroad: true })
file = await run(search(null))
eq([ids(file), read()], [['1', '3', '4'], ['1', '3', '4']], 'German events everywhere, foreign ones near home, each list once and soonest first')
eq(log.filter((r) => r.op === 'search').length, 21, 'home and 20 circles')
broken = (r) => (r.op === 'search' && !isHome(r) ? 'timeout' : null)
file = await run(search({ ...file, items: [], seen: {} }).catch((e) => e))
ok(file instanceof Error, 'without the rest of Germany the search is not complete')
broken = () => null

// ---- what happens to a sign-up ----
const small = (lists) => build(8, 1, lists)
small({ 2: [reg('Gast 1'), reg('Testspieler')], 3: [reg('Testspieler')], 5: [wait('Gast 5', 1), wait('Testspieler', 2)], 7: [reg('Testspieler')] })
file = await run(search(null))
eq(ids(file), ['2', '3', '5', '7'], 'four sign-ups')
world.get('2').regs[1] = reg('Testspieler', { status: 'UNREGISTERED' })
world.get('5').regs = [reg('Gast 5'), reg('Testspieler', { checkedIn: true })]
Object.assign(world.get('7'), { startsAt: iso(START + 20 * DAY), name: 'Event 7 neu' })
world.delete('3')
file = await run(search(file))
eq(file.items.map((e) => [e.id, e.waitlist, e.checkedIn, e.name, e.startsAt]), [['5', null, true, 'Event 5', world.get('5').startsAt], ['7', null, false, 'Event 7 neu', world.get('7').startsAt]], 'signed off, moved up from the waitlist, checked in, moved, cancelled')

// Riot still lists some events it has deleted; reading them ends in a 404.
broken = (r) => (r.op === 'event' && r.id === '7' ? 'EventSearchError: 404 Not Found' : null)
file = await run(search(file))
eq([ids(file), read()], [['5'], ['5', '7']], 'a deleted event goes at once')
broken = () => null

// Out of the search (started, private, or the place changed), but the user is still on the list.
small({ 1: [reg('Testspieler'), reg('Gast 1')], 4: [reg('Testspieler')] })
file = await run(search(null))
world.get('4').hidden = true
clock = START + 4 * HOUR
Object.assign(world.get('1'), { status: 'IN_PROGRESS' })
file = await run(search(file))
eq([ids(file), file.items[0].store], [['1', '4'], 'Kartenhaus'], 'an event running right now stays, and so does one the search no longer lists')
world.get('1').status = 'COMPLETED'
file = await run(search(file))
eq(ids(file), ['4'], 'finished')
const started = { startsAt: iso(START) }
eq([isOver(started, START + 7 * HOUR), isOver(started, START + 9 * HOUR)], [false, true], 'over at some point, even when the store never closes it')

// ---- who is it? ----
small({ 1: [reg('Neuer Name', { player: { id: 'id-Testspieler', displayName: 'Neuer Name', tagLine: 'EUW' } })], 2: [reg('Testspieler', { player: { id: 'id-x', displayName: 'Testspieler', tagLine: 'NA1' } })], 3: [reg('Testspieler', { player: { id: 'id-fremd', displayName: 'Testspieler', tagLine: 'EUW' } })] })
eq(ids(await run(search(null, { who: { ...me, id: 'id-Testspieler' } }))), ['1'], 'by id: a new name matches, the old name in other hands does not')
file = await run(search(null))
eq([ids(file), file.player], [['3'], 'id-fremd'], 'without an id by name and tag')
file = await run(search(file, { who: { ...me, id: 'id-Testspieler' } }))
eq([ids(file), read().length], [['1'], 3], 'once the id is known, lists read by name only are read again')
const duo = (a, b) => ({ status: 'REGISTERED', checkedIn: true, player: null, team: { players: [reg(a).player, reg(b).player] } })
small({ 2: [duo('Gast 1', 'Gast 2'), duo('Gast 3', 'Testspieler')] })
file = await run(search(null))
eq(file.items.map((e) => [e.id, e.registered, e.checkedIn]), [['2', 2, true]], 'half of a 2v2 team')
const line = (...regs) => myEntry({ competeTournaments: [{ tournamentRegistrants: regs }] }, me, file.items[0]).event.waitlist
eq(line(wait('Testspieler', 7), wait('Gast 1', 4), wait('Gast 2', 9)), 2, 'place in line, also when the numbers have gaps')
eq(line(wait('Gast 1', null, { acceptedTermsAt: '2026-12-02T10:00:00Z' }), wait('Testspieler', null, { acceptedTermsAt: '2026-12-01T10:00:00Z' })), 1, 'place in line without numbers')
eq([myEntry(null, me, file.items[0]), myEntry({ competeTournaments: [] }, me, file.items[0]), myEntry({ competeTournaments: [{ tournamentRegistrants: [null, { status: 'REGISTERED' }] }] }, me, file.items[0])], [null, null, null], 'broken answers')

// ---- an opened row ----
const live = await run(readEvent(me, file.items[0], ask))
eq([live.mine.id, live.players.map((p) => p.name)], ['2', ['Gast 1 & Gast 2', 'Gast 3 & Testspieler']], 'live: the own entry and everybody')
eq(live.info, { deckListDue: null, format: null, team: false, rounds: null, topCut: null, fee: null, currency: null, about: null }, 'an event that says nothing about itself')
const told = await run(readEvent(me, file.items[0], async () => ({ competeTournaments: [{ id: '2', name: 'E', startsAt: iso(START), description: ' Hallo ', entryFee: { minorUnits: 4900, currency: 'EUR' }, tournamentRegistrants: [],
  config: { deckSubmissionPolicy: 'REQUIRED', deckSubmissionDueAt: '2026-12-28T08:45:00Z', format: 'CONSTRUCTED', matchFormat: 'BO3', playerFormat: 'ONE_V_ONE', roundCount: 6, finalBracketStage: { participantCount: 32 } } }] })))
eq(told.info, { deckListDue: '2026-12-28T08:45:00Z', format: 'Constructed, Bo3', team: false, rounds: 6, topCut: 32, fee: 4900, currency: 'EUR', about: 'Hallo' }, 'the facts of an event')
world.get('2').regs.pop()
eq([(await run(readEvent(me, file.items[0], ask))).mine, await run(readEvent(me, { ...file.items[0], id: '99' }, ask))], [null, null], 'live: signed off, gone')

// ---- place and player ----
small({ 1: [reg('Testspieler')], 2: [reg('Anderer'), reg('Gast 1')] })
file = await run(search(null))
file = await run(search(file, { home: 'Nebenort' }))
eq([located, read(), ids(file), file.home], [['Nebenort'], ['1'], ['1'], 'Nebenort'], 'a new place is looked up once, what was read stays read')
eq([(await fails(search(file, { home: 'Nirgendwo' }))) instanceof PlaceNotFound, log.length], [true, 0], 'an unknown place asks nobody')
file = await run(search(file, { home: 'Nebenort', who: { id: null, name: 'Anderer', tag: 'EUW' } }))
eq([located, read(), ids(file), file.who], [[], ['1', '2'], ['2'], 'anderer#euw'], 'another player starts from scratch')

// ---- failures ----
small({ 1: [reg('Testspieler')], 2: [reg('Testspieler')], 3: others(2), 4: others(3) })
const good = await run(search(null))
clock += 2 * HOUR
broken = (r) => (r.id === '2' ? 'timeout' : null)
world.get('2').regs.push(reg('Gast 9'))
file = await run(search(good))
eq([ids(file), read(), file.items[1].registered], [['1', '2'], ['1', '2', '2'], 1], 'one event that does not answer keeps its old entry, after a second try')
broken = () => null
file = await run(search(file))
eq(file.items[1].registered, 2, 'and is read again the next time')

broken = () => 'EventSearchError: offline'
eq([String(await fails(search(file))), log.length], ['Error: EventSearchError: offline', 1], 'offline: one request, then an error')
let kept = null
const keep = { onProgress: (f) => { kept = f ?? kept } }
broken = (r) => (r.op === 'event' ? 'HTTP 503' : null)
await fails(search(null, keep))
eq([kept.items, kept.at], [[], 0], 'no list came through: an error, not "nothing found"')
await fails(search(file, { all: true, ...keep }))
eq([kept.items, kept.seen, kept.at], [file.items, file.seen, file.at], 'reading all again fails: nothing is forgotten')
await fails(search(file, { all: true, home: 'Nebenort', ...keep }))
eq([kept.home, ids(kept), kept.at], ['Nebenort', ['1', '2'], 0], 'nor is a new place done')
small({ 3: others(2) })
await fails(search(null))
eq(read(), ['3', '3'], 'a single list, and it does not come: no "nothing found" either')

build(400, 10, { 300: [reg('Testspieler')] }, () => true)
broken = (r) => (r.op === 'event' && Number(r.id) > 120 ? 'HTTP 429' : null)
await fails(search(null, keep))
ok(read().length <= 120 + 9, `the platform turns the app away: it stops, not ${read().length} requests`)
eq([kept.at, Object.keys(kept.seen).length], [0, 120], 'what was read stays read')
broken = () => null
file = await run(search(kept))
eq([read().length, ids(file)], [280, ['300']], 'the next search goes on where that one stopped')

broken = (r) => (r.op === 'search' && r.after === '100' ? 'timeout' : null)
world.get('60').regs.push(reg('Testspieler'))
const complete = file.at
await fails(search(file, keep))
eq([ids(kept), kept.at === complete], [['60', '300'], true], 'a later page is missing: the events there are count, the search does not')
broken = () => null

let calls = 0
await run(search(null, { onProgress: () => { calls++; return calls < 20 } }))
ok(read().length < 20, `another player or place stops the search, not ${read().length} requests`)
calls = 0
await run(search(null, { onProgress: () => ++calls < 3 }))
eq([searches(), read().length], [3, 0], 'also between two pages')
build(1200, 40)
await run(search(null))
eq(searches(), 20, 'at most 1000 events')

// ---- countdown, in the time zone of this PC (Berlin) ----
const at = (s) => Date.parse(s)
eq(['2026-12-31T22:59:00Z', '2026-12-31T23:00:00Z', '2027-01-01T22:59:00Z', '2027-01-01T23:00:00Z'].map((s) => countdown('de', s, at('2026-12-31T22:30:00Z'))), ['heute', 'morgen', 'morgen', 'in 2 Tagen'], 'half an hour before midnight in Berlin')
eq(['2026-12-31T23:00:00Z', '2027-01-01T17:00:00Z'].map((s) => countdown('de', s, at('2026-12-31T23:01:00Z'))), ['läuft', 'heute'], 'a minute after midnight')
eq([countdown('en', '2026-12-29T17:00:00Z', START), countdown('en', '2026-12-25T00:00:00Z', START), countdown('en', '2026-12-24T17:00:00Z', START), countdown('en', '2026-12-24T11:00:00Z', START)], ['in 5 days', 'tomorrow', 'today', 'running'], 'English')
eq([countdown('de', '2027-03-28T17:00:00Z', at('2027-03-27T22:30:00Z')), countdown('de', '2026-10-26T18:00:00Z', at('2026-10-24T21:30:00Z'))], ['morgen', 'in 2 Tagen'], 'over a change of the clocks')

// ---- calendar file ----
const long = { ...file.items[0], id: '4711', name: 'Nexus Night; groß, größer\\am größten\r\nEND:VEVENT mit einem Namen, der über die Zeile hinausgeht 🏆🏆🏆', store: 'Kartenhaus', address: 'Musterstraße 1, 10115 Musterstadt', startsAt: '2026-12-31T23:30:00Z', waitlist: 3, checkedIn: true }
const ics = eventIcs(long, 'https://example.com/events/4711', at('2026-12-24T11:00:00Z'))
ok(!/[^\r]\n|\r[^\n]/.test(ics) && ics.endsWith('END:VCALENDAR\r\n'), 'every line ends with CRLF')
ok(ics.split('\r\n').every((l) => Buffer.byteLength(l) <= 75 && !l.includes('\uFFFD')), 'no line over 75 bytes, no character cut in two')
ok(eventIcs({ ...long, name: 'x'.repeat(300) }, '').split('\r\n').every((l) => l.length <= 75), 'the space in front counts too')
const lines = ics.replace(/\r\n /g, '').split('\r\n')
eq(lines.map((l) => l.split(':')[0]), ['BEGIN', 'VERSION', 'PRODID', 'BEGIN', 'UID', 'DTSTAMP', 'DTSTART', 'DTEND', 'SUMMARY', 'LOCATION', 'URL', 'END', 'END', ''], 'one event, a line break in its name opens no new line')
const value = (k) => lines.find((l) => l.startsWith(`${k}:`)).slice(k.length + 1)
eq([value('DTSTAMP'), value('DTSTART'), value('DTEND'), value('URL')], ['20261224T110000Z', '20261231T233000Z', '20270101T023000Z', 'https://example.com/events/4711'], 'UTC, three hours, over the year')
eq(value('SUMMARY'), 'Nexus Night\\; groß\\, größer\\\\am größten END:VEVENT mit einem Namen\\, der über die Zeile hinausgeht 🏆🏆🏆', 'escaped')
eq(value('LOCATION'), 'Kartenhaus\\, Musterstraße 1\\, 10115 Musterstadt', 'where')
ok(!/testspieler|euw|wait|check/i.test(ics), 'nothing about the user')

// ---- stored file ----
clock = file.at
eq(cleanMyEvents(JSON.parse(JSON.stringify(file))), file, 'a good file stays as it is')
eq([null, [], {}, 'x', 5, { at: 1 }, { ...file, items: {} }, { ...file, lat: null }, { ...file, who: 3 }].map(cleanMyEvents), Array(9).fill(null), 'broken files')
eq(cleanMyEvents({ ...file, at: clock + DAY }).at, 0, 'a time in the future')
eq(cleanMyEvents({ ...file, player: 5, seen: { a: 'x', b: 3 }, items: [null, 5, { id: 3, startsAt: '2026-12-31T17:00:00Z' }, { id: '1', startsAt: 'never' }, { id: '2', startsAt: '2026-12-31T17:00:00Z', name: { a: 1 }, registered: 'viele', waitlist: [] }] }), {
  at: file.at, who: file.who, home: file.home, lat: file.lat, lng: file.lng, seen: { a: 'x' },
  items: [{ id: '2', name: 'Riftbound Event', store: '', city: '', address: '', startsAt: '2026-12-31T17:00:00Z', registered: 0, capacity: null, waitlist: null, checkedIn: false }],
}, 'broken parts of a file')

console.log('check_myevents ok')
