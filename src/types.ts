export type Card = {
  id: string
  name: string
  subtitle?: string | null
  code: string
  cn: number
  set: string
  setName: string
  types: string[]
  superTypes?: string[]
  rarity: string | null
  domains: string[]
  energy: number | null
  might: number | null
  /** Power part of the cost, payable with any of the card's own domains; missing while Riot's API lacks the card. */
  power?: number | null
  image: string | null
  signed?: boolean
  overnumbered?: boolean
  altArt?: boolean
  tags?: string[]
  /** Official EN rules text when baked from Riot gallery; null = unknown / use OCR. */
  rulesText?: string | null
}

export type Owned = { qty: number; foil: number }

export type DeckSection = 'legend' | 'champion' | 'main' | 'battlefield' | 'rune' | 'sideboard'

export type DeckCard = { id: string; qty: number; section?: DeckSection }

/** The player's sideboard plan against one Legend: copies per card name, equal numbers out and in. */
export type SidePlan = {
  out: Record<string, number>
  in: Record<string, number>
  /** Battlefield to pick when going first / second. */
  first?: string
  second?: string
  note: string
}

export type Deck = {
  id: string
  name: string
  cards: DeckCard[]
  updatedAt: string
  /** When the deck was made; decks from before v1.0.8 lack it. */
  createdAt?: string
  /** Sideboard plans by the opposing Legend's full name (Matchup view). */
  plans?: Record<string, SidePlan>
  /** Its category in the deck list (`DeckGroup.id` in deckGroups.ts). */
  group?: string
}

export type Catalog = { sets: Record<string, string>; cards: Card[] }

export type PriceEntry = {
  low: number | null
  high?: number | null
  avg30?: number | null
  trend: number | null
  foilLow: number | null
  foilTrend: number | null
  cmId: string
  cmUrl?: string | null
}

export type PriceBook = {
  updatedAt: string
  currency: string
  source: string
  cards: Record<string, PriceEntry>
}

/** Flat card entry for a lent-out stack (no deck sections). */
export type BorrowedCard = { id: string; qty: number }

/** Group of cards lent to one borrower (accordion like decks). */
export type BorrowedGroup = {
  id: string
  name: string
  cards: BorrowedCard[]
  updatedAt: string
  /** 'from': cards borrowed from this person (count as owned, marked borrowed). Missing means lent to them. */
  direction?: 'from'
}
