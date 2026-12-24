import type { Lang } from './i18n'
import type { Opening, OpeningDraft } from './packOpening'
import type { Collection } from './storage'
import type { Card, PriceBook } from './types'

/** "Open packs": pick the product, type what was in it, book it into the collection. */
export function PackOpeningView(_props: {
  lang: Lang
  cards: Card[]
  byId: Map<string, Card>
  /** set id -> name */
  sets: Record<string, string>
  collection: Collection
  prices: PriceBook | null
  foilOnly: (id: string) => boolean
  /** plain runes: not tracked, never booked */
  untracked: (id: string) => boolean
  /** null while nothing was started; kept by the app, so closing it loses nothing */
  draft: OpeningDraft | null
  onDraft: (d: OpeningDraft | null) => void
  log: Opening[]
  onBook: (o: Opening) => void
  /** removes an entry from the log, the cards stay in the collection */
  onDelete: (id: string) => void
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  return null
}
