import { useRef, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { MoneyInput } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { cardWord, fmtEur, t, type Lang } from './i18n'
import { Count } from './motion'
import { peek } from './peek'
import type { Card, Owned } from './types'

/** The lists on the left (wishlist, cards for sale, borrowed): a row per card in the light of its own art. */
type RowProps = HTMLAttributes<HTMLDivElement> & {
  lang: Lang
  card: Card
  picture: ReactNode
  /** set, bans, decks and so on, after them the card's code */
  tags: ReactNode
  /** opens the card on Cardmarket */
  onCm?: () => void
}

/** Which card and how many, what it is worth, then what to do with it. `more` only shows with the pointer. */
function Row({ lang, card, picture, tags, onCm, lead, counts, price, act, more, className = '', ...row }: RowProps & {
  lead?: ReactNode
  counts: ReactNode
  price: ReactNode
  act: ReactNode
  more: ReactNode
}) {
  return (
    <div {...row} {...peek(card)} data-row={card.id} className={`list-item art-row${className}`}>
      <Ambient src={cardThumb(card)} />
      {lead}
      {picture}
      <div className="art-row-what">
        <button type="button" className="name name-link" title={t(lang, 'price.openCm')} disabled={!onCm} onClick={onCm}>{displayCardName(card)}</button>
        <div className="card-tags">{tags}</div>
        <div className="art-row-counts">{counts}</div>
      </div>
      <div className="art-row-price" data-peek="">{price}</div>
      <div className="art-row-do" data-peek=""><span>{act}<span className="art-row-more">{more}</span></span></div>
    </div>
  )
}

function Stepper({ lang, n, min = 0, max = Infinity, full, onBump }: { lang: Lang; n: number; min?: number; max?: number; full?: string; onBump: (delta: number) => void }) {
  return (
    <span className="qty">
      <button type="button" aria-label={t(lang, 'sold.less')} disabled={n <= min} onClick={() => onBump(-1)}>−</button>
      <Count n={n} className={n ? 'some' : ''} />
      <button type="button" aria-label={t(lang, 'sold.more')} disabled={n >= max} title={n >= max ? full : undefined} onClick={() => onBump(1)}>+</button>
    </span>
  )
}

const Bin = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button type="button" className="btn icon small ghost wipe" title={label} aria-label={label} onClick={onClick}><Icon name="trash" size={15} /></button>
)

/** A wish: what the card costs now and the price to wait for. Once it is down there, the row lights up from its price. */
export function WishRow({ lang, want, foilOnly, eur, target, onBump, onTarget, onGot, onRemove, ...row }: RowProps & {
  want: Owned
  foilOnly: boolean
  /** per copy, null without a price */
  eur: number | null
  target: number | null
  onBump: (field: 'qty' | 'foil', delta: number) => void
  onTarget: (eur: number | null) => void
  onGot: () => void
  onRemove: () => void
}) {
  const hit = eur != null && target != null && eur <= target
  return (
    <Row
      {...row}
      lang={lang}
      className={hit ? ' hit' : ''}
      counts={(foilOnly ? ['foil'] as const : ['qty', 'foil'] as const).map((f) => (
        <span key={f} className="row-coll-line">
          <Stepper lang={lang} n={want[f]} onBump={(delta) => onBump(f, delta)} />
          <span className="row-coll-kind">{t(lang, f === 'foil' ? 'qty.foil' : 'qty.normal')}{f === 'foil' && <Icon name="sparkle" size={10} className="foil-star" />}</span>
        </span>
      ))}
      price={<>
        <b>{fmtEur(lang, eur) ?? '–'}</b>
        <label className="art-row-field">
          <Icon name="bell" size={14} />
          <MoneyInput lang={lang} value={target} label={t(lang, 'alert.target')} placeholder={t(lang, 'alert.targetPh')} onChange={onTarget} />
        </label>
        {target != null && eur != null && <small>{hit ? t(lang, 'alert.hit') : t(lang, 'alert.over', { eur: fmtEur(lang, eur - target) ?? '' })}</small>}
      </>}
      act={<button type="button" className="btn small positive" title={t(lang, 'wish.gotHint')} onClick={onGot}><Icon name="check" />{t(lang, 'wish.got')}</button>}
      more={<Bin label={t(lang, 'wish.remove')} onClick={onRemove} />}
    />
  )
}

