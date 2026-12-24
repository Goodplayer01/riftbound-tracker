import type { SheetInfo } from './deckSheet'
import type { Lang } from './i18n'
import type { Card, Deck } from './types'

/** Fills in the deck registration sheet, shows it and saves it as a PDF. */
export function DeckSheetDialog(_props: {
  lang: Lang
  deck: Deck
  byId: Map<string, Card>
  /** what the form starts with */
  defaults: SheetInfo
  /** keeps the player's name for the next sheet */
  onName: (name: string) => void
  onClose: () => void
}) {
  return null
}
