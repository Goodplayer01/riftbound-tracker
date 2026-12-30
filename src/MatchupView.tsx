import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { cardThumb } from './cardImages'
import { displayCardName, matchCardByName } from './deckHelpers'
import type { GameRecord } from './games'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { legendKey, loadMatchups, matchupRows, type MatchupRow, type MatchupsFile } from './matchups'
import { cardMatchesQuery } from './search'
import {
  adviceFor,
  fitPlan,
  isEmptyPlan,
  knownCards,
  loadToplists,
  mostPlayed,
  opponentProfile,
  suggestCards,
  swapCount,
  typicalTricks,
  type Advice,
  type Suggestion,
  type SwapLine,
  type ToplistsFile,
  type TopLegend,
  type Verdict,
} from './sideboard'
import type { Card, Deck, SidePlan } from './types'

/** Below this many games a number is shown as uncertain. */
export const FEW_GAMES = 10

/** Rules text for the short trick lines: no reminder text in parentheses, keywords as plain words (symbols stay). */
const brief = (s: string) => s.replace(/ ?\([^()]*\)/g, '').replace(/\[(?!(?:Fury|Calm|Mind|Body|Order)\])([A-Z][a-z][^\]]*)\]/g, '$1')

export const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)} %`)

/** Win rate colour from red (0.35 and below) over neutral to green (0.65 and above). */
export function wrClass(wr: number | null) {
  if (wr == null) return ''
  if (wr >= 0.56) return ' good'
  if (wr >= 0.5) return ' ok'
  if (wr > 0.44) return ' meh'
  return ' bad'
}

export function Thumb({ c }: { c?: Card }) {
  const src = c ? cardThumb(c) : undefined
  return src
    ? <img className="mu-thumb" src={src} alt="" loading="lazy" decoding="async" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
    : <span className="mu-thumb mu-thumb-empty" aria-hidden />
}

/**
 * The deck builder's Matchup view, built for the break between two games of a Bo3: pick the opposing Legend,
 * see what its tournament lists run and which own cards that makes better or worse, and keep a swap plan. For
 * building the deck it suggests cards from the tournament lists and what they could replace.
 */
export function MatchupView({
  lang,
  legend,
  champion,
  cards,
  main,
  side,
  battlefields,
  plans,
  onPlan,
  textOf,
  renderRules,
  ownRecord,
  owns,
  onOpenCard,
  openLink,
  onClose,
}: {
  lang: Lang
  legend: Card
  /** full name of the chosen champion */
  champion?: string
  cards: Card[]
  /** the deck's Main Deck (without the chosen champion) and sideboard, one line per card name */
  main: SwapLine[]
  side: SwapLine[]
  battlefields: string[]
  /** saved plans by the opposing Legend's full name */
  plans: Deck['plans']
  onPlan: (opp: string, plan: SidePlan) => void
  /** rules text of a card, errata first */
  textOf: (c: Card) => string
  renderRules: (text: string) => ReactNode
  /** the player's own matches with this Legend against another one (full name) */
  ownRecord: (opp: string) => GameRecord
  /** copies the player has for decks, all prints of the card */
  owns: (c: Card) => number
  onOpenCard: (c: Card) => void
  openLink: (url: string) => void
  onClose: () => void
}) {
  const [rates, setRates] = useState<MatchupsFile | null>(null)
  const [lists, setLists] = useState<ToplistsFile | null>(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [opp, setOpp] = useState<string | null>(null)
  const [part, setPart] = useState<'plan' | 'cards'>('plan')

  useEffect(() => {
    let alive = true
    void Promise.all([loadMatchups(), loadToplists()]).then(([m, l]) => {
      if (!alive) return
      setRates(m)
      setLists(l)
      setLoading(false)
    })
    return () => { alive = false }
  }, [])

  const byName = useMemo(() => {
    const m = new Map<string, Card | undefined>()
    for (const c of cards) if (!m.has(displayCardName(c))) m.set(displayCardName(c), c)
    return (name: string) => {
      if (!m.has(name)) m.set(name, matchCardByName(cards, name))
      return m.get(name)
    }
  }, [cards])

  /** Every Legend by full name, ordinary print first. */
  const legends = useMemo(() => {
    const m = new Map<string, Card>()
    for (const c of cards) if (c.types.includes('Legend') && !m.has(displayCardName(c))) m.set(displayCardName(c), c)
    return m
  }, [cards])

  /** Win rate rows and total games by full name. RiftLite's bare champion name only counts when that champion
   *  has one Legend (old "Master Yi" games cannot be told apart from "Master Yi, Wuju Bladesman" ones). */
  const { rows, played } = useMemo(() => {
    const rows = new Map<string, MatchupRow>()
    const played = new Map<string, number>()
    if (!rates) return { rows, played }
    const fullName = (key: string) => {
      if (legends.has(key)) return key
      const same = [...legends].filter(([, c]) => c.name === key)
      return same.length === 1 ? same[0][0] : undefined
    }
    const own = legendKey(rates, legend.name, displayCardName(legend))
    for (const r of own ? matchupRows(rates, own) : []) {
      const full = fullName(r.opp)
      if (full) rows.set(full, r)
    }
    for (const [key, [w, l]] of Object.entries(rates.legends)) {
      const full = fullName(key)
      if (full) played.set(full, w + l)
    }
    return { rows, played }
  }, [rates, legends, legend])

  /** Planned opponents first, then the Legends you meet most. */
  const opponents = [...legends]
    .filter(([, c]) => cardMatchesQuery(c, q))
    .sort(([a], [b]) => Number(!!plans?.[b]) - Number(!!plans?.[a]) || (played.get(b) || 0) - (played.get(a) || 0) || a.localeCompare(b))

  const oppCard = opp ? legends.get(opp) : undefined
  const top = opp ? lists?.legends[opp] : undefined
  /** Tournament lists of the player's own Legend: cards few of them run are the first to go. */
  const ownTop = lists?.legends[displayCardName(legend)]
  const known = useMemo(() => (lists ? knownCards(lists, byName) : null), [lists, byName])
  const detail = useMemo(() => {
    if (!oppCard) return null
    const profile = top ? opponentProfile(top, byName, textOf) : null
    const mid = (ownTop?.n ?? 0) / 2
    // Best swaps on top: advice first, then by how many lists of the own Legend run the card there.
    const advise = (lines: SwapLine[], first: Verdict, runs: TopLegend['main'] | undefined) => {
      const sign = first === 'good' ? 1 : -1
      const rank = (a: Advice | null) => (!a ? 1 : a.verdict === first ? 2 : 0)
      return lines
        .map((l) => ({
          ...l,
          advice: adviceFor(l.card, textOf(l.card), oppCard.domains, profile),
          // null: newer than the lists, so its absence says nothing. Sorted into the middle.
          lists: runs?.[l.name]?.[0] ?? (ownTop && known && !known(l.card, ownTop.to) ? null : 0),
        }))
        .sort((a, b) => rank(b.advice) - rank(a.advice) || sign * ((b.lists ?? mid) - (a.lists ?? mid)))
    }
    return {
      out: advise(main, 'bad', ownTop?.main),
      in: advise(side, 'good', ownTop?.side),
      cards: lists && known
        ? suggestCards({ legend, champion, main, side, file: lists, cardOf: byName, known, advise: (c) => adviceFor(c, textOf(c), oppCard.domains, profile) })
        : [],
      tricks: top ? typicalTricks(top, (n) => { const c = byName(n); return c ? textOf(c) : '' }) : [],
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- textOf only reads the static errata
  }, [oppCard, top, ownTop, lists, known, legend, champion, byName, main, side])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelectorAll('.card-lightbox:not(.leaving)').length > 1) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const day = (iso: string) => new Date(iso).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB')
  const month = (iso: string) => new Date(iso).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { month: 'short', year: 'numeric' })

  const renderOpponent = ([name, c]: [string, Card]) => {
    const r = rows.get(name)
    return (
      <li key={name} className={`mu-row${opp === name ? ' active' : ''}`}>
        <button type="button" className="mu-row-btn" onClick={() => setOpp(name)} aria-pressed={opp === name}>
          <Thumb c={c} />
          <span className="mu-row-name"><b>{name}</b></span>
          {plans?.[name] ? <span className="mu-tag in-deck">{t(lang, 'mu.hasPlan')}</span> : <span />}
          {r?.wr != null
            ? <span className={`mu-wr${r.games < FEW_GAMES ? ' few' : wrClass(r.wr)}`} title={t(lang, r.games < FEW_GAMES ? 'mu.gamesFew' : 'mu.games', { n: r.games })}>{pct(r.wr)}</span>
            : <span />}
        </button>
      </li>
    )
  }

  const oppChamp = oppCard?.name ?? ''
  const why = (a: Advice) => ('domain' in a
    ? t(lang, a.verdict === 'good' ? 'mu.why.domain' : 'mu.why.noDomain', { opp: oppChamp, domain: a.domain })
    : t(lang, `mu.why.${a.target}`, { opp: oppChamp, n: a.count.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 }) }))

  const plan = fitPlan(opp ? plans?.[opp] : undefined, main, side, battlefields)
  const change = (part: Partial<SidePlan>) => { if (opp) onPlan(opp, { ...plan, ...part }) }
  const outN = swapCount(plan.out)
  const inN = swapCount(plan.in)

  const renderSwap = (dir: 'out' | 'in', lines: (SwapLine & { advice: Advice | null; lists: number | null })[]) => (
    <section className="mu-swap">
      <h5>{t(lang, dir === 'out' ? 'mu.out' : 'mu.in')} <b>{dir === 'out' ? outN : inN}</b></h5>
      <ul className="mu-cards">
        {lines.map(({ name, card, qty, advice, lists: runs }) => {
          const n = plan[dir][name] || 0
          const set = (to: number) => change({ [dir]: { ...plan[dir], [name]: to } })
          return (
            <li key={name} className={`mu-swap-row${n ? ' picked' : ''}`}>
              <button type="button" className="ds-thumb" aria-label={name} onClick={() => onOpenCard(card)}><Thumb c={card} /></button>
              <span className="mu-row-name">
                <b title={name}>{name}</b>
                {advice && <small className={`mu-why ${advice.verdict}`}>{t(lang, `mu.${dir}.${advice.verdict}`)}: {why(advice)}</small>}
                {ownTop && <small>{runs == null ? t(lang, 'mu.tooNew') : t(lang, dir === 'out' ? 'mu.inLists' : 'mu.inSides', { n: runs, of: ownTop.n, legend: legend.name })}</small>}
              </span>
              <div className="qty">
                <button type="button" disabled={n <= 0} aria-label={`${name}: ${t(lang, 'sold.less')}`} onClick={() => set(n - 1)}>−</button>
                <b className={n ? 'have' : ''}>{n}/{qty}</b>
                <button type="button" disabled={n >= qty} aria-label={`${name}: ${t(lang, 'sold.more')}`} onClick={() => set(n + 1)}>+</button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )

  const WHERE = { main: 'mu.inLists', side: 'mu.inSides', others: 'mu.inOtherSides' } as const
  const renderSuggestions = (to: Suggestion['to'], found: Suggestion[]) => (
    <section className="mu-swap">
      <h5>{t(lang, to === 'side' ? 'mu.sugSide' : 'mu.sugMain', { opp: oppChamp })}</h5>
      {found.length === 0 && <p className="sub">{t(lang, 'mu.sugNone')}</p>}
      <ul className="mu-cards">
        {found.map((s) => {
          const have = owns(s.card)
          const room = !!ownTop && s.instead.reduce((n, i) => n + i.qty, 0) < s.qty
          return (
            <li key={s.name}>
              <button type="button" className="mu-card mu-trick" onClick={() => onOpenCard(s.card)}>
                <Thumb c={s.card} />
                <span className="mu-row-name">
                  <b title={s.name}>{s.qty}× {s.name}</b>
                  {s.advice && <small className="mu-why good">{why(s.advice)}</small>}
                  <small>{t(lang, WHERE[s.where], { n: s.runs, of: s.of, legend: legend.name })}</small>
                  {(s.instead.length > 0 || room) && (
                    <small className="mu-instead">
                      {[...s.instead.map((i) => t(lang, 'mu.sugInstead', { card: `${i.qty}× ${i.name}` })), ...(room ? [t(lang, 'mu.sugRoom')] : [])].join(' · ')}
                    </small>
                  )}
                </span>
                <span className={`mu-tag${have >= s.qty ? ' in-deck' : ''}`}>{t(lang, 'mu.sugOwns', { n: have })}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )

  const renderChips = (counts: TopLegend['main'], n: number) => (
    <div className="mu-typical">
      {mostPlayed(counts, n).map((p) => {
        const c = byName(p.name)
        return (
          <button key={p.name} type="button" className="chip" onClick={() => c && onOpenCard(c)} disabled={!c}>
            {p.name} <small>{pct(p.share)}</small>
          </button>
        )
      })}
    </div>
  )

  const renderBattlefield = (key: 'first' | 'second') => (
    <label className="mu-bf">
      <span>{t(lang, `mu.${key}`)}</span>
      <select className="select" value={plan[key] || ''} onChange={(e) => change({ [key]: e.target.value || undefined })}>
        <option value="">{t(lang, 'mu.bfOpen')}</option>
        {battlefields.map((b) => <option key={b} value={b}>{b}</option>)}
      </select>
    </label>
  )

  const row = opp ? rows.get(opp) : undefined
  const own = opp ? ownRecord(opp) : null

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="mu-title" onClick={onClose}>
      <div className="panel mu-box" onClick={(e) => e.stopPropagation()}>
        <div className="mu-head">
          <Thumb c={legend} />
          <div className="grow">
            <h2 id="mu-title">{t(lang, 'mu.title', { legend: displayCardName(legend) })}</h2>
            <p className="sub">{t(lang, 'mu.sub')}</p>
          </div>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </div>

        <div className="mu-body">
          <div className="mu-lists">
            <input className="field" type="search" value={q} placeholder={t(lang, 'mu.search')} aria-label={t(lang, 'mu.search')} onChange={(e) => setQ(e.target.value)} />
            {opponents.length ? <ul className="mu-list">{opponents.map(renderOpponent)}</ul> : <p className="sub">{t(lang, 'mu.none')}</p>}
          </div>

          <div className="mu-detail">
            {!detail && <div className="empty">{t(lang, 'mu.pick')}</div>}
            {detail && oppCard && opp && (
              <>
                <div className="mu-detail-head">
                  <Thumb c={oppCard} />
                  <div className="grow">
                    <h3>{t(lang, 'mu.vs', { legend: legend.name, opp })}</h3>
                    {own && own.n > 0 && <p className="sub">{t(lang, 'mu.own', { w: own.wins, l: own.losses, d: own.draws, wr: pct(own.wr) })}</p>}
                    {row?.wr != null && <p className="sub">{t(lang, row.games < FEW_GAMES ? 'mu.communityFew' : 'mu.community', { wr: pct(row.wr), n: row.games })}</p>}
                  </div>
                  {!isEmptyPlan(plan) && (
                    <button type="button" className="btn small ghost" onClick={() => onPlan(opp, fitPlan(undefined, [], [], []))}><Icon name="trash" />{t(lang, 'mu.clear')}</button>
                  )}
                </div>

                <div className="hand-seg mu-parts">
                  {(['plan', 'cards'] as const).map((p) => (
                    <button key={p} type="button" className={part === p ? 'active' : ''} aria-pressed={part === p} onClick={() => setPart(p)}>
                      {t(lang, p === 'plan' ? 'mu.plan' : 'mu.cards')}
                    </button>
                  ))}
                </div>
                {part === 'cards' && !loading && (
                  <>
                    <p className="help">
                      {ownTop
                        ? t(lang, 'mu.sugHelp', { legend: legend.name, from: month(ownTop.from), to: month(ownTop.to) })
                        : t(lang, 'mu.sugHelpNoOwn', { legend: legend.name, opp: oppChamp })}
                    </p>
                    <div className="mu-swaps">
                      {renderSuggestions('side', detail.cards.filter((s) => s.to === 'side'))}
                      {ownTop && renderSuggestions('main', detail.cards.filter((s) => s.to === 'main'))}
                    </div>
                  </>
                )}
                {part === 'plan' && (side.length === 0
                  ? <p className="sub">{t(lang, 'mu.noSide')}</p>
                  : (
                    <>
                      <p className={`mu-balance${outN === inN ? '' : ' off'}`} role="status">
                        {outN === inN
                          ? t(lang, outN ? 'mu.even' : 'mu.evenNone', { n: outN })
                          : t(lang, outN > inN ? 'mu.needIn' : 'mu.needOut', { n: Math.abs(outN - inN) })}
                      </p>
                      <div className="mu-swaps">{renderSwap('out', detail.out)}{renderSwap('in', detail.in)}</div>
                    </>
                  ))}
                {!loading && !top && <p className="help">{t(lang, 'mu.noLists', { opp })}</p>}
                {part === 'plan' && battlefields.length > 0 && <div className="mu-bfs">{renderBattlefield('first')}{renderBattlefield('second')}</div>}
                {part === 'plan' && <textarea className="field mu-note" rows={2} maxLength={500} value={plan.note} placeholder={t(lang, 'mu.note')} aria-label={t(lang, 'mu.note')} onChange={(e) => change({ note: e.target.value })} />}

                <h4>{t(lang, 'mu.watch')}</h4>
                {textOf(oppCard) && (
                  <div className="mu-legend-text">
                    <small>{t(lang, 'mu.oppLegend', { opp })}</small>
                    <p>{renderRules(textOf(oppCard))}</p>
                  </div>
                )}
                {detail.tricks.length > 0 && (
                  <>
                    <p className="help">{t(lang, 'mu.tricksHelp', { opp: oppChamp })}</p>
                    <ul className="mu-cards">
                      {detail.tricks.map((tr) => {
                        const c = byName(tr.name)
                        return (
                          <li key={tr.name}>
                            <button type="button" className="mu-card mu-trick" onClick={() => c && onOpenCard(c)} disabled={!c}>
                              <Thumb c={c} />
                              <span className="mu-row-name">
                                <b>{tr.name}{c?.energy != null && <> {renderRules(`[${c.energy}]`)}</>}</b>
                                <small className="mu-trick-text">{c ? renderRules(brief(textOf(c))) : null}</small>
                              </span>
                              <span className="mu-tag trick" title={t(lang, `mu.trick.${tr.kind}`)}>{tr.kind === 'hidden' ? 'Hidden' : tr.kind === 'reaction' ? 'Reaction' : 'Action'}</span>
                              <span className="mu-tag" title={t(lang, 'mu.share', { opp: oppChamp })}>{pct(tr.share)}</span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </>
                )}

                {top && (
                  <>
                    <h4>{t(lang, 'mu.typical', { opp: oppChamp })}</h4>
                    <p className="help">{t(lang, 'mu.typicalHelp', { n: top.n, from: month(top.from), to: month(top.to) })}</p>
                    {renderChips(top.main, top.n)}
                    <h4>{t(lang, 'mu.typicalSide', { opp: oppChamp })}</h4>
                    {renderChips(top.side, top.n)}
                  </>
                )}
              </>
            )}
          </div>
        </div>

        {!loading && (
          <p className="mu-source sub">
            {lists ? (
              <>{t(lang, 'mu.sourceLists', { n: lists.lists })} <button type="button" className="link-btn" onClick={() => openLink(lists.source)}>playriftbound.com<Icon name="external-link" size={12} /></button></>
            ) : t(lang, 'mu.failed')}
            {rates && (
              <>{t(lang, 'mu.source', { n: rates.matches.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB'), date: day(rates.updatedAt) })} <button type="button" className="link-btn" onClick={() => openLink(rates.source)}>RiftLite<Icon name="external-link" size={12} /></button></>
            )}
          </p>
        )}
      </div>
    </div>
  )
}
