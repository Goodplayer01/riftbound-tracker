// The year is the local one, so the check needs a fixed place: the workflows run in UTC.
process.env.TZ = 'Europe/Berlin'
const { reviewYearOf, yearReview } = await import('../src/yearReview.ts')
const { cardEur } = await import('../src/copies.ts')

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)
const near = (a, b, msg) => assert(Math.abs(a - b) < 1e-9, `${msg}: ${a} instead of ${b}`)

same(['2026-11-30', '2026-12-01', '2027-01-31', '2027-02-01'].map(reviewYearOf), [null, 2026, 2026, null], 'offered in December and January')

// ---- made-up cards: a to j cost 1 to 10 €, all with a picture ----
const card = (id, name, types = ['Unit'], extra = {}) => ({ id, name, subtitle: null, code: id, cn: 1, set: 'X', setName: 'X', types, rarity: 'Common', domains: [], energy: 1, might: 1, image: `https://example.com/${id}.png`, ...extra })
const LETTERS = [...'abcdefghij']
const cards = [
  ...LETTERS.map((x) => card(x, `Card ${x}`)),
  card('rare', 'Rare One', ['Unit'], { rarity: 'Rare' }),
  card('l1', 'Hero', ['Legend'], { subtitle: 'The First' }), card('l1alt', 'Hero', ['Legend'], { subtitle: 'The First' }), card('l2', 'Rival', ['Legend'], { subtitle: 'The Other' }),
]
const byId = new Map(cards.map((c) => [c.id, c]))
const price = (low, foilLow = null) => ({ low, trend: null, foilLow, foilTrend: null, cmId: '1' })
const prices = { updatedAt: '', currency: 'EUR', source: '', cards: Object.fromEntries(LETTERS.map((x, i) => [x, price(i + 1)])) }
const own = (ids, qty = 1, foil = 0) => Object.fromEntries([...ids].map((id) => [id, { qty, foil }]))

const base = {
  year: 2026, today: '2026-12-24', byId, collection: {}, copies: {}, prices, points: [], decks: [], games: [], events: [], soldLog: [],
  foilOnly: (id) => byId.get(id)?.rarity === 'Rare',
}
/** Every number of a review has to be a real one, and none that a page is about may be zero. */
function review(over) {
  const r = yearReview({ ...base, ...over })
  JSON.stringify(r, (k, v) => { assert(typeof v !== 'number' || Number.isFinite(v), `${k} is ${v}`); return v })
  if (!r) return r
  assert(r.pages.length >= 2, 'a review has at least two pages')
  for (const p of r.pages) for (const k of ['n', 'copies', 'prints', 'rank', 'counted']) assert(p[k] !== 0, `${p.kind} shows a zero (${k})`)
  assert(r.facts.length <= 6 && r.facts.every((f) => f.n > 0 && Object.keys(f).every((k) => ['key', 'n', 'of'].includes(k))), 'the picture gets up to six plain numbers')
  return r
}
const page = (r, kind) => r?.pages.find((p) => p.kind === kind)
const kinds = (r) => r?.pages.map((p) => p.kind) ?? null

// ---- how much it takes ----
same(review({}), null, 'a fresh install has no review')
same(review({ collection: own('abcdefghi') }), null, 'nine cards are not enough')
same(review({ collection: own(LETTERS) }), null, 'one page is no review')
const g = (id, at, won, lost, over = {}) => ({ id, at, deck: '', legend: '', opp: '', won, lost, ...over })
const three = [g('3', '2026-12-03', 1, 2), g('2', '2026-12-02', 2, 0), g('1', '2026-12-01', 2, 0)]
const small = review({ collection: own(LETTERS), games: three })
same(kinds(small), ['matches', 'collection'], 'three matches and ten cards make two pages')
same([small.running, small.facts.map((f) => [f.key, f.n])], [true, [['matches', 3], ['copies', 10], ['prints', 10]]], 'the picture only counts what is there')
same(review({ collection: own(LETTERS), games: three.slice(1) }), null, 'two matches are no page')
same(review({ year: 2025, collection: own(LETTERS), games: three }), null, 'matches of another year do not count')

