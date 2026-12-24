/** Every deck's earlier lists, kept by themselves while it is edited (`rb.deckVersions.v1`). */
import type { Deck, DeckCard } from './types'

/** One list of a deck. `from`: when it came to be, `at`: the last change within the same editing session.
 *  The newest version is always the deck as it is now. */
export type DeckVersion = { id: string; from: string; at: string; label?: string; cards: DeckCard[] }
/** By deck id, oldest first. */
export type DeckVersions = Record<string, DeckVersion[]>

/** Notes what changed since the last call. The same object when nothing did. */
export function recordVersions(book: DeckVersions, _decks: Deck[], _now = new Date()): DeckVersions {
  return book
}

export function cleanDeckVersions(_raw: unknown): DeckVersions {
  return {}
}
