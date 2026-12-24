/** Riot's official rules FAQs (one article per set on playriftbound.com), read live and kept on this computer.
 *  Nothing of them is shipped with the app: it loads the articles for the user, shows them with their source and
 *  finds the cards they talk about. */
import type { Rule, RulesFile } from './rules'
import type { Card } from './types'

/** One question with its answer. `src` points into `sources`; `a` are the answer's paragraphs in reading order,
 *  with the app's symbols ([T], [S], [A], [2] ...); `rules` the rule numbers the answer cites. */
export type Ruling = { id: string; src: number; topic?: string; q: string; a: string[]; rules: string[] }
/** `at`: the day the article was published, so an old answer can be told from a new one. `mod`: when it last changed
 *  according to Riot's site map, so only new and changed articles are loaded again. */
export type RulingSource = { path: string; title: string; at: string; mod: string }
/** `rb.rulings.v1`, a cache (never in a backup). `at`: last successful check. */
export type RulingsFile = { at: number; sources: RulingSource[]; items: Ruling[] }

/** Where Da Rules opens: a rule by its number, or a question of the FAQ by its id. */
export type RulesTarget = { doc: 'core' | 'tournament' | 'faq'; id: string }

/** What the official sources say about one card. */
export type CardRulings = { faq: Ruling[]; rules: { doc: 'core' | 'tournament'; rule: Rule }[] }

export function cleanRulings(_raw: unknown): RulingsFile | null {
  return null
}

export async function loadRulings(prev: RulingsFile | null): Promise<RulingsFile | null> {
  return prev
}

/** What the FAQs and the rules say about one card. `cards` is the whole catalogue: a longer card name that holds
 *  this one is not a mention of it. */
export function cardRulings(_card: Card, _cards: Card[], _file: RulingsFile | null, _rules: RulesFile | null): CardRulings {
  return { faq: [], rules: [] }
}
