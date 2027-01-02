import type { ButtonHTMLAttributes } from 'react'
import { cardThumb } from './cardImages'
import { displayCardName } from './deckHelpers'
import { curveType } from './deckStats'
import { Count } from './motion'
import { peek } from './peek'
import type { Card } from './types'

/** The art of a card as the ground of a strip, and its kind for the colour of the edge. */
export function stripLook(card: Card) {
  // The Promos' Battlefields come as upright files.
  const kind = card.types.includes('Battlefield') ? `field${card.set === 'PROMO' ? ' upright' : ''}` : curveType(card).toLowerCase()
  return { className: `strip kind-${kind}`, style: { backgroundImage: `url("${cardThumb(card)}")` } }
}

/** A card as a strip of its art, like in a deck tracker: its name over the dark side, its kind on the edge, the copies at
 *  the end (a deck holds each Battlefield once). What goes inside the tags stands before the copies. */
export function CardStrip({ card, n, cost, className, style, children, ...rest }: { card: Card; n: number; /** with its Energy in front */ cost?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const look = stripLook(card)
  return (
    <button type="button" className={`${look.className} ${className ?? ''}`} style={{ ...look.style, ...style }} {...peek(card)} {...rest}>
      {cost && <b>{card.energy ?? '–'}</b>}
      <span>{displayCardName(card)}</span>
      {children}
      {!card.types.includes('Battlefield') && <i>×<Count n={n} /></i>}
    </button>
  )
}
