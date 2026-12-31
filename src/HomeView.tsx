import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { EventHistory, Rivals } from './EventHistory'
import { HomeHero, type BannerLegend, type Profile, type Range } from './HomeHero'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { Thumb } from './MatchupView'
import { priceMovers, valueAt, type Mover, type PricePoint } from './priceHistory'
import { DayLeaf } from './RecordMarks'
import { loadRoadmap, upcoming, type RoadmapFile } from './roadmap'
import { whenText } from './RoadmapView'
import { localDay } from './soldLog'
import type { Card, Owned } from './types'

/** The value change and the movers look back this many days. */
const DAYS = 7
/** The line behind the value covers this many days. */
const SPARK_DAYS = 90
/** Movers under this many Euro are noise. */
const MIN_MOVE_EUR = 0.1
/** So many winners and so many losers, and so many decks and dates: the two columns end about level. */
const MOVERS = 5
const DECKS = 5
const DATES = 4

export type HomeDeck = { id: string; name: string; legend?: Card; cards: number; complete: boolean; missing: number; missingEur: number | null }
export type HomeTarget = 'value' | 'week' | 'decks' | 'roadmap' | 'buy'

/** Start page: the player's banner with their record, below it the events played and to come, and what the collection
 *  did since last week. Each block is a way into its tab. */
