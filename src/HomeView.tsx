import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { gameRecord, gameResult, newestFirst, type GameEntry, type GameRecord } from './games'
import { recordText } from './GamesView'
import { Icon } from './Icon'
import { fmtEur, fmtEurAbout, t, type Lang } from './i18n'
import { Thumb, pct } from './MatchupView'
import type { allMatches } from './official'
import { priceMovers, valueAt, type Mover, type PricePoint } from './priceHistory'
import { DayLeaf, Ring } from './RecordMarks'
import { loadRoadmap, upcoming, type RoadmapFile } from './roadmap'
import { whenText } from './RoadmapView'
import { SetEmblem } from './SetEmblem'
import { localDay } from './soldLog'
import type { Card, Owned } from './types'

/** The value change and the movers look back this many days. */
const DAYS = 7
/** The line in the value tile covers this many days. */
const SPARK_DAYS = 90
/** Movers under this many Euro are noise. */
const MIN_MOVE_EUR = 0.1
/** So many winners and so many losers: together about as high as the other two columns. */
const MOVERS = 7

export type HomeDeck = { id: string; name: string; legend?: Card; cards: number; complete: boolean; missing: number; missingEur: number | null; record: GameRecord }
export type HomeSet = { id: string; name: string; total: number; owned: number; pct: number; missingEur: number | null }
export type HomeTarget = 'value' | 'week' | 'wish' | 'review' | 'decks' | 'official' | 'log' | 'sets' | 'roadmap' | 'catalog' | 'buy'

