import type { DeckVersion } from './deckHistory'
import type { GameEntry } from './games'
import type { Lang } from './i18n'
import type { Card, Deck, PriceEntry } from './types'

/** A deck's earlier lists: what changed when, how each did in the match log, and back to one of them. */
export function DeckHistoryView(_props: {
  lang: Lang
  deck: Deck
  /** oldest first */
  versions: DeckVersion[]
  byId: Map<string, Card>
  /** own match log */
  games: GameEntry[]
  price: (id: string) => PriceEntry | undefined
  /** makes this list the deck's current one */
  onRestore: (v: DeckVersion) => void
  /** a new deck with this list */
  onCopy: (v: DeckVersion) => void
  onLabel: (id: string, label: string) => void
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  return null
}
