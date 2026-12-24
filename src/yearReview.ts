/** The user's Riftbound year in numbers, from what the app already knows. */
import type { CopyBook } from './copies'
import type { GameEntry } from './games'
import type { OfficialEvent } from './official'
import type { Opening } from './packOpening'
import type { PricePoint } from './priceHistory'
import type { SoldEntry } from './soldLog'
import type { Collection } from './storage'
import type { Card, Deck, PriceBook } from './types'

export type YearInput = {
  year: number
  byId: Map<string, Card>
  /** tracked cards only (no plain runes) */
  collection: Collection
  copies: CopyBook
  prices: PriceBook | null
  points: PricePoint[]
  /** collection weighted by condition, for the value line */
  weighted: Collection
  decks: Deck[]
  games: GameEntry[]
  events: OfficialEvent[]
  soldLog: SoldEntry[]
  openings: Opening[]
  foilOnly: (id: string) => boolean
}

export type YearReview = { year: number }

/** The year the Overview offers to look back on: the running one in December, the last one in January. */
export function reviewYearOf(day: string): number | null {
  const [y, m] = day.split('-').map(Number)
  return m === 12 ? y : m === 1 ? y - 1 : null
}

export function yearReview(input: YearInput): YearReview {
  return { year: input.year }
}
