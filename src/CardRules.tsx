import type { Lang } from './i18n'
import type { KeywordId } from './keywords'
import type { RulesTarget, RulingsFile } from './rulings'
import type { RulesFile } from './rules'
import type { Card } from './types'

/** Card detail: official FAQ answers and rules about this card, and the rule behind each of its keywords. */
export function CardRules(_props: {
  lang: Lang
  card: Card
  cards: Card[]
  keywords: KeywordId[]
  rulings: RulingsFile | null
  rules: RulesFile | null
  /** opens Da Rules at a rule or question */
  onRule: (to: RulesTarget) => void
  openLink: (url: string) => void
}) {
  return null
}
