import type { HTMLAttributes, ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { MoneyInput } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { Count } from './motion'
import type { Card, Owned } from './types'

/** A card on the wishlist: which one and how many, what it costs now and the price to wait for. Once it is down there, the
 *  row lights up from its price. */
export function WishRow({ lang, card, want, foilOnly, eur, target, picture, tags, onCm, onBump, onTarget, onGot, onRemove, ...row }: {
  lang: Lang
  card: Card
  want: Owned
  foilOnly: boolean
  /** per copy, null without a price */
  eur: number | null
  target: number | null
  picture: ReactNode
  tags: ReactNode
  /** opens the card on Cardmarket */
  onCm?: () => void
  onBump: (field: 'qty' | 'foil', delta: number) => void
  onTarget: (eur: number | null) => void
  onGot: () => void
  onRemove: () => void
} & HTMLAttributes<HTMLDivElement>) {
  const hit = eur != null && target != null && eur <= target
  return (
    <div {...row} data-row={card.id} className={`list-item wish-row${hit ? ' hit' : ''}`}>
      <Ambient src={cardThumb(card)} />
      {picture}
      <div className="wish-what">
        <button type="button" className="name name-link" title={t(lang, 'price.openCm')} disabled={!onCm} onClick={onCm}>{displayCardName(card)}</button>
        <div className="card-tags">{tags}</div>
        <div className="wish-want">
          {(foilOnly ? ['foil'] as const : ['qty', 'foil'] as const).map((f) => (
            <span key={f} className="row-coll-line">
              <span className="qty">
                <button type="button" aria-label={t(lang, 'sold.less')} disabled={!want[f]} onClick={() => onBump(f, -1)}>−</button>
                <Count n={want[f]} className={want[f] ? 'have' : ''} />
                <button type="button" aria-label={t(lang, 'sold.more')} onClick={() => onBump(f, 1)}>+</button>
              </span>
              <span className="row-coll-kind">{t(lang, f === 'foil' ? 'qty.foil' : 'qty.normal')}{f === 'foil' && <Icon name="sparkle" size={10} className="foil-star" />}</span>
            </span>
          ))}
        </div>
      </div>
      <div className="wish-price">
        <b>{fmtEur(lang, eur) ?? '–'}</b>
        <label className="wish-target">
          <Icon name="bell" size={14} />
          <MoneyInput lang={lang} value={target} label={t(lang, 'alert.target')} placeholder={t(lang, 'alert.targetPh')} onChange={onTarget} />
        </label>
        {target != null && eur != null && <small>{hit ? t(lang, 'alert.hit') : t(lang, 'alert.over', { eur: fmtEur(lang, eur - target) ?? '' })}</small>}
      </div>
      <div className="wish-do">
        <button type="button" className="btn small positive" title={t(lang, 'wish.gotHint')} onClick={onGot}><Icon name="check" />{t(lang, 'wish.got')}</button>
        <button type="button" className="btn icon small ghost wipe" title={t(lang, 'wish.remove')} aria-label={t(lang, 'wish.remove')} onClick={onRemove}><Icon name="trash" size={15} /></button>
      </div>
    </div>
  )
}
