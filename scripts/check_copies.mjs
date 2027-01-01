import { addSourced, cardEur, cardInvest, cleanCopyBook, dearest, fitLots, lotCost, packShare, parseEur, soldGroups, splitLot, unsourced, withSource } from '../src/copies.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

const lot = (id, foil, n, buy, cond = 'NM') => ({ id, foil, n, lang: 'EN', cond, buy })
const a = lot('a', false, 2, 1.5)
const b = lot('b', false, 2, 3)

// Fewer copies owned than the lots describe: earlier lots stay, later ones shrink or go.
let fitted = fitLots([a, b], { qty: 3, foil: 0 }, false)
assert(fitted.length === 2 && fitted[0] === a && fitted[1].n === 1 && fitted[1].buy === 3, 'trim from the end')
fitted = fitLots([a, b], { qty: 0, foil: 0 }, false)
assert(fitted.length === 0, 'nothing owned drops every lot')
const same = [a, b]
assert(fitLots(same, { qty: 9, foil: 0 }, false) === same, 'unchanged lots keep the same array')

// Foil only cards: every copy counts as foil, a normal lot turns foil.
fitted = fitLots([a], { qty: 2, foil: 0 }, true)
assert(fitted.length === 1 && fitted[0].foil === true && fitted[0].n === 2, 'foil only lot')

// Selling: copies without details go first, then lots from the end.
let sold = soldGroups([a, b], { qty: 5, foil: 0 }, false, false, 2)
assert(sold.length === 2 && !sold[0].lot && sold[0].n === 1 && sold[1].lot === b && sold[1].n === 1, 'sell order')
sold = soldGroups([a], { qty: 1, foil: 0 }, false, false, 3)
assert(sold.reduce((s, g) => s + g.n, 0) === 3 && sold.at(-1).buy === null, 'oversell pads with plain copies')

// Value: condition factor applies, copies without a lot count as NM.
const price = { low: 10 }
assert(cardEur([lot('c', false, 1, null, 'LP')], { qty: 2, foil: 0 }, false, price) === 10 * 0.6 + 10, 'condition value')
const inv = cardInvest([a], { qty: 3, foil: 0 }, false, price)
assert(inv.copies === 2 && inv.paid === 3 && inv.worth === 20, 'invest only counts lots with a price')

// Stored data from older versions or hand edits.
const book = cleanCopyBook({ x: [{ n: '2', foil: 1, lang: 'XX', cond: 'bad', buy: -1 }, { n: 0 }], y: 'junk' })
assert(book.x.length === 1 && book.x[0].n === 2 && book.x[0].foil && book.x[0].lang === 'EN' && book.x[0].cond === 'NM' && book.x[0].buy === null, 'clean book')
assert(!('y' in book), 'drop non arrays')

// Pulled copies: kept by the cleaner without a price, counted in the value but not in paid / profit.
const pulledBook = cleanCopyBook({ p: [{ id: 'p', n: 1, pulled: true, buy: 5 }, { id: 'q', n: 1, buy: 2 }] })
assert(pulledBook.p[0].pulled === true && pulledBook.p[0].buy === null && !('pulled' in pulledBook.p[1]), 'pulled lot kept, price dropped')
const invP = cardInvest(pulledBook.p, { qty: 2, foil: 0 }, false, price)
assert(invP.copies === 1 && invP.paid === 2 && cardEur(pulledBook.p, { qty: 2, foil: 0 }, false, price) === 20, 'pulled copies have value, no cost')

// Pulled with a pack price: each copy costs its share (booster 14 cards, display 24 boosters) and counts in paid / profit.
assert(packShare({ kind: 'booster', eur: 7 }) === 0.5 && packShare({ kind: 'display', eur: 168 }) === 0.5, 'pack share')
assert(packShare({ kind: 'booster', eur: null }) === null, 'no price, no share')
assert(packShare({ kind: 'precon', eur: 22 }) === 0.5 && packShare({ kind: 'vault', eur: 87 }) === 1 && packShare({ kind: 'giftrift', eur: 261 }) === 1, 'precon, vault and Gift of the Rift share')
assert(cleanCopyBook({ v: [{ id: 'v', n: 1, pulled: true, pack: { kind: 'prerift', eur: 30 } }] }).v[0].pack.kind === 'prerift', 'new kinds survive the cleaner')
assert(!('pack' in cleanCopyBook({ t: [{ id: 't', n: 1, pulled: true, pack: { kind: 'toString', eur: 3 } }] }).t[0]), 'no prototype keys as kind')
const packBook = cleanCopyBook({
  p: [{ id: 'p', n: 2, pulled: true, pack: { kind: 'booster', eur: 7 } }, { id: 'q', n: 1, pulled: true, pack: { kind: 'box', eur: 9 } }],
  b: [{ id: 'b', n: 1, buy: 1, pack: { kind: 'booster', eur: 7 } }],
})
assert(packBook.p[0].pack.eur === 7 && !('pack' in packBook.p[1]) && !('pack' in packBook.b[0]), 'pack kept only on pulled lots with a known kind')
assert(lotCost(packBook.p[0]) === 0.5 && lotCost(packBook.p[1]) === null && lotCost(packBook.b[0]) === 1, 'lot cost')
const invPack = cardInvest(packBook.p, { qty: 3, foil: 0 }, false, price)
assert(invPack.copies === 2 && invPack.paid === 1 && invPack.worth === 20, 'pulled copies with a pack price count, without one they do not')
assert(splitLot(packBook.p, 'p', 'p2')[1].pulled === true, 'a copy split off a pulled lot stays pulled')

