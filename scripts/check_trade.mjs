import { cardInvest, cleanCopyBook, lotCost, lotSource, plainLot, unsourcedCopies, withCount, withSource } from '../src/copies.ts'
import { cleanSoldLog, entryProfit, takeCopies } from '../src/soldLog.ts'
import { bookTrade, endTrades, entryEach, maybeTraded } from '../src/trade.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)
let k = 0
const rules = { foilOnly: (id) => id.startsWith('foil'), nameOf: (id) => id.toUpperCase(), newId: () => `e${k++}` }
const frozen = (x) => { if (x && typeof x === 'object') { Object.values(x).forEach(frozen); Object.freeze(x) } return x }

// Yone (new) for two Defy and one foil: they leave the collection and the list of cards for sale.
const shelf = frozen({
  collection: { defy: { qty: 3, foil: 0 }, foilA: { qty: 0, foil: 1 }, other: { qty: 1, foil: 0 } },
  copies: { defy: [{ id: 'd', foil: false, n: 2, lang: 'EN', cond: 'NM', buy: 1.5 }], foilA: [{ id: 'f', foil: true, n: 1, lang: 'EN', cond: 'NM', buy: null, pulled: true }] },
  soldLog: [
    { id: 'old', at: '2026-12-26', cardId: 'cleave', name: 'Cleave', foil: false, n: 3, eur: 10, cost: 3 },
    { id: 'cm', at: '2026-12-20', cardId: 'cleave', name: 'Cleave', foil: false, n: 1, eur: 4, cost: 1, fee: 0.2 },
  ],
  saleList: { defy: 3, foilA: 1 },
})
const lot = plainLot('y', true, 1)
const given = [{ id: 'defy', n: 2, foil: false, eur: 3 }, { id: 'foilA', n: 1, foil: true, eur: 6 }]
const trade = { id: 'yone', lot, add: true, given, from: ' Jonas ', at: '2026-12-31', take: true }
const a = bookTrade(shelf, trade, rules)
same(a.collection, { defy: { qty: 1, foil: 0 }, other: { qty: 1, foil: 0 }, yone: { qty: 0, foil: 1 } }, 'given cards leave, the received one joins')
same(a.saleList, { defy: 1 }, 'they leave the list of cards for sale too')
same(a.gone, [{ id: 'defy', n: 2 }, { id: 'foilA', n: 1 }], 'what left')
same(a.copies.yone, [{ id: 'y', foil: true, n: 1, lang: 'EN', cond: 'NM', buy: 12, traded: given, from: 'Jonas', at: '2026-12-31' }], 'the received copy cost what the given ones were worth')
assert(lotSource(a.copies.yone[0]) === 'traded' && lotCost(a.copies.yone[0]) === 12, 'its source is the trade')
// One of the two bought for 1.50 € and the one without details (those go first, so that is one of each).
const defy = a.soldLog.filter((e) => e.cardId === 'defy')
same(defy.map((e) => [e.n, e.eur, e.cost, e.traded]), [[1, 3, 1.5, { id: 'yone', lot: 'y' }], [1, 3, null, { id: 'yone', lot: 'y' }]], 'sold for their worth, each with its own cost')
assert(entryProfit(defy[0]) === 1.5 && a.soldLog.find((e) => e.cardId === 'foilA').pulled, 'profit and source go along')
same(a.copies.defy, [{ id: 'd', foil: false, n: 1, lang: 'EN', cond: 'NM', buy: 1.5 }], 'the rest of the lot stays')
same(a.soldLog.slice(-2), shelf.soldLog, 'the log before stays as it was')

// Nothing leaves without the switch, and never more than there is.
const b = bookTrade(shelf, { ...trade, take: false }, rules)
assert(b.gone.length === 0 && b.collection.defy.qty === 3 && b.soldLog.length === 2 && b.copies.yone[0].buy === 12, 'only the source')
const c = bookTrade(shelf, { ...trade, given: [{ id: 'defy', n: 5, foil: false, eur: 1 }, { id: 'gone', n: 1, foil: false, eur: 2 }] }, rules)
assert(c.gone.length === 1 && c.gone[0].n === 3 && !c.collection.defy && !('gone' in c.collection) && !c.copies.defy && c.copies.yone[0].buy === 7, 'at most the owned copies leave, all of them count')

// A sale in person that was the trade: linked, not booked again. Cardmarket sales are no candidates.
assert(maybeTraded(shelf.soldLog[0]) && !maybeTraded(shelf.soldLog[1]) && entryEach(shelf.soldLog[0]) === 3.33, 'sold in person')
const d = bookTrade(shelf, { ...trade, given: [{ id: 'cleave', n: 3, foil: false, eur: 3.33, log: 'old' }] }, rules)
assert(d.soldLog.length === 2 && d.soldLog[0].eur === 10 && d.soldLog[0].traded.id === 'yone' && !d.soldLog[1].traded && !maybeTraded(d.soldLog[0]), 'the entry keeps its exact amount')
assert(bookTrade(shelf, { ...trade, given: [{ id: 'cleave', n: 3, foil: false, eur: 4, log: 'old' }] }, rules).soldLog[0].eur === 12, 'another worth goes into the entry')

