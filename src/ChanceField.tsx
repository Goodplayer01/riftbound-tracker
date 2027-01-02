import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { placeFaces, placeOf, reachOf } from './faces'
import { t, type Lang } from './i18n'
import { LegendFace } from './LegendArt'
import type { Card } from './types'

export type FieldLegend = { name: string; card: Card; p: number; share: number }

/** From here on a face has room for its number. */
const ROOMY = 46
/** A chance this close to 50 % is neither good nor bad. */
const EVEN = 0.02

export const toneOf = (p: number) => (p > 0.5 + EVEN ? 'up' : p < 0.5 - EVEN ? 'down' : 'even')

/** The opponents on a line, the hardest on the left and the easiest on the right, as big as they are common. Another Legend
 *  lets them slide to where they are for it. */
export function ChanceField({ lang, legends, height, onPick }: { lang: Lang; legends: FieldLegend[]; height: number; onPick: (name: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const see = () => setWidth(box.current!.clientWidth)
    see()
    const watch = new ResizeObserver(see)
    watch.observe(box.current!)
    return () => watch.disconnect()
  }, [])
  const faces = useMemo(() => (width ? placeFaces(legends, width, height) : []), [legends, width, height])
  const reach = reachOf(legends.map((l) => l.p))
  const ticks = [30, 40, 50, 60, 70].filter((n) => Math.abs(n / 100 - 0.5) <= reach - 0.01)
  return (
    <div className="cf" style={{ height }} ref={box}>
      {width > 0 && ticks.map((n) => <span key={n} className={`cf-tick${n === 50 ? ' middle' : ''}`} style={{ left: placeOf(n / 100, reach, width) }}>{n} %</span>)}
      <span className="cf-end">{t(lang, 'mu.hard')}</span>
      <span className="cf-end easy">{t(lang, 'mu.easy')}</span>
      {faces.map(({ x, y, size }, i) => {
        const { name, card, p } = legends[i]
        const text = `${Math.round(100 * p)} %`
        return (
          <button
            key={name}
            type="button"
            className={`cf-face ${toneOf(p)}${x < 90 ? ' left' : x > width - 90 ? ' right' : ''}`}
            style={{ '--size': `${size}px`, translate: `${x - size / 2}px ${height / 2 + y - size / 2}px` } as CSSProperties}
            data-say={`${card.name} ${text}`}
            aria-label={`${name}: ${text}`}
            onClick={() => onPick(name)}
          >
            <LegendFace card={card} />
            {size >= ROOMY && <b>{text}</b>}
          </button>
        )
      })}
    </div>
  )
}