/** Start page: what changed since last week and what is open, each block a way into its tab. */
export function HomeView({ lang, value, points, weighted, collection, byId, alerts, sets, decks, games, official: found, review, banner, events, onOpenCard, onOpenDeck, onOpenSet, onGo }: {
  lang: Lang
  /** collection value today */
  value: number | null
  points: PricePoint[]
  /** collection weighted by condition, for the value change */
  weighted: Record<string, { qty: number; foil: number }>
  collection: Record<string, Owned>
  byId: Map<string, Card>
  /** wishlist cards at or below their target price */
  alerts: [string, number][]
  sets: HomeSet[]
  decks: HomeDeck[]
  games: GameEntry[]
  /** the official history, null while no player is picked: then the own log stands in */
  official: ReturnType<typeof allMatches> | null
  /** owned cards whose source is still open, most valuable first */
  review: Card[]
  /** over the tiles: the year in review around the turn of the year */
  banner?: ReactNode
  /** top of the last column: the events the user is signed up for */
  events?: ReactNode
  onOpenCard: (c: Card) => void
  onOpenDeck: (id: string) => void
  onOpenSet: (id: string) => void
  onGo: (to: HomeTarget) => void
}) {
  const [dates, setDates] = useState<RoadmapFile | null>(null)
  useEffect(() => {
    let alive = true
    void loadRoadmap().then((f) => { if (alive) setDates(f) })
    return () => { alive = false }
  }, [])

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const today = localDay()
  const day = (d: string) => new Date(d.length === 10 ? `${d}T12:00:00` : d).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })

  const week = useMemo(() => {
    const last = points[points.length - 1]
    if (!last || points.length < 2) return null
    const from = Date.parse(last.at) - DAYS * 86400000
    // The newest snapshot at least a week old, else the oldest one there is.
    const base = [...points].reverse().find((p) => Date.parse(p.at) <= from) ?? points[0]
    const before = valueAt(base, weighted)
    const moved = priceMovers(base, last, collection, byId, MOVERS)
    const big = (m: Mover) => Math.abs(m.delta) >= MIN_MOVE_EUR
    return { at: base.at, before, diff: valueAt(last, weighted) - before, up: moved.up.filter(big), down: moved.down.filter(big) }
  }, [points, weighted, collection, byId])

  // The value line as an SVG path in a 100 × 40 box, stretched to the tile.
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

  // Nothing official found yet: the own log stands in here too.
  const official = found?.length || !games.length ? found : null
  const all = gameRecord(official ?? games)
  const toGames: HomeTarget = official || !games.length ? 'official' : 'log'
  const next = upcoming(dates?.items ?? [], today).slice(0, 5)
  const open = sets.filter((s) => s.owned > 0 && s.owned < s.total).sort((a, b) => b.owned / b.total - a.owned / a.total).slice(0, 5)
  const since = week ? t(lang, 'home.since', { date: day(week.at) }) : ''

  const block = (title: string, to: HomeTarget | null, body: ReactNode, hint = '') => (
    <section className="panel home-block">
      <h2>
        {title}{hint && <small>{hint}</small>}
        {to && <button type="button" className="link-btn" onClick={() => onGo(to)}>{t(lang, 'home.all')}</button>}
      </h2>
      {body}
    </section>
  )
  const moverRow = (m: Mover) => (
    <button key={`${m.card.id}-${m.foil}`} type="button" className="mover-row home-row" onClick={() => onOpenCard(m.card)}>
      <Thumb c={m.card} />
      <span className="mover-name"><b>{displayCardName(m.card)}</b><span className="sub">{m.copies}×{m.foil ? ' Foil' : ''} · {fmtEur(lang, m.from)} → {fmtEur(lang, m.to)}</span></span>
      <b className={m.delta > 0 ? 'value-up' : 'value-down'}>{fmtSignedEur(lang, m.delta)}</b>
    </button>
  )

  /** A tile's number, and beside it what it is about. */
  const figure = (n: ReactNode, side: ReactNode) => <span className="home-fig"><b>{n}</b>{side}</span>
  const fan = (cards: (Card | undefined)[]) => cards.length > 0 && <span className="home-fan" aria-hidden>{cards.slice(0, 3).map((c, i) => <Thumb key={c?.id ?? i} c={c} />)}</span>

  return (
    <div className="home-page">
      <div className="toolbar">
        <h2 className="section-title grow">{t(lang, 'home.title')}</h2>
        <button type="button" className="btn" onClick={() => onGo('buy')}><Icon name="card-plus" />{t(lang, 'buy.open')}</button>
        <button type="button" className="btn primary" onClick={() => onGo('log')}><Icon name="trophy" />{t(lang, 'games.log')}</button>
      </div>

      {banner}
      <div className="home-tiles">
        <button type="button" className="deck-stat home-value" onClick={() => onGo('value')} title={t(lang, 'value.open')}>
          {spark && (
            <svg className="home-spark" viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true">
              <path d={`${spark} L100,40 L0,40 Z`} className="value-area" />
              <path d={spark} className="value-line" />
            </svg>
          )}
          <span>{t(lang, 'home.value')}{spark && <em>{t(lang, 'value.range.90')}</em>}</span>
          <b>{value == null ? '—' : fmtEur(lang, value)}</b>
          <small>{week && value ? <><b className={week.diff < 0 ? 'value-down' : 'value-up'}>{fmtSignedEur(lang, week.diff)}</b> {since}</> : t(lang, 'home.noHistory')}</small>
        </button>
        <button type="button" className="deck-stat" onClick={() => onGo(toGames)}>
          <span><i><Icon name="trophy" size={15} /></i>{t(lang, 'games.winRate')}</span>
          {figure(pct(all.wr), all.n > 0 && <Ring parts={[['win', all.wins], ['draw', all.draws], ['loss', all.losses]]} total={all.n} />)}
          <small>{all.n ? recordText(all) : t(lang, 'home.noGames')}</small>
        </button>
        <button type="button" className={`deck-stat${alerts.length ? ' home-hit' : ''}`} onClick={() => onGo('wish')}>
          <span><i><Icon name="bell" size={15} /></i>{t(lang, 'home.alerts')}</span>
          {figure(alerts.length, fan(alerts.map(([id]) => byId.get(id))))}
          <small>{t(lang, 'home.alertsHint')}</small>
        </button>
        <button type="button" className="deck-stat" onClick={() => onGo('review')}>
          <span><i><Icon name="tag" size={15} /></i>{t(lang, 'sales.viewReview')}</span>
          {figure(review.length, fan(review))}
          <small>{t(lang, 'home.reviewHint')}</small>
        </button>
      </div>

      <div className="home-cols">
        <div>
          {block(t(lang, 'home.up'), 'week', week?.up.length ? week.up.map(moverRow) : <p className="sub">{t(lang, 'home.noMoves')}</p>, since)}
          {block(t(lang, 'home.down'), 'week', week?.down.length ? week.down.map(moverRow) : <p className="sub">{t(lang, 'home.noMoves')}</p>, since)}
        </div>
        <div>
          {block(t(lang, 'tab.decks'), 'decks', decks.length === 0 ? <p className="sub">{t(lang, 'decks.empty')}</p> : decks.slice(0, 6).map((d) => (
            <button key={d.id} type="button" className="mover-row home-row" onClick={() => onOpenDeck(d.id)}>
              <Thumb c={d.legend} />
              <span className="mover-name">
                <b>{d.name}</b>
                <span className="sub">{d.complete ? t(lang, 'home.deckComplete') : t(lang, 'home.deckCards', { n: d.cards })}{d.record.n ? ` · ${recordText(d.record)}` : ''}</span>
              </span>
              {d.missing > 0
                ? <span className="mover-price"><b>{t(lang, 'home.missing', { n: d.missing })}</b>{d.missingEur != null && <span className="sub">{fmtEur(lang, d.missingEur)}</span>}</span>
                : d.cards > 0 && <span className="home-ok" title={t(lang, 'home.allOwned')}><Icon name="check" size={16} /></span>}
            </button>
          )))}
          {block(t(lang, 'home.sets'), 'sets', open.length === 0 ? <p className="sub">{t(lang, 'home.noSets')}</p> : open.map((s) => (
            <button key={s.id} type="button" className="mover-row home-row home-set" onClick={() => onOpenSet(s.id)}>
              <SetEmblem setId={s.id} />
              <span className="mover-name"><b>{s.name}</b><span className="sub">{s.owned} / {s.total}{s.missingEur != null ? ` · ${t(lang, 'home.setMissing', { eur: fmtEurAbout(lang, s.missingEur) })}` : ''}</span></span>
              <b>{s.pct} %</b>
              <span className="binder-bar"><span style={{ width: `${s.pct}%` }} /></span>
            </button>
          )))}
          {block(t(lang, 'home.lastGames'), toGames, official ? (official.length === 0 ? <p className="sub">{t(lang, 'official.empty')}</p> : official.slice(0, 5).map((m) => (
            <div key={m.id} className="home-game">
              <span className={`games-score ${gameResult(m)}`} title={t(lang, `games.${gameResult(m)}`)}>{m.won}:{m.lost}</span>
              <span className="mover-name"><b>{t(lang, 'games.vs', { opp: m.opp || t(lang, 'games.unknown') })}</b><span className="sub">{m.event}</span></span>
              <span className="sub">{day(m.at)}</span>
            </div>
          ))) : games.length === 0 ? <p className="sub">{t(lang, 'home.noGames')}</p> : newestFirst(games).slice(0, 5).map((g) => (
            <div key={g.id} className="home-game">
              <span className={`games-score ${gameResult(g)}`} title={t(lang, `games.${gameResult(g)}`)}>{g.won}:{g.lost}</span>
              <span className="mover-name"><b>{t(lang, 'games.vs', { opp: g.opp || t(lang, 'games.unknown') })}</b><span className="sub">{[decks.find((d) => d.id === g.deckId)?.name ?? g.deck, g.event].filter(Boolean).join(' · ')}</span></span>
              <span className="sub">{day(g.at)}</span>
            </div>
          )))}
        </div>
        <div>
          {events}
          {alerts.length > 0 && block(t(lang, 'home.alerts'), 'wish', alerts.slice(0, 5).map(([id, eur]) => {
            const c = byId.get(id)
            return c && (
              <button key={id} type="button" className="mover-row home-row" onClick={() => onOpenCard(c)}>
                <Thumb c={c} />
                <span className="mover-name"><b>{displayCardName(c)}</b><span className="sub">{c.code}</span></span>
                <b className="value-up">{fmtEur(lang, eur)}</b>
              </button>
            )
          }))}
          {next.length > 0 && block(t(lang, 'home.dates'), 'roadmap', next.map((i) => (
            <div key={`${i.kind}-${i.name}-${i.from}`} className={`home-game home-date${i.country === 'DE' ? ' home-de' : ''}`}>
              <DayLeaf lang={lang} at={new Date(`${i.from}T12:00:00`)} month />
              <span className="mover-name"><b>{i.name}</b><span className="sub">{[t(lang, `roadmap.kind.${i.kind}`), i.city].filter(Boolean).join(' · ')}</span></span>
              <span className="sub">{whenText(lang, i, today)}</span>
            </div>
          )))}
        </div>
      </div>
    </div>
  )
}