// ---- the own log ----
const many = (results, over) => results.map(([won, lost], i) => g(String(i), `2026-${String(9 + Math.floor(i / 4)).padStart(2, '0')}-${String(10 + i).padStart(2, '0')}`, won, lost, over?.(i))).reverse()
const W = [2, 0], L = [0, 2], D = [1, 1]
const logged = review({ collection: own(LETTERS), games: many([W, W, L, W, W, D, W, W, W, L]) })
same(page(logged, 'matches'), {
  kind: 'matches', official: false, since: false, n: 10, events: 0,
  months: [{ month: 8, n: 4 }, { month: 9, n: 4 }, { month: 10, n: 2 }, { month: 11, n: 0 }], busiest: { months: [8, 9], n: 4, all: false },
}, 'months from the first match to the running one, a tie names both')
const rec = page(logged, 'record')
same([rec.record.wins, rec.record.losses, rec.record.draws, rec.record.wr], [7, 2, 1, 7 / 9], 'draws stay out of the win rate')
same(rec.results.join(' '), 'win win loss win win draw win win win loss', 'in the order they were played')
same(rec.run, { n: 3, start: 6, from: '2026-10-16', to: '2026-11-18' }, 'a draw ends a run of wins')
same(page(review({ collection: own(LETTERS), games: many([W, W, W, L, W, W, W]) }), 'record').run.start, 4, 'of two equal runs the later one')
same(page(review({ collection: own(LETTERS), games: many([W, W, L, W, W, L]) }), 'record').run, null, 'two wins are no run')
same(page(review({ collection: own(LETTERS), games: many([W, W, W, L, D, D]) }), 'record'), undefined, 'four decided matches make no win rate')
same(page(review({ collection: own(LETTERS), games: many([L, L, L, L, L, D]) }), 'record'), undefined, 'no win, no page with 0 %')
same(page(small, 'matches').busiest, { months: [11], n: 3, all: true }, 'everything in one month')
same(page(small, 'matches').months, [{ month: 11, n: 3 }], 'one month, one column')
// Matches of one day keep the order they were logged in, the newest first.
same(page(review({ collection: own(LETTERS), games: [L, W, W, W, L].map(([a, b], i) => g(String(i), '2026-12-01', a, b)) }), 'record').run.n, 3, 'order within a day')

// ---- the Legend ----
const hero = (i, over = {}) => ({ deckId: 'd1', deck: 'Old name', legend: 'Hero, The First', opp: i % 2 ? 'Rival, The Other' : 'Card a', ...over })
const decks = [{ id: 'd1', name: 'New name', updatedAt: '', cards: [{ id: 'l1alt', qty: 1, section: 'legend' }] }]
const legendOf = (results, over, more = {}) => page(review({ collection: own(LETTERS), decks, games: many(results, (i) => hero(i, over?.(i))), ...more }), 'legend')
let hl = legendOf([W, W, L, W, W, L, L, W])
same([hl.name, hl.n, hl.of, hl.deck, hl.card.id], ['Hero, The First', 8, 8, { name: 'New name', always: true }, 'l1alt'], 'the deck by its current name, the Legend in the print it is played in')
same([hl.best.opp, hl.best.record.wins, hl.best.record.losses], ['Rival, The Other', 3, 1], 'the best matchup, not the even one')
hl = legendOf([W, L, L, W, L, W, L, L], undefined, { decks: [] })
same([hl.best, hl.deck.name, hl.card.id], [null, 'Old name', 'l1'], 'more losses than wins are no best matchup, a deleted deck keeps its name, the ordinary print stands in')
same(legendOf([W, W, W, D, D, D], (i) => ({ opp: i < 2 ? 'Rival, The Other' : 'Card a' })), { ...hl, n: 6, of: 6, deck: { name: 'New name', always: true }, best: null, card: byId.get('l1alt') }, 'two or fewer decided matches are no matchup')
hl = legendOf([W, W, W, W, W], (i) => (i < 3 ? { deckId: undefined, deck: ['A', 'B', ''][i] } : { legend: '' }))
same([hl.n, hl.of, hl.deck], [3, 5, null], 'a deck used less than half of the time is not named')
same(legendOf([W, W, W], (i) => (i ? {} : { legend: '' })), undefined, 'two matches with a Legend are too few')

