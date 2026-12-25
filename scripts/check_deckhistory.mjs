import { readFileSync } from 'node:fs'
import { cleanDeckVersions, diffLists, keepCurrent, labelVersion, MAX_LABEL, MAX_VERSIONS, notePlayed, packList, recordVersions, sameList, unpackList, versionRecords } from '../src/deckHistory.ts'
import { SECTION_ORDER, swapPrint } from '../src/deckHelpers.ts'
import { localDay } from '../src/soldLog.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const cards = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url))).cards
const byId = new Map(cards.map((c) => [c.id, c]))

/** "3m:a 1l:b" as deck cards; short names stand for made-up prints. */
const list = (text) => text.split(' ').filter(Boolean).map((x) => {
  const [, qty, s, id] = /^(\d+)(\w):(\S+)$/.exec(x)
  return { id, qty: Number(qty), section: SECTION_ORDER.find((sec) => sec[0] === s) }
})
/** Minutes after 1 December 2026, 18:00 local time. */
const at = (min) => new Date(2026, 11, 1, 18, min)
const day = (n) => `2026-12-${String(n).padStart(2, '0')}`
const deck = (cards, o = {}) => ({ id: 'd', name: 'Deck', updatedAt: at(0).toISOString(), cards: typeof cards === 'string' ? list(cards) : cards, ...o })
const pack = (text) => packList(list(text))
const lists = (book, id = 'd') => (book[id] ?? []).map((v) => v.cards)
const is = (book, ...want) => { const have = lists(book); return have.length === want.length && want.every((w, i) => sameList(have[i], pack(w))) }
const show = (book) => JSON.stringify(book.d)

// —— Lists as strings ——
assert(new Set(SECTION_ORDER.map((s) => s[0])).size === SECTION_ORDER.length, 'one letter tells the sections apart')
assert(cards.every((c) => /^\S+$/.test(c.id)), 'no card id holds a space')
const mixed = [{ id: 'a', qty: 1, section: 'main' }, { id: 'a', qty: 2, section: 'main' }, { id: 'a', qty: 1, section: 'sideboard' }, { id: 'b', qty: 0, section: 'main' }, { id: '9-x*', qty: 12, section: 'rune' }]
assert(packList(mixed) === '3ma 1sa 12r9-x*', `packed: ${packList(mixed)}`)
assert(JSON.stringify(unpackList(packList(mixed))) === JSON.stringify([{ id: 'a', qty: 3, section: 'main' }, { id: 'a', qty: 1, section: 'sideboard' }, { id: '9-x*', qty: 12, section: 'rune' }]), 'and back')
assert(unpackList('').length === 0 && unpackList('kaputt 3 m 2qx 1m').length === 0, 'broken lines are left out')
assert(sameList('1ma 2sb', '2sb 1ma') && !sameList('1ma 2sb', '2mb 1ma') && !sameList('1ma', '2ma') && !sameList('', '1ma'), 'same cards, same sections, any order')

// —— Sessions ——
let book = recordVersions({}, [deck('')], at(0))
assert(!('d' in book), 'an empty deck has no history')
assert(recordVersions(book, [deck('')], at(1)) === book, 'and causes no write')
book = recordVersions(book, [deck('1l:leg')], at(0))
for (const [i, cards] of ['1l:leg 1m:a', '1l:leg 2m:a', '1l:leg 3m:a'].entries()) book = recordVersions(book, [deck(cards)], at(20 * (i + 1)))
assert(is(book, '1l:leg 3m:a') && book.d[0].from === at(0).toISOString() && book.d[0].at === at(60).toISOString(), `building the deck in one go is one version, each change keeps the session open: ${show(book)}`)

let next = recordVersions(book, [deck('1l:leg 2m:a 1m:b')], at(91))
assert(is(next, '1l:leg 3m:a', '1l:leg 2m:a 1m:b') && next.d[0].at === book.d[0].at, 'after 30 minutes a change adds a version and leaves the one before alone')
next = recordVersions(next, [deck('1l:leg 1m:a 2m:b')], at(120))
assert(is(next, '1l:leg 3m:a', '1l:leg 1m:a 2m:b'), 'within the session the newest one follows')
assert(is(recordVersions(next, [deck('1l:leg 3m:a')], at(125)), '1l:leg 3m:a'), 'a session that ends where it began leaves nothing')
assert(is(recordVersions(next, [deck('1l:leg 3m:a')], at(151)), '1l:leg 3m:a', '1l:leg 1m:a 2m:b', '1l:leg 3m:a'), 'going back later is a version of its own')
assert(is(recordVersions(next, [deck('1l:leg 1m:a 1m:b')], at(-600)), '1l:leg 3m:a', '1l:leg 1m:a 2m:b', '1l:leg 1m:a 1m:b'), 'a clock set back ends the session too')

