import { useLayoutEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from 'react'
import { cardThumb } from './cardImages'
import { fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { calm, foldRow, RollingSum } from './motion'
import { peek } from './peek'
import { DayLeaf } from './RecordMarks'
import { SetBadge } from './SetEmblem'
import { entryProfit, soldTotals, type SoldEntry } from './soldLog'
import type { Card } from './types'

/** So many months stand in the summary, the newest ones. */
const MONTHS = 12

/** From here on there is room for two columns of months; one alone would tear names and amounts far apart. */
const wide = window.matchMedia('(min-width: 2340px)')
function onWide(then: () => void) {
  wide.addEventListener('change', then)
  return () => wide.removeEventListener('change', then)
}

/** Noon, so no time zone moves the day. */
const noon = (day: string) => new Date(`${day}T12:00:00`)
const tone = (eur: number) => (eur < 0 ? 'sold-down' : 'sold-up')
const jumpTo = (month: string) => document.getElementById(`sold-${month}`)?.scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' })

/** The sales log: what all sales brought, as a sum that adds up, beside the sales by month and day. */
export function SoldView({ lang, log, byId, onOpenCard, onDelete, onSell }: {
  lang: Lang
  log: SoldEntry[]
  byId: Map<string, Card>
  onOpenCard: (c: Card) => void
  onDelete: (e: SoldEntry) => void
  /** to the cards for sale */
  onSell: () => void
}) {
  /** Newest first. `known`: at least one sale with price and cost, so there is a profit to speak of. */
  const months = useMemo(() => {
    const by = new Map<string, SoldEntry[]>()
    for (const e of [...log].sort((a, b) => b.at.localeCompare(a.at))) {
      const month = e.at.slice(0, 7)
      by.set(month, [...(by.get(month) ?? []), e])
    }
    return [...by].map(([month, entries]) => {
      const sum = soldTotals(entries)
      return { month, entries, sum, known: sum.open < entries.length }
    })
  }, [log])
  const all = useMemo(() => soldTotals(log), [log])
  const columns = Math.min(months.length, useSyncExternalStore(onWide, () => (wide.matches ? 2 : 1)))
  // A deleted sale that comes back opens its row again.
  const before = useRef(log)
  useLayoutEffect(() => {
    for (const e of log) if (!before.current.some((x) => x.id === e.id)) void foldRow(document.getElementById(`sale-${e.id}`)!, true)
    before.current = log
  }, [log])

  async function remove(e: SoldEntry) {
    const row = document.getElementById(`sale-${e.id}`)!
    row.inert = true
    await foldRow(row)
    onDelete(e)
  }

  if (!log.length) {
    return (
      <section className="panel sold-none sub-view">
        <div className="home-empty">
          <span className="app-toast-icon" aria-hidden><Icon name="sold" size={20} /></span>
          <span>{t(lang, 'sold.empty')}</span>
          <button type="button" className="btn" onClick={onSell}><Icon name="card-coin" />{t(lang, 'sales.viewCart')}</button>
        </div>
      </section>
    )
  }

  const known = all.open < log.length
  const fees = all.fees + all.postage
  const sold = log.reduce((n, e) => n + e.n, 0)
  const newest = months.slice(0, MONTHS)
  const most = Math.max(...newest.map((m) => Math.abs(m.sum.profit)))
  const monthName = (month: string) => noon(`${month}-15`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { month: 'long', year: 'numeric' })
  const copies = (n: number, key: string) => t(lang, n === 1 ? `${key}.1` : key, { n })

  return (
    <div className="sold-page sub-view" style={{ '--columns': columns } as CSSProperties}>
      <section className="panel sold-sum">
        <div className="vh-sum">
          <small>{t(lang, known ? 'sold.profit' : 'sold.revenue')}</small>
          <b className={known ? tone(all.profit) : undefined}>
            <RollingSum value={known ? all.profit : all.revenue} format={(n) => (known ? fmtSignedEur(lang, n) : fmtEur(lang, n)) ?? ''} />
          </b>
          <p>{copies(sold, 'sold.cards')}</p>
          {!known && <small>{t(lang, 'sold.openRow')}</small>}
          {/* How the revenue splits up; with a loss it does not reach that far. */}
          {all.profit > 0 && (
            <div className="sold-split" aria-hidden>
              {([['cost', all.paid], ['fees', fees], ['left', all.left], ['gain', all.profit]] as const).map(([k, eur]) => eur > 0 && <i key={k} className={`sold-part-${k}`} style={{ flexGrow: eur }} />)}
            </div>
          )}
        </div>
        {known && (
          <dl className="sold-lines">
            <div><dt>{t(lang, 'sold.revenue')}</dt><dd>{fmtEur(lang, all.revenue)}</dd></div>
            <div><dt><i className="sold-part-cost" />{t(lang, 'sold.cost')}</dt><dd>{fmtSignedEur(lang, -all.paid)}</dd></div>
            <div title={t(lang, 'sold.feesHelp')}><dt><i className="sold-part-fees" />{t(lang, 'sold.fees')}</dt><dd>{fmtSignedEur(lang, -fees)}</dd></div>
            {all.open > 0 && <div title={t(lang, 'sold.openRow')}><dt><i className="sold-part-left" />{t(lang, 'sold.open', { n: all.open })}</dt><dd>{fmtSignedEur(lang, -all.left)}</dd></div>}
          </dl>
        )}
        {months.length > 1 && known && (
          <div className="sold-months">
            <h3>{t(lang, 'sold.byMonth')}</h3>
            {newest.map((m) => (
              <button key={m.month} type="button" className={`vh-row${m.sum.profit < 0 ? ' down' : ''}`} style={{ '--share': Math.abs(m.sum.profit) / (most || 1) } as CSSProperties} onClick={() => jumpTo(m.month)}>
                {monthName(m.month)}
                <b className={m.known ? tone(m.sum.profit) : undefined}>{m.known ? fmtSignedEur(lang, m.sum.profit) : '—'}</b>
              </button>
            ))}
          </div>
        )}
      </section>

      {Array.from({ length: columns }, (_, column) => <div key={column} className="sold-log">
        {months.filter((_, i) => i % columns === column).map(({ month, entries, sum, known }) => (
          <section key={month} id={`sold-${month}`} className="panel sold-month" aria-label={monthName(month)}>
            <div className="sold-row sold-head">
              <h3>{monthName(month)}<small>{copies(entries.reduce((n, e) => n + e.n, 0), 'sold.count')}</small></h3>
              <span className="sold-num">{t(lang, 'sold.revenue')}<b>{fmtEur(lang, sum.revenue)}</b></span>
              <span className="sold-num sold-detail">{t(lang, 'sold.feesRow')}<b>{fmtSignedEur(lang, -(sum.fees + sum.postage))}</b></span>
              <span className="sold-num sold-detail">{t(lang, 'sold.cost')}<b>{known ? fmtEur(lang, sum.paid) : '—'}</b></span>
              <span className={`sold-num ${known ? tone(sum.profit) : ''}`}>{t(lang, 'sold.profit')}<b>{known ? fmtSignedEur(lang, sum.profit) : '—'}</b></span>
            </div>
            {entries.map((e, i) => {
              const card = byId.get(e.cardId ?? '')
              const got = byId.get(e.traded?.id ?? '')
              const profit = entryProfit(e)
              // Effect on the profit: commission and own postage take, the buyer's postage adds.
              const costs = (e.shipIn || 0) - (e.fee || 0) - (e.ship || 0)
              const newDay = e.at !== entries[i - 1]?.at
              const about = [
                e.foil && t(lang, 'qty.foil'),
                e.pulled ? t(lang, 'sold.pulled') : e.gifted && t(lang, 'sold.gifted'),
                e.ref?.startsWith('cm:') && 'Cardmarket',
                e.note,
                e.eur == null && t(lang, 'sold.noPrice'),
                e.cost == null && t(lang, 'sold.noCost'),
              ].filter(Boolean).join(' · ')
              return (
                <div
                  key={e.id}
                  id={`sale-${e.id}`}
                  data-card-id={card?.id}
                  className={`sold-row${newDay ? ' sold-day' : ''}${card ? ' sold-link' : ''}`}
                  onClick={(ev) => { if (card && !(ev.target as Element).closest('button')) onOpenCard(card) }}
                >
                  {newDay ? <DayLeaf lang={lang} at={noon(e.at)} /> : <span />}
                  {card ? <img className="deck-thumb" src={cardThumb(card)} alt="" loading="lazy" decoding="async" {...peek(card)} /> : <span className="deck-thumb deck-thumb-empty" />}
                  <span className="sold-name">
                    <button type="button" disabled={!card} onClick={() => card && onOpenCard(card)}>{e.n > 1 && `${e.n}× `}{e.name}</button>
                    <small>
                      {card && <SetBadge c={card} />}
                      {about && <span>{about}</span>}
                      {got && (
                        <button type="button" className="sold-for" onClick={() => onOpenCard(got)} {...peek(got)}>
                          <Icon name="swap" size={12} />{t(lang, 'sold.tradedFor', { name: displayCardName(got) })}
                        </button>
                      )}
                    </small>
                  </span>
                  <span className="sold-num">{fmtEur(lang, e.eur) ?? '—'}</span>
                  <span className="sold-num sold-detail">{costs ? fmtSignedEur(lang, costs) : '—'}</span>
                  <span className="sold-num sold-detail">{fmtEur(lang, e.cost) ?? '—'}</span>
                  <span className={`sold-num sold-gain ${profit == null ? '' : tone(profit)}`} title={profit == null ? t(lang, 'sold.openRow') : undefined}>{profit == null ? '—' : fmtSignedEur(lang, profit)}</span>
                  <button type="button" className="sold-del" aria-label={t(lang, 'sold.delete')} title={t(lang, 'sold.delete')} onClick={() => void remove(e)}><Icon name="trash" size={15} /></button>
                </div>
              )
            })}
          </section>
        ))}
      </div>)}
    </div>
  )
}
