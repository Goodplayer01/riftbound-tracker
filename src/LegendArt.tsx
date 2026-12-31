import { faceClose, faceStyle } from './bannerArt'
import { cardThumb, layeredArtBackground } from './cardImages'
import type { Card } from './types'

/** A Legend that runs out from the right edge of its panel, the face always in its place. `seen`: how much of the card's
 *  height there is room for, about. The panel needs its own stacking context. */
export function LegendArt({ card, seen }: { card: Card; seen: number }) {
  return <span className="legend-art" aria-hidden style={{ backgroundImage: layeredArtBackground(card), ...faceStyle(card.id, seen) }} />
}

/** A Legend's face as a small square, empty for a deck without one. */
export function LegendFace({ card }: { card?: Card }) {
  return <span className="legend-face" aria-hidden style={card && { backgroundImage: `url("${cardThumb(card)}")`, ...faceClose(card.id) }} />
}
