import { applyTrade, canBook, tradeBalance } from '../src/trade.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const near = (a, b) => Math.abs(a - b) < 0.005

let k = 0
const o = { foilOnly: (id) => id === 'epic', nameOf: (id) => id.toUpperCase(), note: 'Trade: Tim', newId: () => `n${k++}` }
const state = () => ({
  collection: { a: { qty: 3, foil: 1 }, epic: { qty: 0, foil: 1 }, keep: { qty: 2, foil: 0 } },
  copies: { a: [{ id: 'l1', foil: false, n: 1, lang: 'EN', cond: 'NM', buy: 4 }], epic: [{ id: 'l2', foil: true, n: 1, lang: 'EN', cond: 'NM', buy: 40 }] },
})
const sum = (xs) => xs.reduce((s, x) => s + x, 0)

// An Epic bought for 40 € goes for two cards worth 90 € plus 15 € in cash.
const trade = { give: [{ id: 'epic', n: 1, foil: true, price: 100 }], take: [{ id: 'x', n: 2, foil: false, price: 30 }, { id: 'y', n: 1, foil: true, price: 30 }], pay: null, get: 15, with: 'Tim', at: '2026-12-22' }
const b = tradeBalance(trade)
assert(b.give === 100 && b.take === 105 && b.diff === 5 && near(b.pct, 5 / 105), JSON.stringify(b))
assert(canBook(trade), 'cards and prices on both sides')
assert(!canBook({ ...trade, take: [] }) && !canBook({ ...trade, take: [{ id: 'x', n: 1, foil: false, price: null }] }), 'an empty side or a missing price cannot be booked')

const before = state()
const r = applyTrade(before, trade, o)
assert(!r.collection.epic && !r.copies.epic, 'the given card is gone, details too')
assert(r.collection.x.qty === 2 && r.collection.y.foil === 1 && r.collection.keep.qty === 2, 'the new cards join')
assert(r.copies.x[0].buy === 30 && r.copies.x[0].from === 'Tim' && r.copies.x[0].at === '2026-12-22', 'at their trade value, with name and day')
assert(r.entries.length === 1 && r.entries[0].eur === 105 && r.entries[0].cost === 40 && r.entries[0].note === 'Trade: Tim', `logged for what came back: ${JSON.stringify(r.entries)}`)
assert(before.collection.epic.foil === 1 && before.copies.epic.length === 1, 'the old state is not changed')

// Several copies: those without details go first, the parts add up to the cent.
const many = applyTrade(state(), { ...trade, give: [{ id: 'a', n: 3, foil: false, price: 3.33 }, { id: 'a', n: 1, foil: true, price: 7 }], take: [{ id: 'x', n: 1, foil: false, price: 10 }], get: null }, o)
assert(!many.collection.a, 'normal and foil copies both left')
assert(near(sum(many.entries.map((e) => e.eur)), 10) && sum(many.entries.map((e) => e.n)) === 4, `parts add up: ${many.entries.map((e) => e.eur)}`)
assert(many.entries.filter((e) => e.cost != null).length === 1, 'only the bought copy knows its cost')
const one = applyTrade(state(), { ...trade, give: [{ id: 'a', n: 1, foil: false, price: 3 }] }, o)
assert(one.collection.a.qty === 2 && one.collection.a.foil === 1 && one.copies.a[0].id === 'l1', 'the copy without details leaves first')

// Paying more money than the new cards are worth: the money is their cost, the given card brought nothing.
const dear = applyTrade(state(), { ...trade, give: [{ id: 'a', n: 1, foil: false, price: 10 }], take: [{ id: 'x', n: 2, foil: false, price: 30 }], pay: 100, get: null }, o)
assert(dear.entries[0].eur === 0 && dear.copies.x[0].buy === 50, `money beyond the cards' value: ${dear.copies.x[0].buy}`)
// Money and cards for a better card.
const up = applyTrade(state(), { ...trade, give: [{ id: 'a', n: 1, foil: false, price: 10 }], take: [{ id: 'x', n: 1, foil: false, price: 60 }], pay: 50, get: null }, o)
assert(up.entries[0].eur === 10 && up.copies.x[0].buy === 60, 'card plus money for a better card')

console.log('check_trade ok')