// Source review: copies without a lot or bought without a price are open, pulled ones are done, bulk under the limit is left out.
const rev = [lot('r1', false, 1, 2), lot('r2', false, 1, null), { ...lot('r3', false, 1, null), pulled: true }]
assert(unsourced(rev, { qty: 5, foil: 0 }, false, { low: 3 }, 1).n === 3, '1 bought without price + 2 without details')
assert(unsourced(rev, { qty: 5, foil: 0 }, false, { low: 0.5 }, 1).n === 0, 'bulk is left out')
assert(unsourced([], { qty: 1, foil: 1 }, false, { low: 0.2, foilLow: 4 }, 1).n === 1, 'only the foil is worth reviewing')

// Splitting a lot: one copy moves into its own lot right after, without a price.
const split = splitLot([a, b], 'a', 'a2')
assert(split.length === 3 && split[0].n === 1 && split[1].id === 'a2' && split[1].n === 1 && split[1].buy === null && split[2] === b, 'split lot')
assert(splitLot([lot('s', false, 1, 1)], 's', 'x').length === 1, 'single copy lot does not split')

// Gifted copies cost nothing: done for the source review, their whole value is profit.
const gift = cleanCopyBook({ g: [{ id: 'g', n: 1, gifted: true, buy: 5, pulled: true, pack: { kind: 'booster', eur: 7 } }] }).g[0]
assert(gift.gifted === true && gift.buy === null && !('pulled' in gift) && !('pack' in gift) && lotCost(gift) === 0, 'gifted lot kept, costs 0')
const invG = cardInvest([gift], { qty: 1, foil: 0 }, false, price)
assert(invG.copies === 1 && invG.paid === 0 && invG.worth === 10, 'gifted copies count with 0 paid')
assert(unsourced([gift], { qty: 1, foil: 0 }, false, { low: 3 }, 1).n === 0, 'gifted is a source')
assert(splitLot([{ ...gift, n: 2 }], 'g', 'g2')[1].gifted === true, 'a copy split off a gifted lot stays gifted')

// Changing the source drops what only fits the old one.
const asGift = withSource({ ...a, from: 'Shop' }, 'gifted')
assert(asGift.gifted && asGift.buy === null && asGift.from === 'Shop' && withSource(asGift, 'bought').gifted === undefined, 'bought to gifted and back')
assert(withSource(a, 'bought') === a && !('pack' in withSource(packBook.p[0], 'gifted')), 'same source changes nothing, a pack goes')

// One copy at a time: pulled and gifted ones stack up, every purchase keeps its own lot.
let lots = []
for (const [i, source] of ['pulled', 'pulled', 'gifted', 'bought', 'bought', 'gifted'].entries()) lots = addSourced(lots, { id: String(i), foil: false, n: 1, source })
assert(JSON.stringify(lots.map((l) => [l.id, l.n])) === '[["0",2],["2",2],["3",1],["4",1]]', 'stacked by source, purchases apart')
lots = addSourced(lots, { id: 'f', foil: true, n: 1, source: 'gifted' })
lots = addSourced(lots, { id: 'k', foil: false, n: 3, source: 'pulled', pack: { kind: 'booster', eur: 5 } })
assert(lots.length === 6 && lots[5].n === 3 && lots[5].pack.eur === 5, 'foil and another pack get their own lot')

// The most valuable cards: by one copy, foil only when a foil is owned, without a price last, never more than there are.
const asks = { a: { low: 5, foilLow: 90 }, b: { low: 20 }, c: { low: 1, foilLow: 40 }, d: { low: 99 } }
const top = (owned, n) => dearest(['a', 'b', 'c', 'd', 'e'].map((id) => ({ id })), owned, asks, n).map((c) => c.id).join('')
assert(top({ a: { qty: 50, foil: 0 }, b: { qty: 1, foil: 0 }, c: { qty: 1, foil: 1 }, d: { qty: 0, foil: 0 }, e: { qty: 2, foil: 0 } }, 3) === 'cba', 'dearest copies first')
assert(top({ e: { qty: 1, foil: 0 }, a: { qty: 0, foil: 1 } }, 3) === 'ae' && top({}, 3) === '', 'few cards or none')

assert(parseEur('3,50 €') === 3.5 && parseEur('') === null && parseEur('abc') === undefined, 'parseEur')

console.log('ok')
