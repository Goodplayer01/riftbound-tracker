import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { matchCardByName } from './cardList'
import { CardStrip } from './CardStrip'
import { ChanceField } from './ChanceField'
import { displayCardName } from './deckHelpers'
import { CURVE_TYPES, curveType } from './deckStats'
import { recordText } from './games'
import { Glide } from './Glide'
import { dayText, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { LegendArt, LegendFace } from './LegendArt'
import { againstField, chances, field, metaFile, metaOf } from './meta'
import { Count, RollingSum } from './motion'
import { cardMatchesQuery } from './search'
import { adviceFor, asOneList, fitPlan, isEmptyPlan, knownCards, opponentProfile, suggestCards, swapCount, toplistsFile, trickKind, type Advice, type ListedCard, type Suggestion, type SwapLine } from './sideboard'
import { SwapPlan } from './SwapPlan'
import type { Card, Deck, SidePlan } from './types'
import { useLive } from './useLive'

/** Below this many matches a number is shown as uncertain. */
export const FEW_GAMES = 10
/** The overview shows so many opponents, the most played ones. */
const COMMON = 24
/** With this many lists of a Legend, a card only one of them runs says nothing about the Legend. */
const MANY_LISTS = 4

export const pct = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)} %`)
/** A share of the decks, which are mostly small numbers. */
export const sharePct = (lang: Lang, x: number) => `${(100 * x).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`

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
 * The deck builder's Matchup view: how the deck's Legend does against every other one at tournaments, and what to swap
 * against it in the break between two games of a Bo3. Each opponent comes with the plan, its own tournament list and cards
 * from the lists that the deck lacks. All numbers and lists are from after the newest ban list.
 */
export function MatchupView({ lang, deck, legend, champion, cards, main, side, battlefields, plans, onPlan, textOf, renderRules, owns, onOpenCard, openLink, onClose }: {
  lang: Lang
  /** the deck's name */
  deck: string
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
  /** copies the player has for decks, all prints of the card */
  owns: (c: Card) => number
  onOpenCard: (c: Card) => void
  openLink: (url: string) => void
  onClose: () => void
}) {
  const { data: numbers, failed: noNumbers } = useLive(metaFile)
  const { data: lists, failed: noLists } = useLive(toplistsFile)
  const meta = metaOf(numbers)
  const [q, setQ] = useState('')
  const [opp, setOpp] = useState<string | null>(null)
  const [part, setPart] = useState<'plan' | 'deck' | 'cards'>('plan')
  /** A plan that was just cleared, for taking that back. */
  const [cleared, setCleared] = useState<{ opp: string; plan: SidePlan } | null>(null)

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

  const own = displayCardName(legend)
  const { german, against, overall } = useMemo(() => {
    const german = meta ? field(meta, 'de') : []
    const against = meta ? chances(meta, own) : new Map()
    return { german, against, overall: againstField(own, against, german) }
  }, [meta, own])
  const shares = useMemo(() => new Map(german.map((g) => [g.name, g.share])), [german])
  const common = useMemo(() => german.filter((g) => legends.has(g.name) && against.has(g.name)).slice(0, COMMON).map((g) => ({ name: g.name, card: legends.get(g.name)!, share: g.share, p: against.get(g.name)!.p })), [german, legends, against])

  /** The champions with more than one Legend, which need the title to tell them apart. */
  const twins = useMemo(() => {
    const seen = new Set<string>()
    return new Set([...legends.values()].filter((c) => seen.has(c.name) || !seen.add(c.name)).map((c) => c.name))
  }, [legends])
  /** Whom the player meets most often first. */
  const opponents = [...legends]
    .filter(([, c]) => cardMatchesQuery(c, q))
    .sort(([a], [b]) => (shares.get(b) || 0) - (shares.get(a) || 0) || a.localeCompare(b))

  const oppCard = opp ? legends.get(opp) : undefined
  const top = opp ? lists?.legends[opp] : undefined
  /** Tournament lists of the player's own Legend. */
  const ownTop = lists?.legends[own]
  const found = useMemo(() => {
    if (!oppCard || !lists) return []
    const known = knownCards(lists, byName)
    const profile = top ? opponentProfile(top, byName, textOf) : null
    return suggestCards({ legend, champion, main, side, file: lists, cardOf: byName, known, advise: (c) => adviceFor(c, textOf(c), oppCard.domains, profile) })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- textOf only reads the static errata
  }, [oppCard, top, lists, legend, champion, byName, main, side])
  const tips = useMemo(() => {
    const profile = top ? opponentProfile(top, byName, textOf) : null
    return new Map([...main, ...side].map((l) => [l.name, oppCard ? adviceFor(l.card, textOf(l.card), oppCard.domains, profile) : null]))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as above
  }, [oppCard, top, byName, main, side])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || document.querySelectorAll('.card-lightbox:not(.leaving)').length > 1) return
      onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const number = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 })
  const why = (a: Advice) => ('domain' in a
    ? t(lang, a.verdict === 'good' ? 'mu.why.domain' : 'mu.why.noDomain', { opp: oppCard?.name ?? '', domain: a.domain })
    : t(lang, `mu.why.${a.target}`, { opp: oppCard?.name ?? '', n: number(a.count) }))
  /** What makes a card a good or a bad one here, in a word. */
  const tip = (a: Advice | null | undefined) => a && (
    <em className={`strip-tip ${a.verdict}`} title={why(a)}>
      <Icon name={a.verdict === 'good' ? 'chevron-up' : 'chevron-down'} size={12} />
      <span>{'domain' in a ? t(lang, a.verdict === 'good' ? 'mu.tip.domain' : 'mu.tip.noDomain', { domain: a.domain }) : t(lang, `mu.tip.${a.target}`, { n: number(a.count) })}</span>
    </em>
  )

  const chanceOf = (name: string) => (name === own ? 0.5 : against.get(name)?.p ?? null)
  const sure = (name: string) => (against.get(name)?.n ?? 0) >= FEW_GAMES
  const wr = (name: string) => `mu-wr${name === own ? '' : sure(name) ? wrClass(chanceOf(name)) : ' few'}`

  const plan = fitPlan(opp ? plans?.[opp] : undefined, main, side, battlefields)
  const [outN, inN] = [swapCount(plan.out), swapCount(plan.in)]
  const open = (name: string) => { setOpp(name); setCleared(null) }
  const save = (to: SidePlan) => { if (opp) { onPlan(opp, to); setCleared(null) } }

  const renderOpponent = ([name, c]: [string, Card]) => {
    const share = shares.has(name) && t(lang, 'mu.share', { share: sharePct(lang, shares.get(name)!) })
    return (
    <li key={name}>
      <button type="button" className={`vs-row${opp === name ? ' active' : ''}`} onClick={() => open(name)} aria-pressed={opp === name}>
        <LegendFace card={c} />
        <span>
          <b>{c.name}{plans?.[name] && <Icon name="swap" size={13} aria-label={t(lang, 'mu.hasPlan')} />}</b>
          <small>{[(!share || twins.has(c.name)) && c.subtitle, share].filter(Boolean).join(' · ')}</small>
        </span>
        {chanceOf(name) != null && <span className={wr(name)}>{pct(chanceOf(name))}</span>}
      </button>
    </li>
    )
  }

  const swaps = (counts: Record<string, number>) => Object.entries(counts).map(([name, n]) => <span key={name}><b>{n}</b> {name}</span>)
  const planned = Object.keys(plans ?? {}).filter((name) => legends.has(name)).sort((a, b) => (shares.get(b) || 0) - (shares.get(a) || 0) || a.localeCompare(b))
  const overview = () => (
    <>
      <header className="vs-top vs-me">
        <Ambient src={cardThumb(legend)} />
        <LegendArt card={legend} seen={0.3} />
        <div>
          <h2>{legend.name}</h2>
          <p>{legend.subtitle}</p>
        </div>
        {overall != null && <p className="vs-odds"><b className={`mu-wr${wrClass(overall)}`}><RollingSum value={100 * overall} format={(x) => `${number(x)} %`} /></b><small>{t(lang, 'mu.field')}</small></p>}
      </header>
      <div className="vs-page">
        {!meta ? noNumbers && <p className="empty">{t(lang, 'mu.noNumbers')}</p>
          : common.length ? <section className="vs-panel"><ChanceField lang={lang} legends={common} height={264} onPick={open} /></section>
            : <p className="empty">{t(lang, 'mu.noResults', { legend: legend.name })}</p>}
        <h3>{t(lang, 'mu.plans')}</h3>
        {planned.length === 0 ? <p className="empty">{t(lang, 'mu.plansNone')}</p> : (
          <div className="vs-plans">
            {planned.map((name) => {
              const p = fitPlan(plans![name], main, side, battlefields)
              return (
                <button key={name} type="button" className="vs-card" onClick={() => open(name)}>
                  <Ambient src={cardThumb(legends.get(name)!)} />
                  <LegendFace card={legends.get(name)} />
                  <b>{legends.get(name)!.name}</b>
                  {chanceOf(name) != null && <span className={wr(name)}>{pct(chanceOf(name))}</span>}
                  {swapCount(p.out) > 0 && <p><em>{t(lang, 'mu.out')}</em>{swaps(p.out)}</p>}
                  {swapCount(p.in) > 0 && <p><em>{t(lang, 'mu.in')}</em>{swaps(p.in)}</p>}
                  {p.first && <p><em>Going first</em><span>{p.first}</span></p>}
                  {p.second && <p><em>Going second</em><span>{p.second}</span></p>}
                  {p.note.trim() && <p className="vs-said">{p.note}</p>}
                </button>
              )
            })}
          </div>
        )}
        {meta && (
          <p className="vs-source">
            {t(lang, meta.ban ? 'meta.sinceBan' : 'meta.sinceRelease', { set: meta.set, day: dayText(lang, meta.from, { day: 'numeric', month: 'long' }) })}
            {' · '}{t(lang, 'mu.basis', { de: number(meta.de.events), n: number(meta.eu.matches), date: dayText(lang, meta.updatedAt.slice(0, 10), { day: 'numeric', month: 'long' }) })}
            {' · '}<button type="button" className="link-btn" onClick={() => openLink(meta.source)}>{new URL(meta.source).hostname}<Icon name="external-link" size={12} /></button>
          </p>
        )}
      </div>
    </>
  )

  /** The opponent's tournament list, by kind like the deck itself: what can catch the player out says so. */
  const theirDeck = (them: Card) => {
    const few = top && top.n >= MANY_LISTS ? 0.25 : 0
    const line = ({ name, copies, share }: ListedCard) => {
      const c = byName(name)
      const trick = c && trickKind(textOf(c))
      return c && (
        <CardStrip key={name} card={c} n={copies} cost={!c.types.includes('Battlefield')} onClick={() => onOpenCard(c)}>
          {share < 1 && <small>{pct(share)}</small>}
          {trick && <em className="strip-tip trick" title={t(lang, `mu.trick.${trick}`)}>{{ hidden: 'Hidden', reaction: 'Reaction', action: 'Action' }[trick]}</em>}
        </CardStrip>
      )
    }
    const byCost = (l: ListedCard[]) => [...l].sort((a, b) => (byName(a.name)?.energy ?? 99) - (byName(b.name)?.energy ?? 99) || a.name.localeCompare(b.name))
    const main = top ? byCost(asOneList(top.main, top.n, few)) : []
    const parts = top ? [
      ...CURVE_TYPES.map((kind) => [`${kind}s`.replace('Gears', 'Gear'), main.filter((l) => { const c = byName(l.name); return c && curveType(c) === kind })] as const),
      ['Battlefields', asOneList(top.bf, top.n, few)] as const,
      ['Sideboard', byCost(asOneList(top.side, top.n, few))] as const,
    ].filter(([, l]) => l.length) : []
    const article = top && lists?.articles.find((a) => a.date === top.to)
    return (
      <>
        {textOf(them) && <section className="vs-panel vs-text">{renderRules(textOf(them))}</section>}
        {!top ? <p className="empty">{t(lang, lists ? 'mu.noList' : noLists ? 'mu.failed' : 'mu.loading', { opp: them.name })}</p> : (
          <>
            <p className="vs-from">
              <b>{top.rank ? t(lang, 'mu.lists', { n: top.n, rank: top.rank }) : t(lang, 'mu.listsOnly', { n: top.n })}</b>
              {article && <button type="button" className="link-btn" onClick={() => openLink(article.url)}>{article.title}, {dayText(lang, article.date, { day: 'numeric', month: 'long' })}<Icon name="external-link" size={12} /></button>}
            </p>
            <div className="vs-list-parts">
              {parts.map(([label, l]) => <section key={label}><h4>{label}<small>{l.reduce((n, x) => n + x.copies, 0)}</small></h4>{l.map(line)}</section>)}
            </div>
          </>
        )}
      </>
    )
  }

  const where = (s: Suggestion) => {
    if (s.where === 'others') return t(lang, 'mu.inOtherSides', { n: s.runs, of: s.of })
    if (s.of === 1 && ownTop?.rank) return t(lang, s.where === 'main' ? 'mu.inList' : 'mu.inListSide', { legend: legend.name, rank: ownTop.rank })
    return t(lang, s.where === 'main' ? 'mu.inLists' : 'mu.inSides', { n: s.runs, of: s.of, legend: legend.name })
  }
  const suggested = (to: Suggestion['to']) => {
    const list = found.filter((s) => s.to === to)
    return list.length > 0 && (
      <section>
        <h3>{t(lang, to === 'side' ? 'mu.sugSide' : 'mu.sugMain', { opp: oppCard?.name ?? '' })}</h3>
        <ul className="vs-sugs">
          {list.map((s) => {
            const have = owns(s.card)
            return (
              <li key={s.name}>
                <CardStrip card={s.card} n={s.qty} cost onClick={() => onOpenCard(s.card)} />
                <Icon name="swap" size={16} />
                <div>
                  {s.instead.map((i) => { const c = byName(i.name); return c && <CardStrip key={i.name} card={c} n={i.qty} cost className="gone" onClick={() => onOpenCard(c)} /> })}
                  {ownTop && s.instead.reduce((n, i) => n + i.qty, 0) < s.qty && <span className="vs-room">{t(lang, 'mu.sugRoom')}</span>}
                </div>
                <small>{s.advice && <>{why(s.advice)}<br /></>}{where(s)} · <span className={have >= s.qty ? 'have' : ''}>{t(lang, 'mu.sugOwns', { n: have })}</span></small>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  const versus = (name: string, them: Card) => {
    const met = against.get(name)
    const p = chanceOf(name)
    return (
      <>
        <header className="vs-top">
          <Ambient src={cardThumb(legend)} /><Ambient src={cardThumb(them)} />
          <span className="vs-us"><LegendArt card={legend} seen={0.3} /></span><LegendArt card={them} seen={0.3} />
          <h2>{legend.name}<small>{legend.subtitle}</small></h2>
          <p className="vs-odds" title={t(lang, 'mu.expectedHint')}>
            <b className={wr(name)}>{p == null ? '—' : <RollingSum value={100 * p} format={(x) => `${Math.round(x)} %`} />}</b>
            {p != null && <span className="vs-bar"><i style={{ width: `${100 * p}%` }} /></span>}
            <small>{name === own ? 'Mirror' : met?.n ? t(lang, 'mu.direct', { record: recordText(met), n: met.n }) : t(lang, 'mu.directNone')}</small>
          </p>
          <h2>{them.name}<small>{them.subtitle}</small></h2>
        </header>
        <div className="vs-tabs">
          <div className="hand-seg" role="group">
            {(['plan', 'deck', 'cards'] as const).map((x) => (
              <button key={x} type="button" className={part === x ? 'active' : ''} aria-pressed={part === x} onClick={() => setPart(x)}>{t(lang, `mu.${x}`, { opp: them.name })}{x === 'cards' && found.length > 0 && <small>{found.length}</small>}</button>
            ))}
          </div>
          {part === 'plan' && side.length > 0 && (
            <p className={`vs-even${outN !== inN ? ' off' : outN ? ' good' : ''}`} role="status">
              {outN === inN ? outN > 0 && <><Icon name="check" size={14} />{t(lang, 'mu.even', { n: outN })}</> : t(lang, outN > inN ? 'mu.needIn' : 'mu.needOut', { n: Math.abs(outN - inN) })}
            </p>
          )}
          {part === 'plan' && !isEmptyPlan(plan) && <button type="button" className="btn small ghost" onClick={() => { onPlan(name, fitPlan(undefined, [], [], [])); setCleared({ opp: name, plan }) }}><Icon name="trash" />{t(lang, 'mu.clear')}</button>}
          {part === 'plan' && cleared?.opp === name && isEmptyPlan(plan) && <button type="button" className="btn small" onClick={() => save(cleared.plan)}><Icon name="undo" />{t(lang, 'mu.restore')}</button>}
        </div>
        <div key={part} className="vs-page">
          {part === 'plan' && <SwapPlan lang={lang} main={main} side={side} battlefields={battlefields} plan={plan} cardOf={byName} tip={(n) => tip(tips.get(n))} onChange={(x) => save({ ...plan, ...x })} />}
          {part === 'deck' && theirDeck(them)}
          {part === 'cards' && (found.length ? <div className="vs-two">{suggested('side')}{suggested('main')}</div> : <p className="empty">{t(lang, lists ? 'mu.sugNone' : noLists ? 'mu.failed' : 'mu.loading')}</p>)}
        </div>
      </>
    )
  }

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="vs-title" onClick={onClose}>
      <div className="panel vs-box" onClick={(e) => e.stopPropagation()}>
        <div className="vs-side">
          <button type="button" className={`vs-row vs-all${opp ? '' : ' active'}`} aria-pressed={!opp} onClick={() => setOpp(null)}>
            <LegendFace card={legend} />
            <span><b id="vs-title">{deck}</b><small>{t(lang, 'mu.all')}</small></span>
            {planned.length > 0 && <span className="vs-count" title={t(lang, 'mu.plans')}><Icon name="swap" size={13} /><Count n={planned.length} /></span>}
          </button>
          <input className="field" type="search" value={q} placeholder={t(lang, 'mu.search')} aria-label={t(lang, 'mu.search')} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && opponents[0]) open(opponents[0][0]) }} />
          {opponents.length ? <Glide as="ul">{opponents.map(renderOpponent)}</Glide> : <p className="sub">{t(lang, 'mu.none')}</p>}
        </div>
        <div key={opp ?? ''} className="vs-main">{opp && oppCard ? versus(opp, oppCard) : overview()}</div>
        <button type="button" className="btn small over-art vs-close" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
      </div>
    </div>
  )
}
