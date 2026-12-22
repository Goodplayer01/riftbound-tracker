import type { CopyBook } from './copies.ts'
import { purchaseLots } from './purchase.ts'
import { defaultPicks, saleEntries, splitCents, takeCopies, type SaleItem, type SoldEntry } from './soldLog.ts'
import type { Owned } from './types'

/** One card line of a trade: `n` copies worth `price` each (null while unknown). */
export type TradeLine = { id: string; n: number; foil: boolean; price: number | null }

/** A trade being put together. `pay` / `get`: money that goes along with the cards, from you / to you. */
export type Trade = { give: TradeLine[]; take: TradeLine[]; pay: number | null; get: number | null; with: string; at: string }

const cents = (x: number) => Math.round(x * 100) / 100

export const sideTotal = (lines: TradeLine[]) => cents(lines.reduce((s, l) => s + (l.price ?? 0) * l.n, 0))

/** What both sides are worth, money included, and what you gain (negative: you lose value). */
export function tradeBalance(t: Trade) {
  const give = cents(sideTotal(t.give) + (t.pay || 0))
  const take = cents(sideTotal(t.take) + (t.get || 0))
  const diff = cents(take - give)
  const base = Math.max(give, take)
  return { give, take, diff, pct: base > 0 ? diff / base : 0 }
}

/** Ready to book: cards on both sides and a price on every line (0 is one). */
export function canBook(t: Trade) {
  return t.give.length > 0 && t.take.length > 0 && [...t.give, ...t.take].every((l) => l.n > 0 && l.price != null)
}

type State = { collection: Record<string, Owned>; copies: CopyBook }

/**
 * Books a trade. Your cards leave the collection (copies without details first, like a sale) and go into the
 * sales log for what you got in return: the other side's cards plus the money, split by value. The new cards
 * join as bought copies at their trade value, so profit stays exact on both ends. When you paid more money
 * than the new cards are worth, that money is what they cost.
 */
export function applyTrade(state: State, t: Trade, o: { foilOnly: (id: string) => boolean; nameOf: (id: string) => string; note: string; newId: () => string }) {
  const collection = { ...state.collection }
  const copies = { ...state.copies }
  const items: SaleItem[] = []
  const cash = (t.get || 0) - (t.pay || 0)
  const taken = sideTotal(t.take)
  const proceeds = splitCents(Math.max(0, cents(taken + cash)), weights(t.give))
  t.give.forEach((l) => {
    const foilOnly = o.foilOnly(l.id)
    const split = l.foil && !foilOnly ? { qty: 0, foil: l.n } : { qty: l.n, foil: 0 }
    const r = takeCopies(copies[l.id], collection[l.id], foilOnly, defaultPicks(copies[l.id], collection[l.id], foilOnly, split))
    if (r.owned.qty || r.owned.foil) collection[l.id] = r.owned
    else delete collection[l.id]
    if (r.lots.length) copies[l.id] = r.lots
    else delete copies[l.id]
    items.push({ cardId: l.id, name: o.nameOf(l.id), at: t.at, price: null, lines: r.taken.map(({ g, n }) => ({ n, foil: g.foil, cost: g.buy, pulled: !!g.lot?.pulled, gifted: !!g.lot?.gifted })) })
  })
  // saleEntries does the cost per line; the proceeds are totals per card, so they are split here.
  const entries: SoldEntry[] = items.flatMap((it, i) => {
    const made = saleEntries([it], { feePct: 0, postage: {}, perShipment: false, newId: o.newId })
    const eur = splitCents(proceeds[i], made.map((e) => e.n))
    return made.map((e, j) => ({ ...e, eur: eur[j], note: o.note }))
  })

  const over = Math.max(0, cents(-cash - taken))
  for (const { cardId, lot } of purchaseLots(t.take, over || null, { from: t.with, at: t.at }, o.newId)) {
    const own = collection[cardId] || { qty: 0, foil: 0 }
    collection[cardId] = lot.foil ? { ...own, foil: (own.foil || 0) + lot.n } : { ...own, qty: (own.qty || 0) + lot.n }
    copies[cardId] = [...(copies[cardId] || []), lot]
  }
  return { collection, copies, entries }
}

/** Share of each line: its value, or its copies when everything is worth 0. */
function weights(lines: TradeLine[]) {
  const w = lines.map((l) => (l.price ?? 0) * l.n)
  return w.some((x) => x > 0) ? w : lines.map((l) => l.n)
}
