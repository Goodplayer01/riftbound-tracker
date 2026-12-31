import { useRef, useState } from 'react'
import { CardFinder, type Hit } from './CardFinder'
import { cardThumb } from './cardImages'
import { ownedQty } from './collection'
import { givenEur, type CopyLot } from './copies'
import { MoneyInput } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Glide } from './Glide'
import { Icon } from './Icon'
import { Count } from './motion'
import { dayText, fmtEur, t, type Lang } from './i18n'
import { peek } from './peek'
import { cardMatchesQuery } from './search'
import { localDay } from './soldLog'
import { bookTrade, entryEach, maybeTraded, type Shelf, type TradeLine } from './trade'
import type { Card } from './types'
import { EntryWindow } from './windows'

/** The copies a trade brought: `add` when they still have to join the collection. */
export type TradeAsk = { card: Card; lot: CopyLot; add: boolean }

type Line = TradeLine & { key: string }

/** How long a sale in person is offered as "that was the trade" before anybody types. */
const LATELY = 60 * 86400000
/** Most sales of the log among the hits, so the cards still get their turn. */
const SALES = 4
const HITS = 6

/** "Traded": which cards were given for this one. The same window for a new trade and for changing one. */
export function TradeDialog({ lang, ask, shelf, byId, findCards, foilOnly, priceOf, onClose, onSave }: {
  lang: Lang
  ask: TradeAsk
  shelf: Shelf
  byId: Map<string, Card>
  /** cards by name or code, owned ones first */
  findCards: (q: string) => Card[]
  foilOnly: (id: string) => boolean
  priceOf: (id: string, foil: boolean) => number | null
  onClose: () => void
  onSave: (next: Shelf) => void
}) {
  const { card, lot, add } = ask
  const [lines, setLines] = useState<Line[]>(() => (lot.traded ?? []).map((g) => ({ ...g, had: true, key: crypto.randomUUID() })))
  const [from, setFrom] = useState(lot.from ?? '')
  const [at, setAt] = useState(lot.at ?? localDay())
  const [take, setTake] = useState(true)
  const search = useRef<HTMLInputElement>(null)
  const nameOf = (id: string) => { const c = byId.get(id); return c ? displayCardName(c) : id }
  const book = (takes: boolean) => bookTrade(shelf, { id: card.id, lot, add, given: lines, from, at, take: takes }, { foilOnly, nameOf, newId: () => crypto.randomUUID() })
  const gone = book(true).gone
  const worth = givenEur(lines)

  const patch = (key: string, change: Partial<Line>) => setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...change } : l)))

  /** Sales in person first (that may have been the trade), then cards: without a search the ones for sale. */
  function find(q: string): (Hit & { line: TradeLine })[] {
    const since = localDay(new Date(Date.now() - LATELY))
    const sales = shelf.soldLog.flatMap((e) => {
      const c = byId.get(e.cardId ?? '')
      if (!c || !maybeTraded(e) || lines.some((l) => l.log === e.id) || (q ? !cardMatchesQuery(c, q) : e.at < since)) return []
      const kind = t(lang, e.foil ? 'qty.foil' : 'qty.normal')
      return [{ key: e.id, card: c, name: `${e.n}× ${e.name}`, note: `${kind} · ${t(lang, 'trade.sold', { day: dayText(lang, e.at) })}`, eur: e.eur, at: e.at, line: { id: c.id, n: e.n, foil: e.foil, eur: entryEach(e) ?? priceOf(c.id, e.foil), log: e.id } }]
    }).sort((a, b) => b.at.localeCompare(a.at)).slice(0, SALES)
    const found = q ? findCards(q) : Object.keys(shelf.saleList).flatMap((id) => (id === card.id ? [] : byId.get(id) ?? []))
    return [...sales, ...found.map((c) => {
      const own = shelf.collection[c.id]
      const foil = foilOnly(c.id) || (!own?.qty && !!own?.foil)
      const eur = priceOf(c.id, foil)
      return { key: c.id, card: c, name: displayCardName(c), note: `${c.code} · ${t(lang, 'decks.owns', { have: ownedQty(own) })}`, eur, line: { id: c.id, n: 1, foil, eur } }
    })].slice(0, HITS)
  }

  /** The same card once more raises its line. */
  function pick({ line }: { line: TradeLine }) {
    const same = lines.find((l) => !line.log && !l.log && !l.had && l.id === line.id && l.foil === line.foil)
    if (same) patch(same.key, { n: same.n + 1 })
    else setLines((prev) => [...prev, { ...line, key: crypto.randomUUID() }])
  }

  return (
    <EntryWindow
      lang={lang}
      titleId="trade-title"
      entered={[lines, from, at]}
      onClose={onClose}
      actions={(
        <>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
          <button type="button" className="btn small primary" disabled={!lines.length} onClick={() => onSave(book(take))}><Icon name="swap" />{t(lang, 'trade.save')}</button>
        </>
      )}
    >
      <div className="trade-head">
        <img className="deck-thumb" src={cardThumb(card)} alt="" {...peek(card)} />
        <div>
          <h2 id="trade-title">{t(lang, 'trade.title', { name: displayCardName(card) })}</h2>
          <p className="help sold-intro">{`${lot.n}× ${t(lang, lot.foil ? 'qty.foil' : 'qty.normal')} · ${card.code}`}</p>
        </div>
      </div>
      {lines.length > 0 && <div className="buy-cols"><span>{t(lang, 'trade.each')}</span></div>}
      <Glide as="ul" grow className="sold-list" onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).closest('.money-input')) search.current?.focus() }}>
        {lines.map((l) => {
          const c = byId.get(l.id)
          const sale = l.log && shelf.soldLog.find((e) => e.id === l.log)
          const kind = t(lang, l.foil ? 'qty.foil' : 'qty.normal')
          return (
            <li key={l.key} className="buy-line">
              <img className="deck-thumb" src={cardThumb(c)} alt="" {...peek(c)} />
              <span className="sold-card-name">
                {nameOf(l.id)}
                <small>{[c?.code, sale ? t(lang, 'trade.sold', { day: dayText(lang, sale.at) }) : ''].filter(Boolean).join(' · ')}</small>
              </span>
              {/* Already booked: how many of what kind is settled. */}
              {l.log || l.had ? <span className="buy-foil trade-fixed">{l.n}× {kind}</span> : (
                <>
                  {foilOnly(l.id) ? <span className="buy-foil">{kind}</span> : (
                    <div className="copy-source" role="group" aria-label={t(lang, 'qty.foil')}>
                      {[false, true].map((foil) => (
                        <button
                          key={String(foil)}
                          type="button"
                          className={l.foil === foil ? 'on' : ''}
                          aria-pressed={l.foil === foil}
                          onClick={() => patch(l.key, { foil, eur: l.eur === priceOf(l.id, l.foil) ? priceOf(l.id, foil) : l.eur })}
                        >{t(lang, foil ? 'qty.foil' : 'qty.normal')}</button>
                      ))}
                    </div>
                  )}
                  <div className="qty">
                    <button type="button" disabled={l.n <= 1} aria-label={t(lang, 'sold.less')} onClick={() => patch(l.key, { n: l.n - 1 })}>−</button>
                    <Count n={l.n} />
                    <button type="button" aria-label={t(lang, 'sold.more')} onClick={() => patch(l.key, { n: l.n + 1 })}>+</button>
                  </div>
                </>
              )}
              <span className="sold-price"><MoneyInput live lang={lang} value={l.eur} label={t(lang, 'trade.each')} onChange={(eur) => patch(l.key, { eur })} /></span>
              <button type="button" className="sold-del" aria-label={t(lang, 'trade.remove')} title={t(lang, 'trade.remove')} onClick={() => setLines((prev) => prev.filter((x) => x !== l))}>
                <Icon name="x" size={15} />
              </button>
            </li>
          )
        })}
      </Glide>
      <CardFinder lang={lang} label={t(lang, 'trade.find')} field={search} autoFocus find={find} onPick={pick} />
      <div className="sold-settings buy-settings trade-settings">
        <label>
          {t(lang, 'trade.with')}
          <input className="field" value={from} placeholder={t(lang, 'trade.withPh')} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label>
          {t(lang, 'trade.at')}
          <input type="date" className="field" value={at} onChange={(e) => e.target.value && setAt(e.target.value)} />
        </label>
      </div>
      {gone.length > 0 && (
        <label className="trade-take">
          <input type="checkbox" checked={take} onChange={(e) => setTake(e.target.checked)} />
          <span>
            {t(lang, 'trade.take')}
            <small>{t(lang, 'trade.takeHint', { what: gone.map((g) => `${g.n}× ${nameOf(g.id)}`).join(', ') })}</small>
          </span>
        </label>
      )}
      <dl className="sold-receipt trade-worth">
        <div className="sold-receipt-sum sold-receipt-total">
          <dt>{t(lang, 'trade.worth')}<small>{lot.n > 1 && worth ? t(lang, 'trade.worthEach', { eur: fmtEur(lang, worth / lot.n) ?? '' }) : t(lang, 'trade.worthHint')}</small></dt>
          <dd>{fmtEur(lang, worth ?? 0)}</dd>
        </div>
      </dl>
    </EntryWindow>
  )
}
