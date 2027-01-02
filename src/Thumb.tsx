import { cardThumb } from './cardImages'
import type { Card } from './types'

/** The small picture of a card in front of a row, an empty place for one that has none. */
export function Thumb({ c }: { c?: Card }) {
  const src = c ? cardThumb(c) : undefined
  return src
    ? <img className="mu-thumb" src={src} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
    : <span className="mu-thumb mu-thumb-empty" aria-hidden />
}