// Changing the trade: new worth and one more card; what left before does not leave twice, what was wrong is let go.
const opened = (l) => l.traded.map((g) => ({ ...g, had: true }))
const [y] = a.copies.yone
const e = bookTrade(a, { ...trade, lot: y, add: false, given: [...opened(y).map((g) => (g.id === 'defy' ? { ...g, eur: 4 } : g)), { id: 'other', n: 1, foil: false, eur: 1 }] }, rules)
same(e.gone, [{ id: 'other', n: 1 }], 'only the new one leaves')
assert(e.copies.yone.length === 1 && e.copies.yone[0].buy === 15 && e.collection.yone.foil === 1 && e.collection.defy.qty === 1, 'the received copies are counted once')
assert(e.soldLog.filter((x) => x.cardId === 'defy').every((x) => x.eur === 4), 'the log follows the new worth')
const f = bookTrade(a, { ...trade, lot: y, add: false, given: opened(y).filter((g) => g.id !== 'defy') }, rules)
assert(f.soldLog.filter((x) => x.cardId === 'defy').every((x) => !x.traded) && f.soldLog.find((x) => x.cardId === 'foilA').traded && f.copies.yone[0].buy === 6, 'a card taken out of the trade stays sold')
const again = bookTrade(a, { ...trade, lot: y, add: false, given: [...opened(y), { id: 'defy', n: 1, foil: false, eur: 3 }] }, rules)
same(again.copies.yone[0].traded[0], { id: 'defy', n: 3, foil: false, eur: 3 }, 'one more of the same card joins its line')

// Bought after all, or without details again: what was given stays sold and is free for another trade.
for (const lots of [[withSource(y, 'bought')], []]) {
  const freed = endTrades(a.soldLog, a.copies.yone, lots)
  assert(freed.length === a.soldLog.length && freed.every((x) => !x.traded) && maybeTraded(freed[0]), 'no trade any more')
}
assert(endTrades(a.soldLog, a.copies.yone, [withCount(y, 2)]) === a.soldLog && endTrades(a.soldLog, undefined, []) === a.soldLog, 'another count is no other source')

// Two copies for one card: each carries half. With another count the parts change, after a sale they do not.
const two = bookTrade(shelf, { ...trade, lot: plainLot('y', true, 2), given: [{ id: 'defy', n: 1, foil: false, eur: 10.01 }] }, rules)
assert(two.collection.yone.foil === 2 && two.copies.yone[0].buy === 5.01, 'half each')
const three = withCount(two.copies.yone[0], 3)
assert(three.buy === 3.34 && withCount(three, 1).buy === 10.01, 'the parts add up to the same worth again')
assert(withCount({ ...plainLot('b', false, 1), buy: 4 }, 2).buy === 4, 'a bought copy keeps its price')
const left = takeCopies(two.copies.yone, two.collection.yone, true, { y: 1 })
assert(left.lots[0].n === 1 && left.lots[0].buy === 5.01 && withCount(left.lots[0], 1).buy === 5.01, 'the sold copy took its half along')
const after = bookTrade({ ...two, copies: { yone: left.lots } }, { ...trade, lot: left.lots[0], add: false, given: [{ id: 'defy', n: 1, foil: false, eur: 20, had: true }] }, rules)
assert(Math.abs(after.copies.yone[0].buy - 10) < 0.02, `half of the new worth: ${after.copies.yone[0].buy}`)

// The same card both ways: the received copy is never the one that leaves, and the lots keep their order.
const own = { collection: { x: { qty: 2, foil: 0 } }, copies: { x: [{ ...plainLot('de', false, 1), lang: 'DE' }, { ...plainLot('en', false, 1), buy: 2 }] }, soldLog: [], saleList: {} }
const swap = bookTrade(own, { ...trade, id: 'x', lot: own.copies.x[0], add: false, given: [{ id: 'x', n: 2, foil: false, eur: 2 }] }, rules)
assert(swap.gone[0].n === 1 && swap.collection.x.qty === 1 && swap.copies.x.length === 1 && swap.copies.x[0].lang === 'DE' && swap.copies.x[0].buy === 4, 'the German one stays')
const order = bookTrade(own, { ...trade, id: 'x', lot: own.copies.x[0], add: false, given: [{ id: 'gone', n: 1, foil: false, eur: 2 }] }, rules)
assert(order.copies.x.map((l) => l.id).join() === 'de,en', 'a lot that changes its source keeps its place')

// Unknown worth stays unknown; the source is known all the same.
const free = bookTrade(shelf, { ...trade, given: [{ id: 'gone', n: 1, foil: false, eur: null }] }, rules).copies.yone[0]
assert(free.buy === null && unsourcedCopies([free], { qty: 0, foil: 1 }, true, { foilLow: 20 }, 1) === 0 && cardInvest([free], { qty: 0, foil: 1 }, true, { foilLow: 20 }).copies === 0, 'no worth, no cost, nothing left to ask')

// Storage: trades survive the cleaners, broken parts do not; another source forgets the cards.
const stored = cleanCopyBook(JSON.parse(JSON.stringify({ yone: [y], bad: [{ id: 'b', n: 1, buy: 3, traded: [{ id: 'defy', n: '2', eur: -1 }, { n: 1 }, null, 'x'] }], pulled: [{ id: 'p', n: 1, pulled: true, traded: [{ id: 'defy', n: 1 }] }] })))
same(stored.yone[0], y, 'a traded lot comes back as it was')
same(stored.bad[0].traded, [{ id: 'defy', n: 2, foil: false, eur: null }], 'broken given cards are dropped')
assert(!('traded' in stored.pulled[0]) && !('traded' in withSource(y, 'bought')) && withSource(y, 'bought').buy === null, 'one source at a time')
same(cleanSoldLog(JSON.parse(JSON.stringify(a.soldLog))), a.soldLog, 'the log comes back as it was')
assert(!('traded' in cleanSoldLog([{ ...a.soldLog[0], traded: { id: 5 } }])[0]), 'a broken link is dropped')

console.log('ok')
