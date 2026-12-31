import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { Thumb } from './MatchupView'
import { RollingSum } from './motion'
import { priceMovers, valueAt, type Mover, type PricePoint } from './priceHistory'
import type { Collection } from './storage'
import type { Card } from './types'
import { ValueChart } from './ValueChart'

const RANGES = ['7', '30', '90', '365', 'all'] as const
export type ValueRange = (typeof RANGES)[number]
const DAY = 86400000

/** Copies of one card with a purchase price: what they cost and what they are worth today. */
export type InvestRow = { card: Card; copies: number; paid: number; worth: number }

function fmtPct(lang: Lang, from: number, to: number) {
  if (from <= 0) return ''
  const pct = ((to - from) / from) * 100
  const s = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: Math.abs(pct) < 100 ? 1 : 0, signDisplay: 'exceptZero' }).format(pct)
  return `${s.replace('-', '−')} %`
}

const tone = (n: number) => (n < 0 ? 'value-down' : 'value-up')

/** What the collection was worth over time, what moved it, and what the bought cards have gained. */
export function ValueHistory(props: {
  lang: Lang
  points: PricePoint[]
  collection: Collection
  /** Copies weighted by condition (an EX copy counts 0.85), for the value line. */
  weighted: Collection
  byId: Map<string, Card>
  invest: { copies: number; paid: number; worth: number; rows: InvestRow[] }
  /** the range it opens with */
  start: ValueRange
  onBack: () => void
  onOpenCard: (c: Card) => void
}) {
  const { lang, points, collection, byId, invest } = props
  const [picked, setPicked] = useState<ValueRange>(props.start)

  // A range longer than the history would only show the same as "All".
  const days = points.length ? (Date.parse(points[points.length - 1].at) - Date.parse(points[0].at)) / DAY : 0
  const ranges = RANGES.filter((r) => r === 'all' || Number(r) < days)
  const range = ranges.includes(picked) ? picked : 'all'

  const shown = useMemo(() => {
    if (range === 'all' || points.length === 0) return points
    const cut = Date.parse(points[points.length - 1].at) - Number(range) * DAY
    const inRange = points.filter((p) => Date.parse(p.at) > cut)
    // The newest snapshot at least that old is where the range starts, as on the home page.
    const before = points.filter((p) => Date.parse(p.at) <= cut).pop()
    return before ? [before, ...inRange] : inRange
  }, [points, range])

  const series = useMemo(() => shown.map((p) => ({ at: p.at, eur: valueAt(p, props.weighted) })), [shown, props.weighted])
  const movers = useMemo(() => (shown.length < 2
    ? { up: [] as Mover[], down: [] as Mover[] }
    : priceMovers(shown[0], shown[shown.length - 1], collection, byId, 8)
  ), [shown, collection, byId])
  const gains = useMemo(() => {
    const rows = invest.rows.map((r) => ({ ...r, gain: r.worth - r.paid })).sort((a, b) => b.gain - a.gain)
    return { up: rows.filter((r) => r.gain >= 0).slice(0, 10), down: rows.filter((r) => r.gain < 0).reverse().slice(0, 10) }
  }, [invest])

  const now = series[series.length - 1]?.eur ?? 0
  const first = series[0]?.eur ?? 0
  const longDay = (at: string) => new Date(at).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

  /** Two lists side by side on one scale: the longer the tint behind a row, the more it moved. */
  function lists(up: [string, ReactNode[]], down: [string, ReactNode[]], none: string) {
    return (
      <div className="value-movers-row">
        {[up, down].map(([title, rows]) => (
          <section key={title} className="panel value-movers">
            <h3>{title}</h3>
            {rows.length ? rows : <p className="sub">{none}</p>}
          </section>
        ))}
      </div>
    )
  }
  const row = (key: string, card: Card, sub: string, from: number, to: number, delta: number, most: number) => (
    <button key={key} type="button" className={`mover-row vh-row${delta < 0 ? ' down' : ''}`} style={{ '--share': Math.abs(delta) / (most || 1) } as CSSProperties} data-card-id={card.id} onClick={() => props.onOpenCard(card)}>
      <Thumb c={card} />
      <span className="mover-name"><b>{displayCardName(card)}</b><span className="sub">{card.code} · {sub}</span></span>
      <span className="mover-price">
        <b className={tone(delta)}>{fmtSignedEur(lang, delta)}</b>
        <span className="sub">{fmtEur(lang, from)} → {fmtEur(lang, to)}{from > 0 && ` · ${fmtPct(lang, from, to)}`}</span>
      </span>
    </button>
  )
  const mostMoved = Math.max(0, ...[...movers.up, ...movers.down].map((m) => Math.abs(m.delta)))
  const moverRow = (m: Mover) => row(`${m.card.id}-${m.foil}`, m.card, `${m.foil ? 'Foil · ' : ''}${m.copies}×`, m.from, m.to, m.delta, mostMoved)
  const mostGained = Math.max(0, ...[...gains.up, ...gains.down].map((r) => Math.abs(r.gain)))
  const gainRow = (r: InvestRow & { gain: number }) => row(r.card.id, r.card, `${r.copies}×`, r.paid, r.worth, r.gain, mostGained)
  const gain = invest.worth - invest.paid

  const head = (
    <header className="binder-head">
      <button type="button" className="btn icon" title={t(lang, 'collection.back')} aria-label={t(lang, 'collection.back')} onClick={props.onBack}><Icon name="arrow-left" /></button>
      <h2 className="section-title">{t(lang, 'value.title')}</h2>
    </header>
  )
  if (!Object.values(collection).some((o) => o.qty || o.foil)) return <div className="value-view sub-view">{head}<div className="panel empty">{t(lang, 'value.empty')}</div></div>

  return (
    <div className="value-view sub-view">
      {head}
      <section className="panel">
        <header className="vh-head">
          <div className="vh-sum">
            <small>{t(lang, 'value.now')}</small>
            <b>{fmtEur(lang, now)}</b>
            {series.length > 1 && (
              <p>
                <b className={tone(now - first)}><RollingSum value={now - first} format={(n) => fmtSignedEur(lang, n)} />{first > 0 && ` (${fmtPct(lang, first, now)})`}</b>
                {t(lang, 'home.since', { date: longDay(series[0].at) })}
              </p>
            )}
          </div>
          {ranges.length > 1 && (
            <div className="hand-seg">
              {ranges.map((r) => (
                <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setPicked(r)}>
                  {t(lang, `value.range.${r}`)}
                </button>
              ))}
            </div>
          )}
        </header>
        {series.length > 1 ? <ValueChart lang={lang} series={series} /> : <p className="help">{t(lang, 'value.tooFew')}</p>}
        <p className="help vh-note">{t(lang, 'value.help')}</p>
      </section>

      {lists([t(lang, 'value.up'), movers.up.map(moverRow)], [t(lang, 'value.down'), movers.down.map(moverRow)], t(lang, 'value.noMovers'))}

      <section className="panel">
        <div className="vh-invest">
          <div className="vh-sum">
            <small>{t(lang, 'invest.title')}</small>
            {invest.copies > 0 && <b className={tone(gain)}>{fmtSignedEur(lang, gain)}{invest.paid > 0 && <em>{fmtPct(lang, invest.paid, invest.worth)}</em>}</b>}
          </div>
          {invest.copies > 0 && (
            <dl className="vh-bars">
              {([['paid', invest.paid], ['worth', invest.worth]] as const).map(([k, eur]) => (
                <div key={k} className={k} style={{ '--share': eur / (Math.max(invest.paid, invest.worth) || 1) } as CSSProperties}>
                  <dt>{t(lang, `invest.${k}`, { n: invest.copies })}</dt>
                  <dd>{fmtEur(lang, eur)}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <p className="help vh-note">{t(lang, 'invest.help')}</p>
      </section>
      {invest.copies > 0 && lists([t(lang, 'invest.up'), gains.up.map(gainRow)], [t(lang, 'invest.down'), gains.down.map(gainRow)], t(lang, 'invest.none'))}
    </div>
  )
}
