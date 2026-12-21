import { useMemo, useState } from 'react'
import { MoneyInput, fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { Thumb } from './MatchupView'
import { cardMatchesQuery } from './search'
import { canBook, sideTotal, tradeBalance, type Trade, type TradeLine } from './trade'
import type { Card, Owned } from './types'

/** Up to this share of the bigger side a trade counts as even. */
const FAIR = 0.05

type Side = 'give' | 'take'

/** Trade calculator: what you give against what you get, at Cardmarket prices, then booked in one step. */
export function TradeView({ lang, trade, onChange, cards, byId, collection, wanted, foilOnly, priceOf, decksOf, onOpenCard, onBook, done }: {
  lang: Lang
  trade: Trade
  onChange: (t: Trade) => void
  /** catalogue without plain runes */
  cards: Card[]
  byId: Map<string, Card>
  collection: Record<string, Owned>
  /** cards on the wishlist */
  wanted: (id: string) => boolean
  foilOnly: (id: string) => boolean
  priceOf: (id: string, foil: boolean) => number | null
  /** names of the decks that need this card */
  decksOf: (id: string) => string[]
  onOpenCard: (c: Card) => void
  onBook: (t: Trade) => void
  /** message after a booked trade */
  done: string | null
}) {
  const [q, setQ] = useState<Record<Side, string>>({ give: '', take: '' })
  const b = tradeBalance(trade)

  /** Copies you own of one kind; foil only cards keep every copy as foil. */
  const have = (id: string, foil: boolean) => {
    const o = collection[id]
    return foilOnly(id) ? (o?.qty || 0) + (o?.foil || 0) : (foil ? o?.foil : o?.qty) || 0
  }
  const has = (side: Side, id: string, foil: boolean) => trade[side].some((l) => l.id === id && l.foil === foil)

  const hits = useMemo(() => {
    const find = (side: Side) => {
      if (q[side].trim().length < 2) return []
      return cards
        .filter((c) => cardMatchesQuery(c, q[side]) && (side === 'take' || have(c.id, false) + have(c.id, true) > 0))
        .slice(0, 6)
    }
    return { give: find('give'), take: find('take') }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- have only reads the collection
  }, [q, cards, collection])

  const setSide = (side: Side, lines: TradeLine[]) => onChange({ ...trade, [side]: lines })
  const setLine = (side: Side, i: number, patch: Partial<TradeLine>) => setSide(side, trade[side].map((l, j) => (j === i ? { ...l, ...patch } : l)))

  function add(side: Side, id: string) {
    // The normal copy first; the foil when there is no normal one (left) to give, or it is in already.
    const foil = foilOnly(id) || (side === 'give' ? have(id, false) === 0 || (has(side, id, false) && have(id, true) > 0) : has(side, id, false))
    const i = trade[side].findIndex((l) => l.id === id && l.foil === foil)
    if (i >= 0) {
      const l = trade[side][i]
      if (side === 'take' || l.n < have(id, foil)) setLine(side, i, { n: l.n + 1 })
    } else setSide(side, [...trade[side], { id, n: 1, foil, price: priceOf(id, foil) }])
    setQ({ ...q, [side]: '' })
  }

  // The collection may have changed in another tab since the card was put in.
  const ready = canBook(trade) && trade.give.every((l) => l.n <= have(l.id, l.foil))
  const verdict = b.give + b.take === 0 ? null : Math.abs(b.pct) <= FAIR ? 'even' : b.diff > 0 ? 'good' : 'bad'

  const renderSide = (side: Side) => (
    <section className="panel trade-side">
      <div className="trade-head">
        <h2><Icon name={side === 'give' ? 'arrow-up-right' : 'arrow-down-left'} />{t(lang, `trade.${side}`)}</h2>
        <b>{fmtEur(lang, sideTotal(trade[side]))}</b>
      </div>
      <div className="sold-add">
        <input
          className="field"
          value={q[side]}
          placeholder={t(lang, side === 'give' ? 'trade.searchOwn' : 'trade.searchAll')}
          aria-label={t(lang, side === 'give' ? 'trade.searchOwn' : 'trade.searchAll')}
          onChange={(e) => setQ({ ...q, [side]: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter' && hits[side][0]) add(side, hits[side][0].id) }}
        />
        {hits[side].length > 0 && (
          <div className="sold-add-hits" role="list">
            {hits[side].map((c) => (
              <button key={c.id} type="button" role="listitem" onClick={() => add(side, c.id)}>
                <Thumb c={c} />
                <span>
                  <b>{displayCardName(c)}</b>
                  <small>{[c.code, t(lang, 'decks.owns', { have: have(c.id, false) + (foilOnly(c.id) ? 0 : have(c.id, true)) }), fmtEur(lang, priceOf(c.id, foilOnly(c.id)))].filter(Boolean).join(' · ')}</small>
                </span>
                {side === 'take' && wanted(c.id) ? <Icon name="heart" size={15} /> : <Icon name="plus" size={15} />}
              </button>
            ))}
          </div>
        )}
      </div>
      {trade[side].length === 0 && <p className="empty">{t(lang, side === 'give' ? 'trade.giveEmpty' : 'trade.takeEmpty')}</p>}
      <ul className="trade-list">
        {trade[side].map((l, i) => {
          const c = byId.get(l.id)
          const max = side === 'give' ? have(l.id, l.foil) : 99
          const used = side === 'give' ? decksOf(l.id) : []
          // The other kind is only offered when it is not in the list yet (and owned, on your side).
          const canFlip = !foilOnly(l.id) && !has(side, l.id, !l.foil) && (side === 'take' || have(l.id, !l.foil) > 0)
          return (
            <li key={`${l.id}-${l.foil}`}>
              <button type="button" className="ds-thumb" aria-label={c ? displayCardName(c) : l.id} onClick={() => c && onOpenCard(c)}><Thumb c={c} /></button>
              <span className="mu-row-name">
                <b>{c ? displayCardName(c) : l.id}</b>
                <small>
                  {c?.code}
                  {used.length > 0 && <span className="trade-warn" title={used.join(', ')}> · {t(lang, 'trade.inDeck', { deck: used[0] + (used.length > 1 ? ` +${used.length - 1}` : '') })}</span>}
                  {side === 'take' && wanted(l.id) && <> · {t(lang, 'trade.onWish')}</>}
                </small>
              </span>
              <button
                type="button"
                className={`chip${l.foil ? ' active' : ''}`}
                aria-pressed={l.foil}
                disabled={!canFlip}
                onClick={() => setLine(side, i, { foil: !l.foil, price: priceOf(l.id, !l.foil), n: side === 'give' ? Math.min(l.n, have(l.id, !l.foil)) : l.n })}
              >{t(lang, 'qty.foil')}</button>
              <div className="qty">
                <button type="button" aria-label={t(lang, 'sold.less')} onClick={() => (l.n <= 1 ? setSide(side, trade[side].filter((_x, j) => j !== i)) : setLine(side, i, { n: l.n - 1 }))}>−</button>
                <b>{l.n}</b>
                <button type="button" disabled={l.n >= max} aria-label={t(lang, 'sold.more')} onClick={() => setLine(side, i, { n: l.n + 1 })}>+</button>
              </div>
              <MoneyInput lang={lang} value={l.price} label={t(lang, 'trade.price')} placeholder="0,00" onChange={(price) => setLine(side, i, { price })} />
              <button type="button" className="sold-del" aria-label={t(lang, 'sold.removeItem')} title={t(lang, 'sold.removeItem')} onClick={() => setSide(side, trade[side].filter((_x, j) => j !== i))}><Icon name="x" size={15} /></button>
            </li>
          )
        })}
      </ul>
      <label className="trade-cash">
        {t(lang, side === 'give' ? 'trade.pay' : 'trade.get')}
        <MoneyInput lang={lang} value={side === 'give' ? trade.pay : trade.get} label={t(lang, side === 'give' ? 'trade.pay' : 'trade.get')} placeholder="0,00" onChange={(v) => onChange({ ...trade, [side === 'give' ? 'pay' : 'get']: v })} />
      </label>
    </section>
  )

  return (
    <div className="trade-page">
      <p className="help">{t(lang, 'trade.help')}</p>
      {done && <p className="deck-notice" role="status">{done}</p>}
      <div className="panel trade-balance">
        <div className="deck-stat"><span>{t(lang, 'trade.give')}</span><b>{fmtEur(lang, b.give)}</b></div>
        <div className="trade-scale" aria-hidden>
          <span className="trade-scale-give" style={{ flex: b.give + b.take ? (b.give / (b.give + b.take)) * 100 : 50 }} />
          <span className="trade-scale-take" style={{ flex: b.give + b.take ? (b.take / (b.give + b.take)) * 100 : 50 }} />
        </div>
        <div className="deck-stat"><span>{t(lang, 'trade.take')}</span><b>{fmtEur(lang, b.take)}</b></div>
        <div className={`deck-stat${verdict === 'good' ? ' sold-up' : verdict === 'bad' ? ' sold-down' : ''}`}>
          <span>{t(lang, 'trade.diff')}</span>
          <b>{fmtSignedEur(lang, b.diff)}</b>
          {verdict && <small>{t(lang, `trade.${verdict}`)}</small>}
        </div>
      </div>
      <div className="trade-sides">{renderSide('give')}{renderSide('take')}</div>
      <div className="panel trade-foot">
        <label>{t(lang, 'trade.with')}<input className="field" value={trade.with} maxLength={60} placeholder={t(lang, 'trade.withPh')} onChange={(e) => onChange({ ...trade, with: e.target.value })} /></label>
        <label>{t(lang, 'games.date')}<input type="date" className="field" value={trade.at} onChange={(e) => e.target.value && onChange({ ...trade, at: e.target.value })} /></label>
        <p className="help">{t(lang, 'trade.bookHelp')}</p>
        <button type="button" className="btn primary" disabled={!ready} title={ready ? undefined : t(lang, 'trade.notReady')} onClick={() => onBook(trade)}><Icon name="handshake" />{t(lang, 'trade.book')}</button>
      </div>
    </div>
  )
}