// —— No change, no new object: it runs on every keystroke, and React may call it twice ——
const same = (d, why) => assert(recordVersions(next, [d], at(500)) === next, why)
same(deck('1l:leg 1m:a 2m:b'), 'nothing changed')
same(deck('2m:b 1l:leg 1m:a'), 'the order of the lines is no change')
same(deck('1l:leg 1m:a 1m:b 1m:b'), 'nor is a line split in two')
same(deck('1l:leg 1m:a 2m:b', { name: 'Neuer Name', updatedAt: at(499).toISOString(), plans: { 'Vex, Gloomist': { out: { a: 1 }, in: { b: 1 }, note: 'x' } } }), 'nor name, date and matchup plans')
const two = [deck('1m:a', { id: 'x' }), deck('1m:b', { id: 'y' })]
const both = recordVersions({}, two, at(0))
assert(recordVersions(both, [two[1], two[0]], at(1)) === both, 'nor the order of the decks')
const changed = [deck('1l:leg 1m:a 3m:b')]
assert(JSON.stringify(recordVersions(next, changed, at(130))) === JSON.stringify(recordVersions(next, changed, at(130))) && next.d.length === 2, 'the same input gives the same result and stays as it was')
const twice = recordVersions(next, changed, at(130))
assert(recordVersions(twice, changed, at(131)) === twice, 'a second call finds nothing to do')
assert(recordVersions(book, [{ ...deck('1m:a'), cards: [{ id: 'a', qty: 1 }] }], at(500)) === book, 'lines without a section wait until the app has sorted them in')

// —— Decks from before the history: their list stays, even when the first change comes at once ——
const old = deck('1l:leg 3m:a', { updatedAt: '2026-11-20T10:00:00.000Z' })
book = recordVersions({}, [old], at(0))
assert(book.d[0].from === old.updatedAt && book.d[0].closed, 'it began with the last change of the deck')
assert(is(recordVersions(book, [{ ...old, cards: list('1l:leg 2m:a') }], at(1)), '1l:leg 3m:a', '1l:leg 2m:a'), 'the first change after the update keeps it')
for (const updatedAt of ['', undefined, '2030-01-01T00:00:00.000Z']) {
  const b = recordVersions({}, [deck('1m:a', { updatedAt })], at(0))
  assert(b.d[0].from === at(0).toISOString() && b.d[0].closed, `an unusable date (${updatedAt}) counts as now`)
}

// —— Replaced lists: an import or a cleared section within a session keeps the list before ——
const full = '1l:leg 1c:ch 3m:a 3m:b 3m:c 2b:bf 6r:r1 6r:r2 3s:s1'
book = recordVersions({}, [deck(full)], at(0))
next = recordVersions(book, [deck('1l:leg 1c:ch 3m:x 3m:y 2b:bf 12r:r1')], at(5))
assert(is(next, full, '1l:leg 1c:ch 3m:x 3m:y 2b:bf 12r:r1'), 'an import into the deck')
next = recordVersions(book, [deck('1l:leg 1c:ch 2b:bf 6r:r1 6r:r2 3s:s1')], at(5))
assert(is(next, full, '1l:leg 1c:ch 2b:bf 6r:r1 6r:r2 3s:s1'), 'a cleared section')
assert(is(recordVersions(next, [deck(full)], at(6)), full), 'imported right back: nothing happened')
next = recordVersions(book, [deck('')], at(5))
assert(is(next, full, ''), 'an import that matched nothing empties the deck, its list stays')
assert(is(recordVersions(next, [deck(full)], at(6)), full), 'the empty list goes once there are cards again')
assert(is(recordVersions(next, [deck('3m:x 3m:y')], at(500)), full, '3m:x 3m:y'), 'also when they are others')
assert(is(recordVersions(book, [deck(full.replace('3m:a', '3m:a-alt'))], at(5)), full.replace('3m:a', '3m:a-alt')), 'a whole line in another print is an ordinary change')
assert(!('d' in recordVersions(recordVersions({}, [deck('1l:leg')], at(0)), [deck('')], at(1))), 'the first card taken out again leaves nothing')