// ---- official events ----
const ev = (id, at, results, over = {}) => ({ id, at, name: `Event ${id}`, store: 'Shop A', rank: null, of: 0, matches: results.map(([won, lost], i) => ({ id: `${id}-${i}`, at, opp: `P${id}${i}`, won, lost, round: i + 1 })), ...over })
const cardsOnly = { collection: own(LETTERS) }
// Midnight in Berlin is 23:00 UTC in winter.
const newYear = ev('9', '2026-12-31T23:30:00.000Z', [W, W, W])
same(page(review({ ...cardsOnly, events: [newYear], games: three }), 'matches').official, false, 'half past midnight on 1 January belongs to the new year, the log stands in')
same(page(review({ ...cardsOnly, year: 2027, today: '2027-01-15', events: [newYear] }), 'matches').months, [{ month: 0, n: 3 }], 'and is there in January of that one')
same(page(review({ ...cardsOnly, events: [ev('0', '2025-12-31T23:30:00.000Z', [W, W, W])] }), 'matches').since, false, 'the year begins at local midnight, older events lift the note about the platform')
const season = [
  ev('4', '2026-12-05T17:00:00.000Z', [W, W, L], { rank: 2, of: 16, store: 'Shop B' }),
  ev('3', '2026-11-20T17:00:00.000Z', [L, W, W], { rank: 1, of: 8 }),
  ev('2', '2026-10-10T17:00:00.000Z', [W, D], { rank: 1, of: 12, store: 'Shop B' }),
  ev('1', '2026-10-03T17:00:00.000Z', [W], { rank: 5, of: 6 }),
]
season[0].matches[0].opp = 'Mira'
season[2].matches[1].opp = 'mira'
const official = review({ ...cardsOnly, events: season, games: three })
same(page(official, 'matches'), { kind: 'matches', official: true, since: true, n: 9, events: 4, months: [{ month: 9, n: 3 }, { month: 10, n: 3 }, { month: 11, n: 3 }], busiest: { months: [9, 10, 11], n: 3, all: false } }, 'official matches go before the log')
same(page(official, 'record').run, { n: 4, start: 4, from: '2026-11-20', to: '2026-12-05' }, 'a run goes on over events')
same(page(official, 'finish'), { kind: 'finish', rank: 1, of: 12, times: 2, at: '2026-10-10', name: 'Event 2', store: 'Shop B' }, 'the best place in the bigger field, and how often')
same(page(official, 'people'), { kind: 'people', store: { name: 'Shop B', n: 2 }, opp: { name: 'Mira', record: { wins: 1, losses: 0, draws: 1, n: 2, wr: 1 } } }, 'the later store of a tie, one player in two spellings')
same(official.facts.map((f) => [f.key, f.n, f.of]), [['matches', 9, undefined], ['winRate', 75, undefined], ['place', 1, 12], ['run', 4, undefined], ['events', 4, undefined], ['copies', 10, undefined]], 'six numbers for the picture')
assert(!/Shop|Event \d|mira|P\d/i.test(JSON.stringify([official.facts, official.top, official.lights])), 'no store, event or player goes to the picture')
const few = review({ ...cardsOnly, events: [ev('1', '2026-12-05T17:00:00.000Z', [W, W], { rank: 1, of: 8 })], games: three })
same([page(few, 'matches').official, page(few, 'matches').n, page(few, 'matches').events, page(few, 'finish').rank], [false, 3, 0, 1], 'two official matches do not hide the log, the place still counts')
same(kinds(review({ ...cardsOnly, events: [ev('1', '2026-12-05T17:00:00.000Z', [L, L, L], { rank: 5, of: 8 })] })), ['matches', 'collection'], 'a place in the lower half, one store and nobody twice: no pages for them')
same(page(review({ ...cardsOnly, events: [ev('1', '2026-12-05T17:00:00.000Z', [W, W, W], { rank: 3, of: 20 }), ev('2', '2026-12-06T17:00:00.000Z', [W, W, W], { rank: 2, of: 3 })] }), 'finish'), undefined, 'never a third place as the best one after a second')
const old = ev('elo:1', '2026-08-01T12:00:00.000Z', [W, W, W], { name: '', store: '' })
old.matches.forEach((m) => { m.opp = '' })
same([kinds(review({ ...cardsOnly, events: [old, { ...old, id: 'elo:2' }] })), page(review({ ...cardsOnly, events: [old] }), 'matches').since], [['matches', 'record', 'collection'], false], 'old events without names name nobody')

