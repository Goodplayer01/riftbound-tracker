import type { Card, DeckCard } from './types'
import { displayCardName, sectionOf } from './deckHelpers.ts'
import { OPENING_HAND_SIZE, MULLIGAN_MAX, canPay, runesToChannel } from './handTester.ts'

/** Highest curve column; it stands for that number and everything above. */
export const CURVE_MAX = 7

/** Card kinds in the order they lie in a column, from the bottom. */
export const CURVE_TYPES = ['Unit', 'Spell', 'Gear'] as const
export type CurveType = (typeof CURVE_TYPES)[number]

export const curveType = (c: Card): CurveType => CURVE_TYPES.find((t) => c.types.includes(t)) ?? 'Unit'

/** One card of the Main Deck, all its prints together: any of them is a hit. */
export type CurveCard = { name: string; card: Card; qty: number; type: CurveType }
/** Runes of a deck by domain, the most first. */
export type Runes = [domain: string, n: number][]

const copies = (lines: CurveCard[]) => lines.reduce((n, l) => n + l.qty, 0)

/** The Main Deck (what gets drawn: no Champion, Battlefields or sideboard), the chosen Champion and the runes that pay for
 *  both. */
export function deckStats(cards: DeckCard[], byId: Map<string, Card>) {
  const runes = new Map<string, number>()
  const lines = new Map<string, CurveCard>()
  let champion: CurveCard | undefined
  for (const dc of cards) {
    const c = byId.get(dc.id)
    if (!c || dc.qty <= 0) continue
    if (sectionOf(dc) === 'rune') {
      const d = c.domains[0]
      if (d) runes.set(d, (runes.get(d) || 0) + dc.qty)
    } else if (sectionOf(dc) === 'champion') {
      champion = { name: displayCardName(c), card: c, qty: dc.qty, type: curveType(c) }
    } else if (sectionOf(dc) === 'main') {
      const name = displayCardName(c)
      const line = lines.get(name)
      if (line) line.qty += dc.qty
      else lines.set(name, { name, card: c, qty: dc.qty, type: curveType(c) })
    }
  }
  const all = [...lines.values()].sort((a, b) => CURVE_TYPES.indexOf(a.type) - CURVE_TYPES.indexOf(b.type) || b.qty - a.qty || a.name.localeCompare(b.name))
  const priced = all.filter((l) => l.card.energy != null)
  return {
    lines: all,
    champion,
    total: copies(all),
    runes: [...runes].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) as Runes,
    avgEnergy: priced.length ? priced.reduce((s, l) => s + l.card.energy! * l.qty, 0) / copies(priced) : null,
  }
}

export type CurveBy = 'energy' | 'might'

/** Where every card stands: its column, and how many copies lie under it there. `tall` is how many each column has. Only
 *  Units have Might, so the others have no place in that curve. */
export function curveOf(lines: CurveCard[], by: CurveBy) {
  const tall = Array.from({ length: CURVE_MAX + 1 }, () => 0)
  const at = new Map<string, { col: number; under: number }>()
  for (const l of lines) {
    const n = by === 'energy' ? l.card.energy : l.type === 'Unit' ? l.card.might : null
    if (n == null) continue
    const col = Math.min(n, CURVE_MAX)
    at.set(l.name, { col, under: tall[col] })
    tall[col] += l.qty
  }
  return { at, tall }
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

const choose = (n: number, k: number) => { let r = 1; for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1); return r }

/** Every mix `seen` runes can be (one domain per rune), and how likely it is. */
function runeMixes(runes: Runes, seen: number) {
  const total = runes.reduce((n, [, q]) => n + q, 0)
  const n = Math.min(seen, total)
  const out: { mix: string[]; p: number }[] = []
  const add = (i: number, left: number, mix: string[], ways: number) => {
    if (i === runes.length) {
      if (!left) out.push({ mix, p: ways / choose(total, n) })
      return
    }
    const [domain, have] = runes[i]
    for (let x = 0; x <= Math.min(have, left); x++) add(i + 1, left - x, [...mix, ...Array<string>(x).fill(domain)], ways * choose(have, x))
  }
  add(0, n, [], 1)
  return out
}

/** How often the Power of a card is there in the turn its Energy is, over all copies that need any; null when none does. */
export function onTime(lines: CurveCard[], runes: Runes, first: boolean) {
  let sum = 0
  let n = 0
  const mixes = new Map<number, ReturnType<typeof runeMixes>>()
  for (const { card, qty } of lines) {
    if (!card.power || card.energy == null) continue
    let turn = 1
    while (turn < 12 && runesSeen(turn, first) < Math.max(card.energy, card.power)) turn++
    if (!mixes.has(turn)) mixes.set(turn, runeMixes(runes, runesSeen(turn, first)))
    sum += qty * mixes.get(turn)!.reduce((s, { mix, p }) => s + (canPay(card, mix) ? p : 0), 0)
    n += qty
  }
  return n ? sum / n : null
}

/** So many runes of a domain stay in any case: units and Legends ask for them in their texts too, which nobody counts here. */
const LEAST_RUNES = 4
/** A split that is better by less than this is not worth a word. */
const WORTH = 0.02

/** The split of the same number of runes over the same two domains that pays for the most cards on time, when it is clearly
 *  better than the deck's own. */
export function betterRunes(lines: CurveCard[], runes: Runes, first: boolean): Runes | null {
  if (runes.length !== 2) return null
  const now = onTime(lines, runes, first)
  const [[a, x], [b, y]] = runes
  let best: { split: Runes; share: number } | null = null
  for (let n = LEAST_RUNES; n <= x + y - LEAST_RUNES; n++) {
    const split: Runes = [[a, n], [b, x + y - n]]
    const share = onTime(lines, split, first)
    if (share != null && share > (best?.share ?? 0)) best = { split, share }
  }
  return now != null && best && best.share >= now + WORTH ? best.split : null
}
