import type { Lang } from './i18n'
import type { RulesFile } from './rules'
import type { RulesTarget, RulingsFile } from './rulings'
import type { SpotAction } from './quickSearch'
import type { Card, Deck, PriceEntry } from './types'

/** Search window over the whole app, opened with Ctrl+K or from the sidebar. */
export function Spotlight(_props: {
  lang: Lang
  cards: Card[]
  decks: Deck[]
  legendOf: (d: Deck) => Card | undefined
  sets: { id: string; name: string; owned: number; total: number }[]
  actions: SpotAction[]
  rules: RulesFile | null
  rulings: RulingsFile | null
  /** what the preview shows about a card */
  info: (c: Card) => { owned: number; foilOnly: boolean; price?: PriceEntry; decks: string[] }
  onCard: (c: Card) => void
  onDeck: (id: string) => void
  onSet: (id: string) => void
  onRule: (to: RulesTarget) => void
  onClose: () => void
}) {
  return null
}
