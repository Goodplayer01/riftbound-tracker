import { cents, givenEur, tradeCost, withSource, type CopyBook, type CopyLot, type GivenCard } from './copies.ts'
import { defaultPicks, saleEntries, takeCopies, takenLines, type SoldEntry } from './soldLog.ts'
import type { Owned } from './types'

/** A line of the trade window. `log`: picked out of the sales log, so this card has left the collection already. `had`:
 *  it was part of the trade before the window opened again. */
export type TradeLine = GivenCard & { log?: string; had?: boolean }

export type Trade = {
  /** the card received, and which copies of it */
  id: string
  lot: CopyLot
  /** they are new: the collection grows by them */
  add: boolean
  given: TradeLine[]
  /** the other player and the day */
  from: string
  at: string
  /** the given cards leave the collection and go into the sales log */
  take: boolean
}

/** Everything a trade can change. */
export type Shelf = { collection: Record<string, Owned>; copies: CopyBook; soldLog: SoldEntry[]; saleList: Record<string, number> }

/** What one copy of a log entry brought. */
export const entryEach = (e: SoldEntry) => (e.eur == null ? null : cents(e.eur / e.n))

/** Sold in person and no part of a trade yet: maybe the card went for another one. */
export const maybeTraded = (e: SoldEntry) => !!e.cardId && !e.traded && !e.fee && !e.ship && !e.shipIn && !e.ref

const unlinked = ({ traded: _t, ...e }: SoldEntry): SoldEntry => e

/** Copies that got another source, or lost their details, are no trade any more: what was given for them stays sold, but
 *  it can be picked for a trade again. `before` and `after` are the lots of the card. */
export function endTrades(log: SoldEntry[], before: CopyLot[] = [], after: CopyLot[]): SoldEntry[] {
  const ended = before.filter((l) => l.traded && !after.some((x) => x.id === l.id && x.traded)).map((l) => l.id)
  return ended.length ? log.map((e) => (e.traded && ended.includes(e.traded.lot) ? unlinked(e) : e)) : log
}

const shift = (o: Owned | undefined, foil: boolean, n: number): Owned => ({ qty: (o?.qty || 0) + (foil ? 0 : n), foil: (o?.foil || 0) + (foil ? n : 0) })

/**
 * Books a trade: the received copies become a traded lot that cost what the given cards were worth. With `take` the given
 * cards leave the collection like a sale (copies without details first) and stand in the sales log for that worth, `gone`
 * says which ones do. Entries picked out of the log, or booked with this trade before, only follow its values.
 */
export function bookTrade(s: Shelf, t: Trade, o: { foilOnly: (id: string) => boolean; nameOf: (id: string) => string; newId: () => string }): Shelf & { gone: { id: string; n: number }[] } {
  const collection = { ...s.collection }
  const copies = { ...s.copies }
  const saleList = { ...s.saleList }
  const traded = { id: t.id, lot: t.lot.id }
  const booked: SoldEntry[] = []
  const gone: { id: string; n: number }[] = []

  for (const g of t.given) {
    if (!t.take || g.log || g.had) continue
    // The received copies stay, also when another copy of the same card went the other way.
    const kept = g.id === t.id && !t.add ? t.lot.n : 0
    const lots = (copies[g.id] || []).filter((l) => l.id !== t.lot.id)
    const owned = shift(collection[g.id], t.lot.foil, -kept)
    const foilOnly = o.foilOnly(g.id)
    const r = takeCopies(lots, owned, foilOnly, defaultPicks(lots, owned, foilOnly, g.foil && !foilOnly ? { qty: 0, foil: g.n } : { qty: g.n, foil: 0 }))
    const n = r.taken.reduce((sum, x) => sum + x.n, 0)
    if (!n) continue
    collection[g.id] = shift(r.owned, t.lot.foil, kept)
    if (!collection[g.id].qty && !collection[g.id].foil) delete collection[g.id]
    copies[g.id] = r.lots
    if (!r.lots.length) delete copies[g.id]
    saleList[g.id] = (saleList[g.id] || 0) - n
    if (saleList[g.id] <= 0) delete saleList[g.id]
    booked.push(...saleEntries([{ cardId: g.id, name: o.nameOf(g.id), at: t.at, price: g.eur, lines: takenLines(r.taken) }], { feePct: 0, postage: {}, perShipment: false, newId: o.newId }).map((e) => ({ ...e, traded })))
    gone.push({ id: g.id, n })
  }

  const soldLog = s.soldLog.map((e) => {
    const ours = e.traded?.lot === t.lot.id
    const g = t.given.find((x) => (x.log ? x.log === e.id : ours && x.had && x.id === e.cardId && x.foil === e.foil))
    if (g) return { ...e, traded, eur: g.eur === entryEach(e) ? e.eur : g.eur == null ? null : cents(g.eur * e.n) }
    return ours ? unlinked(e) : e
  })

  const given: GivenCard[] = []
  for (const { id, n, foil, eur } of t.given) {
    const same = given.find((g) => g.id === id && g.foil === foil && g.eur === eur)
    if (same) same.n += n
    else given.push({ id, n, foil, eur })
  }
  // Copies of this trade that were sold since have taken their part of its cost along.
  const before = givenEur(t.lot.traded)
  const worth = givenEur(t.given)
  const { from: _f, ...rest } = withSource(t.lot, 'traded')
  const lot: CopyLot = {
    ...rest,
    buy: worth == null ? null : cents((worth * (before ? tradeCost(t.lot) / before : 1)) / t.lot.n),
    traded: given,
    ...(t.from.trim() ? { from: t.from.trim().slice(0, 60) } : {}),
    at: t.at,
  }
  if (t.add) collection[t.id] = shift(collection[t.id], t.lot.foil, t.lot.n)
  // It keeps its place among the card's lots.
  const left = new Set((copies[t.id] || []).map((l) => l.id))
  const old = (s.copies[t.id] || []).filter((l) => l.id === t.lot.id || left.has(l.id)).map((l) => (l.id === t.lot.id ? lot : (copies[t.id] || []).find((x) => x.id === l.id)!))
  copies[t.id] = old.includes(lot) ? old : [...old, lot]

  return { collection, copies, soldLog: [...booked, ...soldLog], saleList, gone }
}