// ---- the collection ----
const copies = {
  j: [{ id: 'x1', foil: false, n: 1, lang: 'EN', cond: 'PO', buy: 4, at: '2026-05-01', from: 'Shop A' }],
  a: [{ id: 'x2', foil: false, n: 2, lang: 'EN', cond: 'NM', buy: null, at: '2026-05-02' }],
  b: [{ id: 'x3', foil: false, n: 1, lang: 'EN', cond: 'NM', buy: 7, at: '2025-12-31' }],
  c: [{ id: 'x4', foil: false, n: 1, lang: 'EN', cond: 'NM', buy: null, pulled: true, at: '2026-05-03' }],
  d: [{ id: 'x5', foil: false, n: 1, lang: 'EN', cond: 'NM', buy: 7 }],
}
const collection = { ...own('abcdefghij', 2), rare: { qty: 0, foil: 1 }, gone: { qty: 0, foil: 0 }, unknown: { qty: 1, foil: 0 }, l1: { qty: 1, foil: 0 }, l1alt: { qty: 1, foil: 0 } }
const book = { ...prices, cards: { ...prices.cards, a: price(0.4), rare: price(2, 30) } }
const sale = (at, n, eur, cardId) => ({ id: at, at, name: 'x', foil: false, n, eur, cost: null, ...(cardId ? { cardId } : {}) })
const soldLog = [sale('2027-01-02', 9, 90), sale('2026-12-31', 2, 10, 'b'), sale('2026-06-01', 1, 8, 'h'), sale('2026-01-01', 1, null), sale('2025-12-31', 9, 90)]
const full = { collection, copies, prices: book, soldLog }
const rich = review(full)
const coll = page(rich, 'collection')
same([coll.copies, coll.prints], [24, 14], 'copies and prints, empty entries left out')
near(coll.eur, Object.entries(collection).reduce((s, [id, o]) => s + cardEur(copies[id], o, base.foilOnly(id), book.cards[id]), 0), 'the value is the one the sidebar shows')
near(coll.eur, 2 * 0.4 + 2 * (2 + 3 + 4 + 5 + 6 + 7 + 8 + 9) + 10 + 10 * 0.3 + 30, 'and adds up by hand')
same(coll.top.map((w) => [w.card.id, w.foil, w.eur]), [['rare', true, 30], ['j', false, 10], ['i', false, 9], ['h', false, 8], ['g', false, 7]], 'the five most valuable, by their best copy')
same(page(review({ collection: { ...own('abcdefghi'), j: { qty: 1, foil: 0 } }, prices: { ...prices, cards: { a: price(0.5) } }, games: three }), 'collection').top, [], 'nothing under one Euro is a valuable card')
same([rich.top.id, rich.lights.length, rich.lights.filter((c) => c.name === 'Hero').length], ['rare', 11, 0], 'lights: priced cards, dearest first')
same(rich.facts.map((f) => [f.key, f.n]), [['copies', 24], ['prints', 14]], 'one foil and one Legend are no numbers to show')
const noPrices = review({ ...full, prices: null })
same([page(noPrices, 'collection').eur, page(noPrices, 'collection').top, noPrices.top, noPrices.lights], [0, [], undefined, []], 'without prices there is no value and no top card')

// ---- bought and sold ----
const moves = page(rich, 'moves')
same([moves.bought.n, moves.bought.eur, moves.bought.open, moves.bought.cards.map((c) => c.id)], [3, 4, 2, ['j', 'a']], 'bought with a day in the year; pulled ones, older ones and those without a day stay out')
same([moves.sold.n, moves.sold.eur, moves.sold.open, moves.sold.cards.map((c) => c.id)], [4, 18, 1, ['h', 'b']], 'sold from 1 January to 31 December, a missing price is counted as open')
same([page(review({ collection, soldLog: [soldLog[1], soldLog[2]], games: three }), 'moves').bought], [null], 'nothing bought, no zero')
same(page(review({ collection, games: three, soldLog: [soldLog[1]] }), 'moves'), undefined, 'two cards are no page')

