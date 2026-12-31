import { useState, type RefObject } from 'react'
import { cardThumb } from './cardImages'
import { fmtEur, type Lang } from './i18n'
import { Icon } from './Icon'
import type { Card } from './types'

/** What the search offers: a card, and what stands beside it. */
export type Hit = { key: string; card: Card; name: string; note: string; eur: number | null }

const show = (el: HTMLElement | null) => { if (el && !el.matches(':popover-open')) el.showPopover() }

/**
 * The search field of a window that collects cards (a purchase, a trade). The hits lie over the window (a popover), so it
 * does not jump while somebody types, and go once the field is left. ↑ / ↓ and Enter pick one, Escape first empties the
 * field.
 */
export function CardFinder<H extends Hit>({ lang, label, field, autoFocus, find, onPick }: {
  lang: Lang
  label: string
  field: RefObject<HTMLInputElement | null>
  autoFocus?: boolean
  find: (q: string) => H[]
  onPick: (hit: H) => void
}) {
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(false)
  /** The hit Enter takes. */
  const [at, setAt] = useState(0)
  const hits = open ? find(q.trim()) : []
  // They would cover the buttons of the window: closed until the field is used again.
  function pick(hit: H) {
    setQ('')
    setAt(0)
    setOpen(false)
    onPick(hit)
  }
  return (
    <div className="sold-add">
      <input
        ref={field}
        className="field"
        autoFocus={autoFocus}
        value={q}
        placeholder={label}
        aria-label={label}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true) }}
        onKeyDown={(e) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
          if (step && !open) setOpen(true)
          else if (step && hits.length) { e.preventDefault(); setAt((at + step + hits.length) % hits.length) }
          else if (e.key === 'Enter' && hits[at]) pick(hits[at])
          else if (e.key === 'Escape' && q) { e.stopPropagation(); setQ('') }
        }}
      />
      {hits.length > 0 && (
        <div ref={show} popover="manual" className="sold-add-hits buy-hits" role="list" onPointerDown={(e) => e.preventDefault()}>
          {hits.map((h, i) => (
            <button key={h.key} type="button" role="listitem" className={i === at ? 'at' : undefined} onPointerMove={() => setAt(i)} onClick={() => pick(h)}>
              <img className="deck-thumb" src={cardThumb(h.card)} alt="" />
              <span>
                <b>{h.name}</b>
                <small>{h.note}</small>
              </span>
              <em>{fmtEur(lang, h.eur)}</em>
              <Icon name="plus" size={15} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