// —— Back to an earlier list ——
const restore = (b, from, min) => {
  const d = deck(unpackList(b.d[from].cards))
  return recordVersions(keepCurrent(b, 'd'), [d], at(min))
}
book = recordVersions(recordVersions({}, [deck('3m:a')], at(0)), [deck('3m:b')], at(60))
next = restore(book, 0, 61)
assert(is(next, '3m:a', '3m:b', '3m:a'), 'back within the session: the list just left stays')
assert(is(recordVersions(next, [deck('2m:a')], at(62)), '3m:a', '3m:b', '2m:a'), 'and both stay when the session goes on')
let toggled = next
for (let i = 1; i <= 10; i++) toggled = restore(toggled, i % 2, 61 + i)
assert(is(toggled, '3m:a', '3m:b', '3m:a'), 'switching to and fro does not pile up versions')
toggled = recordVersions(recordVersions({}, [deck(full)], at(0)), [deck('3m:x 3m:y')], at(60))
for (let i = 0; i < 11; i++) toggled = restore(toggled, i % 2, 61 + i)
assert(is(toggled, full, '3m:x 3m:y', full), 'nor between lists that share nothing')
assert(is(restore(restore(book, 0, 200), 1, 400), '3m:a', '3m:b', '3m:a', '3m:b'), 'days later each step is noted')
book = recordVersions(recordVersions({}, [deck(full)], at(0)), [deck('')], at(60))
assert(is(restore(book, 0, 61), full), 'an emptied deck gets its list back')
assert(keepCurrent({}, 'd').d === undefined, 'a deck without a history is fine')

// —— Names ——
book = recordVersions(recordVersions({}, [deck('3m:a')], at(0)), [deck('3m:b')], at(60))
const named = labelVersion(book, 'd', book.d[1].from, ' Turnier Köln ')
assert(named.d[1].label === 'Turnier Köln ' && named.d[0] === book.d[0] && !book.d[1].label, 'typing a name keeps the space at its end')
assert(is(recordVersions(named, [deck('3m:c')], at(61)), '3m:a', '3m:b', '3m:c'), 'a named list stays as it is')
assert(is(recordVersions(labelVersion(named, 'd', book.d[1].from, '  '), [deck('3m:c')], at(61)), '3m:a', '3m:c'), 'without its name it is an ordinary one again')
assert(labelVersion(book, 'd', book.d[0].from, 'x'.repeat(200)).d[0].label.length === MAX_LABEL, 'names have an end')

// —— At most 40: unnamed ones go first, the first and the current one never ——
book = {}
for (let i = 0; i < 60; i++) {
  book = recordVersions(book, [deck(`1l:leg 1m:c${i}`)], at(i * 60))
  if (i === 5) book = labelVersion(book, 'd', book.d[5].from, 'Behalten')
}
assert(book.d.length === MAX_VERSIONS, `${book.d.length} versions`)
assert(book.d[0].cards.endsWith('c0') && book.d.at(-1).cards.endsWith('c59') && book.d.at(-2).cards.endsWith('c58'), 'first, current and the one just left are there')
assert(book.d[1].label === 'Behalten' && book.d[2].cards.endsWith('c22'), `the named one stays, the oldest others went: ${book.d[2].cards}`)
assert(book.d.every((v, i) => i === 0 || v.from > book.d[i - 1].from), 'still in order')
assert(book.d[0].until === at(60).toISOString() && book.d[1].until === at(6 * 60).toISOString() && !book.d[2].until, 'where versions are missing, the one before knows since when')
for (const v of book.d.slice(0, -1)) book = labelVersion(book, 'd', v.from, 'Name')
book = recordVersions(book, [deck('1l:leg 1m:last')], at(60 * 60))
assert(book.d.length === MAX_VERSIONS && book.d[0].cards.endsWith('c0') && book.d[1].cards.endsWith('c22') && book.d.at(-2).cards.endsWith('c59') && book.d.at(-1).cards.endsWith('last'), 'when all others have names, the oldest named one goes and not the list just left')

// —— Deleted decks ——
book = recordVersions({}, two, at(0))
next = recordVersions(book, [two[0]], at(1))
assert(next !== book && Object.keys(next).join() === 'x' && next.x === book.x, 'a deleted deck takes its history along')
assert(Object.keys(recordVersions(book, [], at(1))).length === 0, 'all of them')

