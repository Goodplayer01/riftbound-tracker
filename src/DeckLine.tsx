import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import type { Card } from './types'

/** "5 missing" next to "Complete" would sound wrong: it is the user who lacks them, the deck has all it needs. */
export const lackText = (lang: Lang, n: number) => t(lang, n === 1 ? 'decks.lackOne' : 'decks.lack', { n })

/** What the deck list and the home page say about a deck. */
export type DeckInfo = { id: string; name: string; legend?: Card; cards: number; complete: boolean; missing: number; missingEur: number | null }

/** A closed deck in the list: the name, under it the Legend's domains and whether the deck can be played as it is. */
export function DeckLine({ lang, deck, icon }: { lang: Lang; deck: DeckInfo; icon: (domain: string) => string | undefined }) {
  return (
    <div className="grow deck-line">
      <span className="name">{deck.name}</span>
      <span className="deck-line-sub">
        {deck.legend?.domains?.map((d) => icon(d) && <img key={d} src={icon(d)} alt={d} title={d} draggable={false} />)}
        <span>
          {deck.complete ? t(lang, 'home.deckComplete') : t(lang, 'home.deckCards', { n: deck.cards })}
          {deck.missing > 0 && <> · <b>{lackText(lang, deck.missing)}</b>{deck.missingEur != null && <> · {fmtEur(lang, deck.missingEur)}</>}</>}
        </span>
        {deck.complete && !deck.missing && <span className="home-ok" title={t(lang, 'home.allOwned')}><Icon name="check" size={14} /></span>}
      </span>
    </div>
  )
}
