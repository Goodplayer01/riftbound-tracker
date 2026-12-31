import { useState } from 'react'
import { cardArt, cardThumb } from './cardImages'
import { CardTilt } from './CardTilt'
import { displayCardName } from './deckHelpers'
import { t, type Lang } from './i18n'
import type { Card } from './types'

/** A card's picture, big: its sharp thumbnail until the full art is there, a Battlefield lying on its side. Needs the
 *  card's id as `key`. */
export function BigArt({ lang, card, foil }: { lang: Lang; card: Card; foil: boolean }) {
  const [ready, setReady] = useState(false)
  /** Its file stands upright (promos), so it is laid down. */
  const [turned, setTurned] = useState(false)
  const full = cardArt(card.image)
  const thumb = cardThumb(card)
  const small = thumb !== full ? thumb : undefined
  const wide = !!card.types?.includes('Battlefield')
  return (
    <CardTilt foil={foil}>
      <div
        className={`card-lightbox-art${wide ? ' wide' : ''}${ready ? '' : ' loading'}${small ? ' has-thumb' : ''}`}
        style={!ready && small ? { backgroundImage: `url("${small}")` } : undefined}
      >
        {full ? (
          <img
            src={full}
            alt={displayCardName(card)}
            className={turned ? 'bf-turned' : undefined}
            onError={(e) => {
              // Offline and not cached yet: the bundled thumbnail is better than nothing.
              if (small && e.currentTarget.src !== small) e.currentTarget.src = small
              else setReady(true)
            }}
            onLoad={(e) => {
              setReady(true)
              setTurned(wide && e.currentTarget.naturalHeight > e.currentTarget.naturalWidth)
            }}
          />
        ) : (
          <div className="card-lightbox-noart">{t(lang, 'card.noArt')}</div>
        )}
      </div>
    </CardTilt>
  )
}