// —— Comparing two lists ——
const line = (l) => `${l.n}${l.from ? `${l.from}>` : ''}${l.section}:${l.id}`
const diff = (a, b) => {
  const d = diffLists(typeof a === 'string' ? pack(a) : packList(a), typeof b === 'string' ? pack(b) : packList(b), byId)
  return `+${d.added.map(line).join(' ')} -${d.removed.map(line).join(' ')} ~${d.moved.map(line).join(' ')} =${d.prints.map((p) => `${p.n}:${p.from}>${p.to}`).join(' ')}`
}
const expect = (a, b, want) => assert(diff(a, b) === want, `${JSON.stringify(a)} -> ${JSON.stringify(b)}: ${diff(a, b)}, expected ${want}`)
expect('3m:a 1s:b', '1s:b 3m:a', '+ - ~ =')
expect('3m:a 2m:b', '1m:a 3m:c', '+3main:c -2main:a 2main:b ~ =')
expect('3m:a', '2m:a 1s:a', '+ - ~1main>sideboard:a =')
expect('3m:a', '2s:a', '+ -1main:a ~2main>sideboard:a =')
expect('1c:a 1m:a', '1m:a 1s:a', '+ - ~1champion>sideboard:a =')
expect('', '1l:leg 3m:a', '+1legend:leg 3main:a - ~ =')
// Rengar, Trophy Hunter: base, alt art and a reprint are one card; Rengar, Unseen is another one.
const [base, alt, reprint, other] = ['unl-120-219', 'unl-120a-219', 'ven-179-166', 'unl-024-219']
assert([base, alt, reprint, other].every((id) => byId.has(id)), 'the prints used here exist')
expect(`3m:${base}`, `1m:${base} 2m:${alt}`, `+ - ~ =2:${base}>${alt}`)
expect(`2m:${base}`, `3m:${alt}`, `+1main:${alt} - ~ =2:${base}>${alt}`)
expect(`3m:${alt}`, `1m:${base}`, `+ -2main:${alt} ~ =1:${alt}>${base}`)
expect(`2m:${base} 1m:${alt}`, `3m:${reprint}`, `+ - ~ =2:${base}>${reprint} 1:${alt}>${reprint}`)
expect(`1m:${base} 1s:${alt}`, `1m:${alt} 1s:${base}`, '+ - ~ =')
expect(`2m:${base}`, `1m:${base} 1s:${alt}`, `+ - ~1main>sideboard:${alt} =1:${base}>${alt}`)
expect(`2m:${base}`, `2m:${other}`, `+2main:${other} -2main:${base} ~ =`)
expect('6r:ogn-007-298 6r:ogn-166-298', '7r:ogn-007-298 5r:ogn-166-298', '+1rune:ogn-007-298 -1rune:ogn-166-298 ~ =')
assert(diff(`3m:${base}`, swapPrint(list(`3m:${base}`), 'main', base, alt, 2)) === `+ - ~ =2:${base}>${alt}`, 'the button "Swap to this" is no change of the list')

// —— Matches per version ——
const game = (id, at, won, lost, deckId = 'd') => ({ id, at, deckId, deck: 'Deck', legend: '', opp: '', won, lost })
/** Versions that began on the given days at noon. */
const began = (...days) => days.map((n) => ({ from: new Date(2026, 11, n, 12).toISOString(), at: new Date(2026, 11, n, 12).toISOString(), cards: `${n}ma` }))
const records = (versions, games) => { const r = versionRecords(versions, games); return versions.map((v) => { const x = r.get(v.from); return x ? `${x.wins}-${x.losses}-${x.draws}` : '' }).join(' ') }
let vs = began(5, 10, 12)
assert(records(vs, [game('1', day(1), 2, 0), game('2', day(5), 2, 0), game('3', day(9), 0, 2), game('4', day(10), 1, 1), game('5', day(24), 2, 1)]) === '1-1-0 0-0-1 1-0-0', `by day, matches before the first version belong to none: ${records(vs, [])}`)
assert(records(began(5, 20, 8), [game('1', day(10), 2, 0)]) === '  1-0-0', 'also after the clock was set back')
// Played, logged and then changed on the same evening: the match stays with the list it was played with.
book = recordVersions({}, [deck('3m:a')], at(0))
const played = [game('p', day(1), 2, 0)]
next = notePlayed(book, played)
assert(next !== book && next.d[0].closed && notePlayed(next, played) === next, 'a match closes the list it was played with, once')
next = recordVersions(next, [deck('2m:a 1m:b')], at(5))
assert(is(next, '3m:a', '2m:a 1m:b'), 'so the next change starts a new version')
next = notePlayed(next, [game('q', day(1), 0, 2)])
assert(records(next.d, [...played, game('q', day(1), 0, 2)]) === '1-0-0 0-1-0', 'two lists on one day, each with its own match')
assert(records(next.d, [game('r', day(1), 0, 2)]) === ' 0-1-0', 'without a note the day decides')
assert(records(next.d, [game('p', day(3), 2, 0)]) === ' 1-0-0', 'so it does when the match gets another day later on')
assert(records(next.d, [game('p', '2026-11-03', 2, 0)]) === ' ', 'or one from before the history')
assert(notePlayed(next, [game('s', '2026-11-30', 2, 0)]) === next, 'an older match leaves the list alone')
assert(notePlayed(next, [{ ...game('s', day(1), 2, 0), deckId: undefined }, game('s', day(1), 2, 0, 'weg')]) === next, 'so does one without a deck or of a deleted one')
assert(notePlayed(recordVersions(book, [deck('')], at(40)), played).d.at(-1).cards === '', 'nobody plays an empty deck')
// The matches of a dropped version are not put down to the one before it.
vs = began(5, 12)
vs[0].until = new Date(2026, 11, 8, 12).toISOString()
assert(records(vs, [game('1', day(7), 2, 0), game('2', day(9), 0, 2), game('3', day(12), 0, 2)]) === '1-0-0 0-1-0', `a gap in the history: ${records(vs, [game('2', day(9), 0, 2)])}`)

