import { cardMatchesDomains } from './domainMatch.ts'
import type { KeywordId } from './keywords.ts'
import type { Card } from './types.ts'

/** What is picked in the row of filters over a list of cards (CardFilters.tsx). Nothing picked lets every card through. */
export type CardFilter = { rarities: string[]; keywords: KeywordId[]; domains: string[]; costs: number[] }
export const NO_FILTER: CardFilter = { rarities: [], keywords: [], domains: [], costs: [] }

/** Highest Energy chip; it stands for that cost and everything above. */
export const COST_MAX = 7

/** The entries of the rarity menu in Stefan's order: those of the boosters, then the special prints. */
export const RARITIES: { id: string; slug: string; has: (c: Card) => boolean }[] = [
  ...['Common', 'Uncommon', 'Rare', 'Epic'].map((id) => ({ id, slug: `rar-${id.toLowerCase()}`, has: (c: Card) => c.rarity === id })),
  { id: 'Promo', slug: 'rar-promo', has: (c) => !!c.tags?.includes('promo') || c.set.endsWith('-NN') },
  { id: 'Showcase', slug: 'rar-showcase', has: (c) => c.rarity === 'Showcase' },
  { id: 'Overnumbered', slug: 'rar-overnumbered', has: (c) => !!c.overnumbered },
  { id: 'Signed', slug: 'rar-signed', has: (c) => !!c.signed },
  { id: 'Ultimate Rare', slug: 'rar-ultimate-rare', has: (c) => c.rarity === 'Ultimate Rare' },
]

/** One of the ticked rarities, domains and costs, but every ticked keyword. Cards without an Energy cost (Legends,
 *  Battlefields, Runes) drop out while a cost is picked. */
export function passesFilter(c: Card, f: CardFilter, keywords: readonly KeywordId[] = []) {
  return cardMatchesDomains(c.domains, f.domains)
    && (!f.costs.length || (c.energy != null && f.costs.includes(Math.min(c.energy, COST_MAX))))
    && (!f.rarities.length || RARITIES.some((r) => f.rarities.includes(r.id) && r.has(c)))
    && f.keywords.every((k) => keywords.includes(k))
}