// ---- the prices ----
const at = (day, n, f = {}) => ({ at: `${day}T11:00:00.000Z`, n, f })
const all = (x) => Object.fromEntries(LETTERS.map((id, i) => [id, (i + 1) * x]))
const points = [
  at('2025-12-30', all(100)),
  at('2026-10-23', all(1), { rare: 20 }),
  at('2026-11-21', { ...all(2), j: undefined, k: 5 }, { rare: 90 }),
  at('2026-12-31', { ...all(1), a: 0.4, j: 30, k: 9 }, { rare: 30 }),
  at('2027-01-14', all(50)),
]
const priced = page(review({ ...full, points }), 'prices')
same(priced.line.map((p) => p.at.slice(0, 10)), ['2026-10-23', '2026-11-21', '2026-12-31'], 'only the snapshots of the year, also when it is over')
const rest = 2 * (2 + 3 + 4 + 5 + 6 + 7 + 8 + 9)
near(priced.line[0].eur, 2 + rest + 10 * 1.3 + 20, 'copies of today at the first prices, condition included')
near(priced.line[1].eur, 4 + 2 * rest + 10 * 1.3 + 90, 'a card missing in between keeps its last price')
near(priced.line[2].eur, 0.8 + rest + 30 * 1.3 + 30, 'and at the last prices')
same([priced.counted, priced.copies], [21, 24], 'cards without a price on both days are left out and counted')
same(priced.rest, 0, 'they are worth nothing here')
same(page(review({ ...full, points: points.map((p) => ({ ...p, n: { ...p.n, i: undefined } })) }), 'prices').rest, 18, 'two copies at 9 € without an old price: that is what the line lacks')
same([priced.riser.card.id, priced.riser.from, priced.riser.eur], ['j', 10, 30], 'the biggest riser per copy')
same(page(review({ ...full, points: [at('2026-09-28', all(9)), at('2026-10-21', all(9)), ...points.slice(1)] }), 'prices').line[0].at.slice(0, 10), '2026-10-23', 'nothing from before the price source changed')
const twoPoints = (a, b, over) => page(review({ ...full, points: [a, b], ...over }), 'prices')
same(twoPoints(at('2026-10-23', all(1)), at('2026-12-24', all(1), { rare: 30 }))?.line, undefined, 'a foil price that turns up late is no rise')
same(twoPoints(at('2026-10-23', { ...all(1), rare: 5 }), at('2026-12-24', { ...all(1), rare: 5 }, { rare: 30 })), undefined, 'nor is a foil price after a normal one')
same(twoPoints(at('2026-10-23', { ...all(1), rare: 5 }), at('2026-12-24', { ...all(1), rare: 8 })).riser.from, 5, 'a foil at the normal price on both days counts')
same(twoPoints(at('2026-12-11', all(1)), at('2026-12-24', all(2))), undefined, 'less than two weeks say nothing')
same(twoPoints(at('2026-10-23', all(1)), at('2026-12-24', { ...all(1), a: 1.4 })), undefined, 'no movement, no page')
const down = twoPoints(at('2026-10-23', all(2)), at('2026-12-24', all(1)))
assert(down.line[1].eur < down.line[0].eur && down.riser === null, 'falling prices have no riser')
same(twoPoints(at('2026-10-23', all(1)), at('2026-12-24', all(3)), { collection: own('a'), soldLog }), undefined, 'a handful of cents is no page')

// ---- the year seen in January, the summer, broken data ----
const january = review({ ...full, today: '2027-01-15', points, events: season, games: many([W, W, L, W, W, D, W, W, W, L], (i) => hero(i)), decks })
same([january.running, january.year, kinds(january)], [false, 2026, ['matches', 'record', 'finish', 'people', 'legend', 'collection', 'prices', 'moves']], 'last year with everything')
same(page(january, 'matches').months.length, 3, 'October to December')
same([january.top.id, january.lights[0].id], ['rare', 'l1alt'], 'the picture shows the dearest card, the Legend lights the first pages')
same(page(review({ ...cardsOnly, today: '2027-01-15', games: [g('1', '2026-02-01', 2, 0), g('2', '2026-02-02', 2, 0), g('3', '2026-02-03', 2, 0)] }), 'matches').months.length, 11, 'a finished year runs to December')
same(page(review({ ...cardsOnly, year: 2027, today: '2027-06-15', games: three.map((x) => ({ ...x, at: '2027-04-01' })) }), 'matches').months.map((m) => m.month), [3, 4, 5], 'in June it ends in June')
review({ ...full, points: [{ at: 'x', n: {}, f: {} }, ...points], events: [ev('1', 'gestern', [W, W, W]), ...season], soldLog: [sale('', 3, 1), ...soldLog] })

// ---- a big one, fast ----
const crowd = Array.from({ length: 1700 }, (_, i) => card(`c${i}`, `Crowd ${i}`))
const crowdById = new Map(crowd.map((c) => [c.id, c]))
const crowdPrices = Object.fromEntries(crowd.map((c, i) => [c.id, 1 + (i % 50)]))
const t0 = performance.now()
const big = yearReview({
  ...base, byId: crowdById, collection: own(crowdById.keys(), 3), prices: { ...prices, cards: Object.fromEntries(crowd.map((c, i) => [c.id, price(2 + (i % 50))])) },
  points: Array.from({ length: 140 }, (_, i) => at(new Date(Date.UTC(2026, 0, 5) + i * 2.5 * 86400000).toISOString().slice(0, 10), Object.fromEntries(Object.entries(crowdPrices).map(([id, x]) => [id, x + i / 100])))),
  games: Array.from({ length: 500 }, (_, i) => g(String(i), `2026-${String(12 - Math.floor(i / 42)).padStart(2, '0')}-11`, i % 3 ? 2 : 0, 1, { legend: 'Hero, The First', opp: `Card ${i % 40}` })),
})
assert(big.pages.length === 5 && performance.now() - t0 < 1000, `500 matches and 5100 copies over 140 snapshots took ${Math.round(performance.now() - t0)} ms`)

console.log('check_yearreview ok')