// —— Whatever is stored, the app starts ——
for (const raw of [null, undefined, 0, 'x', [], [1], { d: null }, { d: 'x' }, { d: {} }, { d: [null, 1, 'x', {}, { from: 'gestern', cards: '1ma' }, { from: at(0).toISOString() }, { from: at(0).toISOString(), cards: 'kaputt' }] }]) {
  assert(JSON.stringify(cleanDeckVersions(raw)) === '{}', `nothing usable in ${JSON.stringify(raw)}`)
}
const ok = { from: at(0).toISOString(), at: at(5).toISOString(), cards: '3ma 1lleg' }
const cleaned = cleanDeckVersions({ d: [ok, null, { ...ok, cards: '1mb' }, { from: at(60).toISOString(), at: 7, cards: '3ma kaputt', label: '  Name ', closed: 'ja', games: ['g', 1, null], until: 'nie' }], e: [{}] })
assert(JSON.stringify(cleaned) === JSON.stringify({ d: [ok, { from: at(60).toISOString(), at: at(60).toISOString(), cards: '3ma', label: 'Name', games: ['g'] }] }), `usable parts stay: ${JSON.stringify(cleaned)}`)
assert(JSON.stringify(cleanDeckVersions(JSON.parse(JSON.stringify(next)))) === JSON.stringify(next), 'what the app writes comes back as it was')

