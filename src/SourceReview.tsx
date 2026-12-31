import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { BigArt } from './BigArt'
import { cardThumb, preloadArt } from './cardImages'
import { PACK_KINDS, type PackSource } from './copies'
import { MoneyInput } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { cardWord, fmtEur, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { canFly, fly, leaveList, spotOf, type Spot } from './motion'
import { hidePeek, peek, peekSpot } from './peek'
import type { Card } from './types'

/** A card with copies whose source is open: how many (none once all have one) and what those are worth. */
export type OpenCard = { card: Card; n: number; eur: number }

const lies = (c: Card) => !!c.types?.includes('Battlefield')

/**
 * "Add sources": on the right the cards with copies whose source is open, on the left the one at hand in the light of its
 * art. The next card flies out of the list onto the one before; a done card leaves the list then.
 */
export function SourceReview({ lang, rows, at, done, min, head, editor, pack, isFoil, badge, onPack, onOpen, onGo }: {
  lang: Lang
  rows: OpenCard[]
  at: OpenCard
  /** cards done since the app was started */
  done: number
  /** copies worth less are left out */
  min: number
  /** name, set, decks and prices of the card at hand */
  head: ReactNode
  editor: ReactNode
  /** what "Pulled" fills in */
  pack: PackSource
  isFoil: (c: Card) => boolean
  badge: (c: Card) => ReactNode
  onPack: (pack: PackSource) => void
  onOpen: (c: Card) => void
  onGo: (id: string | null, done: boolean) => void
}) {
  const { card, n } = at
  const list = useRef<HTMLDivElement>(null)
  const art = useRef<HTMLDivElement>(null)
  const next = useRef<HTMLButtonElement>(null)
  const left = useRef(n)
  left.current = n
  /** Where the next card takes off. */
  const take = useRef<Spot | null>(null)
  /** The card at hand, and under it the one before until it has landed there. */
  const [pile, setPile] = useState([card])
  if (pile[pile.length - 1].id !== card.id) setPile([pile[pile.length - 1], card])

  const i = rows.findIndex((r) => r.card.id === card.id)
  const beside = (step: number) => (rows.length > 1 ? rows[(i + step + rows.length) % rows.length] : undefined)
  const after = beside(1)?.card.image
  useEffect(() => { preloadArt(after) }, [after])

  const rowOf = (id: string) => list.current?.querySelector<HTMLElement>(`[data-card-id="${CSS.escape(id)}"]`)
  function go(to: OpenCard | undefined) {
    if (to?.card.id === card.id) return
    const change = () => {
      const row = to && rowOf(to.card.id)
      row?.scrollIntoView({ block: 'nearest' })
      // Out of the big picture at the pointer, else out of its row. There a Battlefield stands upright.
      const pic = to && !lies(to.card) && row?.querySelector('img')
      take.current = to?.card.image && canFly() ? peekSpot(to.card.image) ?? (pic ? spotOf(pic) : null) : null
      onGo(to?.card.id ?? null, n === 0)
    }
    const row = rowOf(card.id)
    if (n === 0 && row) void leaveList([row], change)
    else change()
  }

  useLayoutEffect(() => {
    const from = take.current
    take.current = null
    hidePeek(!!from)
    rowOf(card.id)?.scrollIntoView({ block: 'nearest' })
    const alone = () => setPile((p) => (p[p.length - 1].id === card.id ? [card] : p))
    const top = art.current!.lastElementChild!
    const tilt = top.querySelector<HTMLElement>('.card-tilt')!
    const pic = tilt.querySelector('img')
    const src = from?.src ?? cardThumb(card)
    // A Battlefield does not cover the card before.
    if (lies(card) && canFly()) for (const el of [...art.current!.children].slice(0, -1)) el.animate({ opacity: [1, 0] }, { duration: 260, easing: 'ease-out', fill: 'forwards' })
    if (from && src && pic) {
      tilt.style.visibility = 'hidden'
      return fly(src, from, spotOf(pic), 420, () => { tilt.style.visibility = ''; alone() })
    }
    if (top === art.current!.firstElementChild || !canFly()) return alone()
    const fade = top.animate({ opacity: [0, 1] }, { duration: 260, easing: 'ease-out' })
    fade.finished.then(alone, alone)
    return () => fade.cancel()
  }, [card.id])

  // ← and → go through the list, unless a window is open or the user is typing a price.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      if (!step || document.querySelector('.card-lightbox:not(.leaving)') || (e.target as HTMLElement).closest?.('input, select, textarea')) return
      const to = beside(step)
      if (n && !to) return
      e.preventDefault()
      go(to)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const open = rows.filter((r) => r.n).length
  // The card at hand counts as soon as it is done.
  const ready = done + (n ? 0 : 1)
  return (
    <div className="split deck-split review sub-view">
      <section
        className="panel col-fill review-card"
        onKeyDown={(e) => {
          // Enter leaves the price field. With the card done, the next Enter goes on.
          if (e.key === 'Enter' && e.target instanceof HTMLInputElement) requestAnimationFrame(() => { if (!left.current) next.current?.focus() })
        }}
      >
        {pile.map((c) => <Ambient key={c.id} src={cardThumb(c)} />)}
        <div className="review-body">
          <div ref={art} className="review-art">
            {pile.map((c) => (
              <button key={c.id} type="button" data-card-id={c.id} aria-label={t(lang, 'card.enlarge')} onClick={() => onOpen(c)}>
                <BigArt lang={lang} card={c} foil={isFoil(c)} />
              </button>
            ))}
          </div>
          <div key={card.id} className="review-info">
            {head}
            {editor}
          </div>
        </div>
        <div className="review-foot">
          <div className="review-pack">
            <span>{t(lang, 'review.packLabel')}</span>
            <select className="select copy-select" aria-label={t(lang, 'copies.packKind')} value={pack.kind} onChange={(e) => onPack({ ...pack, kind: e.target.value as PackSource['kind'] })}>
              {PACK_KINDS.map((k) => <option key={k} value={k}>{t(lang, `copies.pack.${k}`)}</option>)}
            </select>
            <MoneyInput lang={lang} value={pack.eur} label={t(lang, 'copies.packPrice')} placeholder={t(lang, 'copies.packPh')} onChange={(eur) => onPack({ ...pack, eur })} />
          </div>
          {n === 0 && <span className="review-ok value-up"><Icon name="check" />{t(lang, 'review.cardDone')}</span>}
          {(n === 0 || rows.length > 1) && (
            <button ref={next} type="button" className={`btn${n ? '' : ' primary'}`} title={t(lang, 'review.keyHint')} onClick={() => go(beside(1))}>
              {t(lang, n ? 'review.skip' : 'review.next')}<Icon name="chevron-right" />
            </button>
          )}
        </div>
      </section>

      <section className="panel col-fill">
        <div className="toolbar list-head">
          <div className="list-title">
            <h2>{t(lang, 'sales.noDetails')}</h2>
            <p>
              <span>{t(lang, 'review.left', { n: open, cardWord: cardWord(lang, open), min: fmtEur(lang, min) ?? '' })}</span>
              {ready > 0 && <span className="value-up">{t(lang, 'review.done', { n: ready })}</span>}
            </p>
          </div>
        </div>
        <div className="review-progress" aria-hidden="true"><span style={{ width: `${(100 * ready) / (ready + open)}%` }} /></div>
        <div className="list">
          <div ref={list} className="review-rows" data-glide="">
            {rows.map((r) => (
              <button
                key={r.card.id}
                type="button"
                className={`review-row${r.card.id === card.id ? ' on' : ''}`}
                aria-current={r.card.id === card.id || undefined}
                data-row={r.card.id}
                data-card-id={r.card.id}
                {...peek(r.card)}
                onClick={() => go(r)}
              >
                <img className="deck-thumb" src={cardThumb(r.card)} alt="" loading="lazy" />
                <b>{r.n > 1 && `${r.n}× `}{displayCardName(r.card)}</b>
                {r.n ? <em>{fmtEur(lang, r.eur)}</em> : <Icon name="check" size={16} className="value-up" />}
                <small>{badge(r.card)}{r.card.code.replace(`${r.card.set}-`, '')}</small>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