export function HomeView({ lang, profile, legend, onBanner, onSetup, value, points, weighted, collection, byId, decks, next, nextCount, onOpenCard, onOpenDeck, onGo }: {
  lang: Lang
  profile: Profile
  legend: BannerLegend | null
  onBanner: () => void
  onSetup: () => void
  /** collection value today */
  value: number | null
  points: PricePoint[]
  /** collection weighted by condition, for the value change */
  weighted: Record<string, { qty: number; foil: number }>
  collection: Record<string, Owned>
  byId: Map<string, Card>
  decks: HomeDeck[]
  /** the events the user is signed up for */
  next?: ReactNode
  /** how many of them there are: with several the right column is long enough, and the opponents move to the left */
  nextCount: number
  onOpenCard: (c: Card) => void
  onOpenDeck: (id: string) => void
  onGo: (to: HomeTarget) => void
}) {
  const [range, setRange] = useState<Range>('all')
  const [dates, setDates] = useState<RoadmapFile | null>(null)
  useEffect(() => {
    let alive = true
    void loadRoadmap().then((f) => { if (alive) setDates(f) })
    return () => { alive = false }
  }, [])

  const { player, file } = profile
  const found = !!player && !!file?.events.length
  const events = useMemo(() => {
    const from = range === 'all' ? 0 : Date.now() - Number(range) * 86400000
    return (file?.events ?? []).filter((e) => Date.parse(e.at) >= from)
  }, [file, range])

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const today = localDay()

  const week = useMemo(() => {
    const last = points[points.length - 1]
    if (!last || points.length < 2) return null
    const from = Date.parse(last.at) - DAYS * 86400000
    // The newest snapshot at least a week old, else the oldest one there is.
    const base = [...points].reverse().find((p) => Date.parse(p.at) <= from) ?? points[0]
    const before = valueAt(base, weighted)
    const moved = priceMovers(base, last, collection, byId, MOVERS)
    const big = (m: Mover) => Math.abs(m.delta) >= MIN_MOVE_EUR
    return { at: base.at, diff: valueAt(last, weighted) - before, up: moved.up.filter(big), down: moved.down.filter(big) }
  }, [points, weighted, collection, byId])

  // The value line as an SVG path in a 100 × 40 box, stretched to its panel.
  const spark = useMemo(() => {
    const last = points[points.length - 1]
    if (!last) return null
    const from = Date.parse(last.at) - SPARK_DAYS * 86400000
    const vals = points.filter((p) => Date.parse(p.at) >= from).map((p) => ({ at: Date.parse(p.at), eur: valueAt(p, weighted) }))
    if (vals.length < 2 || !vals.some((v) => v.eur > 0)) return null
    const lo = Math.min(...vals.map((v) => v.eur))
    const span = Math.max(...vals.map((v) => v.eur)) - lo || 1
    const t0 = vals[0].at
    return vals.map((v, i) => `${i ? 'L' : 'M'}${(((v.at - t0) / (vals[vals.length - 1].at - t0 || 1)) * 100).toFixed(2)},${(36 - ((v.eur - lo) / span) * 32).toFixed(2)}`).join(' ')
  }, [points, weighted])

  const since = week ? t(lang, 'home.since', { date: new Date(week.at).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' }) }) : ''
  const ahead = upcoming(dates?.items ?? [], today).slice(0, DATES)

  const block = (title: string, to: HomeTarget, body: ReactNode, hint = '') => (
    <section className="panel home-block">
      <h2>
        {title}{hint && <small>{hint}</small>}
        <button type="button" className="link-btn" onClick={() => onGo(to)}>{t(lang, 'home.all')}</button>
      </h2>
      {body}
    </section>
  )
  const movers = (title: string, list?: Mover[]) => block(title, 'week', list?.length ? list.map((m) => (
    <button key={`${m.card.id}-${m.foil}`} type="button" className="mover-row home-row" onClick={() => onOpenCard(m.card)}>
      <Thumb c={m.card} />
      <span className="mover-name"><b>{displayCardName(m.card)}</b><span className="sub">{m.copies}×{m.foil ? ' Foil' : ''} · <span className="home-from">{fmtEur(lang, m.from)} → </span>{fmtEur(lang, m.to)}</span></span>
      <b className={m.delta > 0 ? 'value-up' : 'value-down'}>{fmtSignedEur(lang, m.delta)}</b>
    </button>
  )) : <p className="sub">{t(lang, 'home.noMoves')}</p>, since)

  const rivals = found && <Rivals lang={lang} events={events} />
  const deckBlock = block(t(lang, 'tab.decks'), 'decks', decks.length === 0 ? <p className="sub">{t(lang, 'decks.empty')}</p> : decks.slice(0, DECKS).map((d) => (
    <button key={d.id} type="button" className="mover-row home-row" onClick={() => onOpenDeck(d.id)}>
      <Thumb c={d.legend} />
      <span className="mover-name">
        <b>{d.name}</b>
        <span className="sub">{d.complete ? t(lang, 'home.deckComplete') : t(lang, 'home.deckCards', { n: d.cards })}</span>
      </span>
      {d.missing > 0
        ? <span className="mover-price"><b>{t(lang, 'home.missing', { n: d.missing })}</b>{d.missingEur != null && <span className="sub">{fmtEur(lang, d.missingEur)}</span>}</span>
        : d.cards > 0 && <span className="home-ok" title={t(lang, 'home.allOwned')}><Icon name="check" size={16} /></span>}
    </button>
  )))

  return (
    <div className="home-page">
      <HomeHero lang={lang} profile={profile} legend={legend} events={events} range={range} onRange={setRange} onBanner={onBanner} onSetup={onSetup} />
      <div className="home-cols">
        <div>
          {found && <EventHistory lang={lang} events={events} />}
          {nextCount > 1 && rivals}
          <div className="home-pair">
            {movers(t(lang, 'home.up'), week?.up)}
            {movers(t(lang, 'home.down'), week?.down)}
          </div>
          {!found && deckBlock}
        </div>
        <div>
          <section className="panel home-worth">
            <button type="button" className="home-value" onClick={() => onGo('value')} title={t(lang, 'value.open')}>
              {spark && (
                <svg className="home-spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
                  <path d={`${spark} L100,40 L0,40 Z`} className="value-area" />
                  <path d={spark} className="value-line" />
                </svg>
              )}
              <span>{t(lang, 'home.value')}{spark && <small>{t(lang, 'value.range.90')}</small>}</span>
              <b>{value == null ? '—' : fmtEur(lang, value)}</b>
              <small>{week && value ? <><b className={week.diff < 0 ? 'value-down' : 'value-up'}>{fmtSignedEur(lang, week.diff)}</b> {since}</> : t(lang, 'home.noHistory')}</small>
            </button>
            <button type="button" className="btn small" onClick={() => onGo('buy')}><Icon name="card-plus" />{t(lang, 'buy.open')}</button>
          </section>
          {next}
          {found && deckBlock}
          {ahead.length > 0 && block(t(lang, 'home.dates'), 'roadmap', ahead.map((i) => (
            <div key={`${i.kind}-${i.name}-${i.from}`} className={`home-date${i.country === 'DE' ? ' home-de' : ''}`}>
              <DayLeaf lang={lang} at={new Date(`${i.from}T12:00:00`)} month />
              <span className="mover-name"><b>{i.name}</b><span className="sub">{[t(lang, `roadmap.kind.${i.kind}`), i.city].filter(Boolean).join(' · ')}</span></span>
              <span className="sub">{whenText(lang, i, today)}</span>
            </div>
          )))}
          {nextCount <= 1 && rivals}
        </div>
      </div>
    </div>
  )
}