// —— Random evenings: no list the user left, played or named ever goes missing ——
let seed = 7
const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor((seed / 2147483648) * n) }
const pick = (a) => a[rnd(a.length)]
const ids = ['a', 'b', 'c', 'd', base, alt, reprint, other]
const randomList = () => [{ id: pick(['leg1', 'leg2']), qty: 1, section: 'legend' }, ...ids.flatMap((id) => ['main', 'sideboard'].flatMap((section) => (rnd(3) ? [] : [{ id, qty: 1 + rnd(3), section }])))]
for (let run = 0; run < 150; run++) {
  let b = {}
  let cur = []
  let min = 0
  const log = []
  /** Lists that must be somewhere in the history. */
  const must = []
  const keep = () => { if (cur.length) must.push(packList(cur)) }
  for (let step = 0; step < 60; step++) {
    const before = packList(cur)
    const op = rnd(12)
    min += 1 + rnd(5)
    if (op < 6) {
      const section = pick(['main', 'sideboard'])
      const id = pick(ids)
      const has = cur.find((c) => c.id === id && c.section === section)
      if (op === 5) cur = swapPrint(cur, section, base, alt, 3)
      else if (op < 3) cur = has ? cur.map((c) => (c === has ? { ...c, qty: c.qty + 1 } : c)) : [...cur, { id, qty: 1, section }]
      else cur = cur.map((c) => (c === has ? { ...c, qty: c.qty - 1 } : c)).filter((c) => c.qty > 0)
    } else if (op === 6) {
      keep()
      min += 30 + rnd(3000)
    } else if (op === 7) {
      const to = rnd(5) ? randomList() : []
      // Up to three copies are an ordinary change of the running session.
      if (cur.reduce((n, c) => n + Math.max(0, c.qty - (to.find((x) => x.id === c.id && x.section === c.section)?.qty ?? 0)), 0) > 3) keep()
      cur = to
    } else if (op === 8) {
      if (cur.reduce((n, c) => n + (c.section === 'main' ? c.qty : 0), 0) > 3) keep()
      cur = cur.filter((c) => c.section !== 'main')
    } else if (op === 9 && b.d) {
      keep()
      b = keepCurrent(b, 'd')
      cur = unpackList(pick(b.d).cards)
    } else if (op === 10) {
      if (cur.length) { keep(); log.push({ ...game(`g${step}`, localDay(at(min)), 2, 0), list: packList(cur) }) }
    } else if (op === 11 && b.d) {
      if (cur.length) { keep(); b = labelVersion(b, 'd', b.d.at(-1).from, `Name ${step}`) }
    }
    const d = deck(cur, { updatedAt: at(min).toISOString() })
    b = notePlayed(recordVersions(b, [d], at(min)), log)
    const why = `run ${run}, step ${step}, op ${op}: ${before} -> ${packList(cur)}: ${show(b)}`
    assert(notePlayed(recordVersions(b, [d], at(min)), log) === b, `settles at once (${why})`)
    assert(cur.length ? sameList(b.d.at(-1).cards, packList(cur)) : !b.d || !b.d.at(-1).cards, `the newest version is the deck (${why})`)
    assert(!b.d || new Set(b.d.map((v) => v.from)).size === b.d.length, `every version has its own time (${why})`)
    if ((b.d?.length ?? 0) >= MAX_VERSIONS) break
    for (const m of must) assert(b.d.some((v) => sameList(v.cards, m)), `lost ${m} (${why})`)
    for (const g of log) {
      const [from] = versionRecords(b.d, [g]).keys()
      assert(sameList(b.d.find((v) => v.from === from)?.cards ?? '', g.list), `match ${g.id} left the list ${g.list} (${why})`)
    }
  }
}

// —— 20 decks with 40 lists each: small enough to store, quick enough for every click ——
const pool = cards.filter((c) => c.types.includes('Unit') || c.types.includes('Spell'))
const bigDeck = (n) => {
  const from = n * 7
  return deck([
    { id: 'unl-183-219', qty: 1, section: 'legend' }, { id: base, qty: 1, section: 'champion' },
    ...pool.slice(from, from + 16).map((c) => ({ id: c.id, qty: 2 + (c.cn % 2), section: 'main' })),
    ...pool.slice(from + 20, from + 23).map((c) => ({ id: c.id, qty: 1, section: 'battlefield' })),
    { id: 'ogn-007-298', qty: 6, section: 'rune' }, { id: 'ogn-166-298', qty: 6, section: 'rune' },
    ...pool.slice(from + 30, from + 35).map((c) => ({ id: c.id, qty: 2, section: 'sideboard' })),
  ], { id: `deck-${n}-0000-0000-0000-000000000000` })
}
let decks = Array.from({ length: 20 }, (_, n) => bigDeck(n))
book = {}
for (let i = 0; i < 45; i++) {
  decks = decks.map((d) => ({ ...d, cards: d.cards.map((c, k) => (k === 2 + (i % 16) ? { ...c, id: pool[300 + i].id } : c)) }))
  book = recordVersions(book, decks, at(i * 60))
}
assert(Object.values(book).length === 20 && Object.values(book).every((v) => v.length === MAX_VERSIONS), 'all decks full')
const stored = JSON.stringify(book).length
assert(stored < 500_000, `${stored} characters for 20 decks with ${MAX_VERSIONS} lists, a tenth of the storage at most`)
const started = performance.now()
for (let i = 0; i < 200; i++) assert(recordVersions(book, decks, at(99999)) === book, 'unchanged')
const ms = (performance.now() - started) / 200
assert(ms < 10, `${ms.toFixed(2)} ms per unchanged call`)

// An id from an edited backup that every object inherits is a deck like any other.
for (const id of ['constructor', 'toString']) {
  const odd = { id, name: 'x', cards: [{ id: 'ogn-001-298', qty: 1, section: 'main' }], updatedAt: '2026-12-01T10:00:00.000Z' }
  if (recordVersions({}, [odd])[id]?.length !== 1) throw new Error(`deck id ${id}`)
  notePlayed({}, [{ id: 'g', at: '2026-12-02', deckId: id, deck: 'x', legend: '', opp: '', won: 1, lost: 0 }])
}

console.log('check_deckhistory ok')
