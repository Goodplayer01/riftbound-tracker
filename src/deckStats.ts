import type { Card, DeckCard } from './types'
import { displayCardName, sectionOf } from './deckHelpers.ts'
import { OPENING_HAND_SIZE, MULLIGAN_MAX, runesToChannel } from './handTester.ts'

/** Highest curve column; it stands for that number and everything above. */
export const CURVE_MAX = 7

/** Card kinds the curve is stacked by. */
export const CURVE_TYPES = ['Unit', 'Spell', 'Gear'] as const
export type CurveType = (typeof CURVE_TYPES)[number]

const typeOf = (c: Card): CurveType => CURVE_TYPES.find((t) => c.types.includes(t)) ?? 'Unit'

export type CurveColumn = Record<CurveType, number> & { n: number }
export type DeckStatLine = { name: string; card: Card; qty: number }

/** Curves and splits of the Main Deck (what gets drawn: no Champion, Runes, Battlefields or sideboard). */
export function deckStats(cards: DeckCard[], byId: Map<string, Card>) {
  const column = (): CurveColumn => ({ Unit: 0, Spell: 0, Gear: 0, n: 0 })
  const energy = Array.from({ length: CURVE_MAX + 1 }, column)
  const might = Array.from({ length: CURVE_MAX + 1 }, () => 0)
  const types: Record<CurveType, number> = { Unit: 0, Spell: 0, Gear: 0 }
  const domains = new Map<string, number>()
  const power = new Map<string, number>()
  const runes = new Map<string, number>()
  const lines = new Map<string, DeckStatLine>()
  let total = 0
  let energySum = 0
  let priced = 0
  for (const dc of cards) {
    const c = byId.get(dc.id)
    if (!c || dc.qty <= 0) continue
    if (sectionOf(dc) === 'rune') {
      const d = c.domains[0]
      if (d) runes.set(d, (runes.get(d) || 0) + dc.qty)
      continue
    }
    if (sectionOf(dc) !== 'main') continue
    const type = typeOf(c)
    total += dc.qty
    types[type] += dc.qty
    // A card of two domains counts for both: it needs either one's runes.
    for (const d of c.domains) {
      domains.set(d, (domains.get(d) || 0) + dc.qty)
      power.set(d, (power.get(d) || 0) + (c.power ?? 0) * dc.qty)
    }
    if (c.energy != null) {
      const col = energy[Math.min(c.energy, CURVE_MAX)]
      col[type] += dc.qty
      col.n += dc.qty
      energySum += c.energy * dc.qty
      priced += dc.qty
    }
    if (type === 'Unit' && c.might != null) might[Math.min(c.might, CURVE_MAX)] += dc.qty
    // Prints of one card are one line: any of them is a hit.
    const name = displayCardName(c)
    const line = lines.get(name)
    if (line) line.qty += dc.qty
    else lines.set(name, { name, card: c, qty: dc.qty })
  }
  return {
    total,
    energy,
    might,
    types,
    domains: [...domains].sort((a, b) => b[1] - a[1]),
    /** Power costs per domain added up. */
    power,
    runes: [...runes].sort((a, b) => b[1] - a[1]),
    avgEnergy: priced ? energySum / priced : null,
    lines: [...lines.values()].sort((a, b) => (a.card.energy ?? 99) - (b.card.energy ?? 99) || a.name.localeCompare(b.name)),
  }
}

/** Chance of at least `want` hits among `seen` cards drawn from `size` cards with `hits` of them (hypergeometric). */
export function chanceAtLeast(size: number, hits: number, seen: number, want: number) {
  const n = Math.min(Math.max(0, seen), size)
  const k = Math.min(Math.max(0, hits), size)
  if (want <= 0) return 1
  if (want > Math.min(n, k)) return 0
  // P(X = 0), then each next term from the one before, so no huge binomials.
  let miss = 0
  for (let x = 0; x < want; x++) {
    if (n - x > size - k) continue
    let p = 1
    // C(k, x) · C(size-k, n-x) / C(size, n), as a product of small fractions.
    for (let i = 0; i < x; i++) p *= ((k - i) / (i + 1)) * ((n - i) / (size - i))
    for (let i = 0; i < n - x; i++) p *= (size - k - i) / (size - x - i)
    miss += p
  }
  return Math.min(1, Math.max(0, 1 - miss))
}

/** Main Deck cards seen by the draw of your turn `turn` (0 = opening hand). A mulligan that looks for the card
 *  shows up to 2 more: the set-aside cards go to the bottom, so the replacements are new ones. */
export function cardsSeen(turn: number, mulligan: boolean) {
  return OPENING_HAND_SIZE + (mulligan ? MULLIGAN_MAX : 0) + turn
}

/** Runes channeled by your turn `turn`. */
export function runesSeen(turn: number, goingFirst: boolean) {
  let n = 0
  for (let i = 1; i <= turn; i++) n += runesToChannel(i, goingFirst)
  return n
}