/** A card for sale: how many of the owned copies, the price of one (the user's own, else Cardmarket's) and all together. */
export function SaleRow({ lang, qty, have, market, ask, sum, picked, onPick, onBump, onAsk, onSold, onRemove, ...row }: RowProps & {
  qty: number
  have: number
  /** Cardmarket's price of a copy, 0 without one */
  market: number
  ask: number | null
  sum: number
  picked: boolean
  onPick: () => void
  onBump: (delta: number) => void
  onAsk: (eur: number | null) => void
  onSold: () => void
  onRemove: () => void
}) {
  return (
    <Row
      {...row}
      lang={lang}
      className={` sale-row${picked ? ' picked' : ''}`}
      lead={<input type="checkbox" data-peek="" checked={picked} aria-label={`${t(lang, 'sales.select')}: ${displayCardName(row.card)}`} title={t(lang, 'sales.selectHint')} onChange={onPick} />}
      counts={<span className="row-coll-line">
        <Stepper lang={lang} n={qty} max={have} onBump={onBump} />
        <span className="row-coll-kind">{t(lang, 'sales.of', { n: have })}</span>
      </span>}
      price={<>
        <b>{fmtEur(lang, sum || null) ?? '–'}</b>
        <label className="art-row-field" title={t(lang, 'sales.listedForHint')}>
          <span>{t(lang, 'sales.each')}</span>
          <MoneyInput lang={lang} value={ask} label={t(lang, 'sales.listedForHint')} placeholder={market > 0 ? fmtEur(lang, market)?.replace(/[^\d.,]/g, '') : undefined} onChange={onAsk} />
        </label>
        {market > 0 && <small>{ask == null ? t(lang, 'sales.byMarket') : `Cardmarket ${fmtEur(lang, market)}`}</small>}
      </>}
      act={<button type="button" className="btn small positive" title={t(lang, 'sales.markSold')} onClick={onSold}><Icon name="sold" />{t(lang, 'sold.history')}</button>}
      more={<Bin label={t(lang, 'sales.remove')} onClick={onRemove} />}
    />
  )
}

/** The ticked cards for sale over the end of their list: what they come to, sold in one go. It keeps its last words while
 *  it goes. */
export function PickBar({ lang, n, eur, onSold, onClear }: { lang: Lang; n: number; eur: number; onSold: () => void; onClear: () => void }) {
  const last = useRef({ n, eur })
  if (n) last.current = { n, eur }
  const now = last.current
  return (
    <div className={`pick-bar${n ? ' on' : ''}`} inert={!n}>
      <span><b><Count n={now.n} /> {cardWord(lang, now.n)}</b>{now.eur > 0 && ` · ${fmtEur(lang, now.eur)}`}</span>
      <button type="button" className="btn small primary" onClick={onSold}><Icon name="sold" />{t(lang, 'sales.markSold')}</button>
      <button type="button" className="btn icon small ghost" title={t(lang, 'sales.unpick')} aria-label={t(lang, 'sales.unpick')} onClick={onClear}><Icon name="x" size={14} /></button>
    </div>
  )
}

/** A lent card, or one borrowed from somebody (`from`). Most of them come back, some change hands for good (`onSettle`). */
export function LentRow({ lang, qty, max, have, from, eur, onBump, onBack, onSettle, ...row }: RowProps & {
  qty: number
  max: number
  /** owned copies, what somebody else lent does not count */
  have: number
  from: boolean
  /** per copy, null without a price */
  eur: number | null
  onBump: (delta: number) => void
  onBack: () => void
  onSettle: () => void
}) {
  const settle = t(lang, from ? 'borrowed.keepTitle' : 'borrowed.gaveTitle')
  return (
    <Row
      {...row}
      lang={lang}
      counts={<span className="row-coll-line">
        <Stepper lang={lang} n={qty} max={max} full={t(lang, 'borrowed.noAvail')} onBump={onBump} />
        {!from && <span className="row-coll-kind">{t(lang, 'sales.of', { n: have })}</span>}
      </span>}
      price={eur != null && <>
        <b>{fmtEur(lang, eur * qty)}</b>
        {qty > 1 && <small>{t(lang, 'sales.each')} {fmtEur(lang, eur)}</small>}
      </>}
      act={<button type="button" className="btn small positive" title={t(lang, from ? 'borrowed.backFromHint' : 'borrowed.backHint')} onClick={onBack}><Icon name="check" />{t(lang, from ? 'borrowed.backFrom' : 'borrowed.back')}</button>}
      more={<button type="button" className="btn icon small ghost" title={settle} aria-label={settle} onClick={onSettle}><Icon name={from ? 'card-plus' : 'lend'} size={16} /></button>}
    />
  )
}

/** A closed entry of the Borrowed tab: who, which way and how much, at its end the most valuable cards in a fan. */
export function LentLine({ lang, name, from, cards, eur, faces }: { lang: Lang; name: string; from: boolean; cards: number; eur: number; faces: Card[] }) {
  return (
    <>
      <div className="grow deck-line">
        <span className="name">{name}</span>
        <span className="deck-line-sub">
          <Icon name={from ? 'arrow-down-left' : 'arrow-up-right'} size={15} className={from ? 'lent-from' : undefined} />
          <span>{t(lang, from ? 'borrowed.sumFrom' : 'borrowed.sumLent', { n: cards, cardWord: cardWord(lang, cards) })}{eur > 0 && <> · <b>~{fmtEur(lang, eur)}</b></>}</span>
        </span>
      </div>
      {faces.length > 0 && (
        <span className="card-fan" aria-hidden="true" style={{ '--n': faces.length } as CSSProperties}>
          {faces.map((c, i) => <img key={c.id} data-face={c.id} src={cardThumb(c)} alt="" draggable={false} style={{ '--i': i } as CSSProperties} />)}
        </span>
      )}
    </>
  )
}
