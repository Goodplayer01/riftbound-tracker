import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import type { Card } from './types'

/** What the deck list and the home page say about a deck. `complete`: the list is, `missing`: cards the user lacks. */
export type DeckInfo = { id: string; name: string; legend?: Card; cards: number; complete: boolean; missing: number; missingEur: number | null }

/** "Complete" only when the user can play it: a full list says how many of its cards are missing, an unfinished one how
 *  far it is. */
export function deckState(lang: Lang, { cards, complete, missing: n }: DeckInfo) {
  const say = (key: string, one: boolean) => t(lang, one ? `${key}.1` : key, { cards, n })
  if (!n) return complete ? t(lang, 'home.deckComplete') : t(lang, cards === 1 ? 'home.deckCards.1' : 'home.deckCards', { n: cards })
  return complete || n === cards ? say('decks.lack', n === 1) : say('decks.lackOf', n === 1)
}

/** The green check of a deck that can be played as it is. */
export const DeckOk = ({ lang, size }: { lang: Lang; size: number }) => <span className="home-ok" title={t(lang, 'home.allOwned')}><Icon name="check" size={size} /></span>

/** A closed deck in the list: the name, under it the Legend's domains and what is missing for how much. */
export function DeckLine({ lang, deck, icon }: { lang: Lang; deck: DeckInfo; icon: (domain: string) => string | undefined }) {
  return (
    <div className="grow deck-line">
      <span className="name">{deck.name}</span>
      <span className="deck-line-sub">
        {deck.legend?.domains?.map((d) => icon(d) && <img key={d} src={icon(d)} alt={d} title={d} draggable={false} />)}
        <span>
          {deckState(lang, deck)}
          {deck.missing > 0 && deck.missingEur != null && <> · <b>{fmtEur(lang, deck.missingEur)}</b></>}
        </span>
        {deck.complete && !deck.missing && <DeckOk lang={lang} size={14} />}
      </span>
    </div>
  )
}
