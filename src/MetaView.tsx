import { useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { nameFinder } from './cardList'
import { ChanceField } from './ChanceField'
import { displayCardName } from './deckHelpers'
import { finePct, pct, recordText, wrClass } from './games'
import { Glide } from './Glide'
import { dayText, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { LegendArt, LegendFace } from './LegendArt'
import { againstField, chances, field, metaFile, metaOf, strongest, type Area, type MetaFile, type Played } from './meta'
import { RollingSum } from './motion'
import { toplistsFile } from './sideboard'
import { TopList } from './TopList'
import type { Card } from './types'
import { useLive } from './useLive'

/** What the domains' signs are drawn in. */
const DOMAIN_COLOUR: Record<string, string> = { Fury: '#ff5a4e', Calm: '#34d399', Mind: '#4da3ff', Body: '#ff9f43', Chaos: '#b57bff', Order: '#ffd43b' }
/** Legends below this share are only in the whole list. */
const COMMON = 0.01
/** A win rate from fewer matches than this is no more than a hint. */
const SURE = 30
/** So many opponents stand on the line of chances. */
const FACES = 22

type SortBy = 'share' | 'wr' | 'firsts'
const SORTS: Record<SortBy, (a: Played, b: Played) => number> = {
  share: (a, b) => b.share - a.share,
  wr: (a, b) => Number(b.n >= SURE) - Number(a.n >= SURE) || (b.wr ?? 0) - (a.wr ?? 0),
  firsts: (a, b) => b.firsts - a.firsts || b.top4 - a.top4 || b.share - a.share,
}

/** Since when the numbers count, what they are made of and where they come from. */
export function MetaSource({ lang, meta, basis, openLink }: { lang: Lang; meta: MetaFile; basis: string; openLink: (url: string) => void }) {
  const day = (d: string) => dayText(lang, d.slice(0, 10), { day: 'numeric', month: 'long' })
  return (
    <p className="meta-source">
      {t(lang, meta.ban ? 'meta.sinceBan' : 'meta.sinceRelease', { set: meta.set, day: day(meta.from) })} · {basis}, {t(lang, 'meta.asOf', { date: day(meta.updatedAt) })}
      {' · '}<button type="button" className="link-btn" title={new URL(meta.source).hostname} onClick={() => openLink(meta.source)}>{t(lang, 'meta.source')}<Icon name="external-link" size={12} /></button>
    </p>
  )
}

/** "Meta" in the Events tab: which Legends people bring to tournaments in Germany (or all of Europe) since the newest ban
 *  list, how they do, and which of the player's own decks stands best against that. One of them is open beside the list, with
 *  its matchups and its tournament list. */
export function MetaView({ lang, cards, decks, textOf, onOpenCard, onMatchup, openLink }: {
  lang: Lang
  cards: Card[]
  /** the player's decks that have a Legend, in the order of the deck list */
  decks: { id: string; name: string; legend: Card; complete: boolean }[]
  /** rules text of a card, errata first */
  textOf: (c: Card) => string
  onOpenCard: (c: Card) => void
  /** opens the Matchup view of a deck */
  onMatchup: (deckId: string) => void
  openLink: (url: string) => void
}) {
  const { data: numbers, failed } = useLive(metaFile)
  const { data: lists, failed: noLists } = useLive(toplistsFile)
  const meta = metaOf(numbers)
  const [area, setArea] = useState<Area>('de')
  const [by, setBy] = useState<SortBy>('share')
  const [whole, setWhole] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [part, setPart] = useState<'matchups' | 'deck'>('matchups')

  const cardOf = useMemo(() => nameFinder(cards), [cards])
  const all = useMemo(() => (meta ? field(meta, area).flatMap((x) => { const card = cardOf(x.name); return card ? [{ ...x, card }] : [] }) : []), [meta, area, cardOf])
  const common = all.filter((x) => x.share >= COMMON)
  const shown = all.find((x) => x.name === picked) ?? all[0]
  const faces = useMemo(() => {
    if (!meta || !shown) return []
    const against = chances(meta, shown.name)
    return all.filter((x) => against.has(x.name)).slice(0, FACES).map((x) => ({ name: x.name, card: x.card, share: x.share, p: against.get(x.name)!.p }))
  }, [meta, all, shown])
  /** The own decks with what each can expect here, those that can be played first. */
  const own = useMemo(() => (meta ? decks.flatMap((d) => {
    const name = displayCardName(d.legend)
    const against = chances(meta, name)
    const p = against.size ? againstField(name, against, all) : null
    return p == null ? [] : [{ ...d, full: name, p }]
  }).sort((a, b) => Number(b.complete) - Number(a.complete) || b.p - a.p) : []), [meta, decks, all])

  if (!meta || !shown) return <div className="rules-page roadmap-page sub-view"><p className="panel empty">{t(lang, failed || meta ? 'meta.failed' : 'meta.loading')}</p></div>

  const number = (n: number) => n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')
  const wr = (x: Played) => `mu-wr${x.n >= SURE ? wrClass(x.wr) : ' few'}`
  const tile = (title: string, card: Card, value: ReactNode, name: string, line: string, onClick: () => void) => (
    <button type="button" className="panel meta-tile" onClick={onClick}>
      <Ambient src={cardThumb(card)} /><LegendArt key={card.id} card={card} seen={0.36} />
      <small>{title}</small>
      {value}
      <span><b>{name}</b>{line}</span>
    </button>
  )
  const rate = (x: number) => <RollingSum value={x} format={pct} />
  const fine = (x: number) => <RollingSum value={x} format={(v) => finePct(lang, v)} />
  const best = strongest(common)
  const rows = [...(whole ? all : common)].sort(SORTS[by])
  const most = all[0].share

  return (
    <div className="rules-page roadmap-page sub-view">
      <header className="meta-bar">
        <MetaSource lang={lang} meta={meta} basis={t(lang, 'meta.basis', { events: number(meta[area].events), decks: number(meta[area].players), matches: number(meta[area].matches) })} openLink={openLink} />
        <div className="hand-seg" role="group">
          {(['de', 'eu'] as const).map((x) => <button key={x} type="button" className={area === x ? 'active' : ''} aria-pressed={area === x} onClick={() => setArea(x)}>{t(lang, `meta.${x}`)}</button>)}
        </div>
      </header>

      <div className="meta-tiles">
        {tile(t(lang, 'meta.most'), all[0].card, <strong>{fine(all[0].share)}</strong>, all[0].card.name, t(lang, 'meta.mostOf', { n: number(all[0].players), of: number(meta[area].players) }), () => setPicked(all[0].name))}
        {best && tile(t(lang, 'meta.best'), best.card, <strong className={wr(best)}>{rate(best.wr!)}</strong>, best.card.name, t(lang, 'mu.direct', { record: recordText(best), n: number(best.n) }), () => setPicked(best.name))}
        {own[0] && tile(t(lang, 'meta.own'), own[0].legend, <strong className={`mu-wr${wrClass(own[0].p)}`}>{fine(own[0].p)}</strong>, own[0].name, t(lang, 'meta.expected'), () => onMatchup(own[0].id))}
      </div>

      <div className="meta-body">
        <section className="panel meta-list">
          <div className="meta-cols">
            <span>{t(lang, 'meta.legends', { n: all.length })}</span>
            {(Object.keys(SORTS) as SortBy[]).map((k) => (
              <button key={k} type="button" className={by === k ? 'on' : ''} aria-pressed={by === k} onClick={() => setBy(k)}>{t(lang, `meta.${k}`)}<Icon name="chevron-down" size={12} /></button>
            ))}
          </div>
          <Glide as="ul" grow>
            {rows.map((x, i) => {
              const mine = own.filter((d) => d.full === x.name).map((d) => d.name)
              const [a, b] = x.card.domains.map((d) => DOMAIN_COLOUR[d])
              return (
                <li key={x.name}>
                  <button type="button" className={`vs-row${shown.name === x.name ? ' active' : ''}`} aria-pressed={shown.name === x.name} onClick={() => setPicked(x.name)}>
                    <i>{i + 1}</i>
                    <LegendFace card={x.card} />
                    <span>
                      <b>{x.card.name}{mine.length > 0 && <Icon name="deck" size={13} aria-label={t(lang, 'meta.yours', { deck: mine.join(', ') })} />}</b>
                      <small>{x.card.subtitle}</small>
                    </span>
                    <span className="meta-share" style={{ '--p': x.share / most } as CSSProperties}>
                      <i style={{ backgroundImage: `linear-gradient(90deg, ${a}, ${b ?? a})` }} />
                      <b>{finePct(lang, x.share)}</b>
                      {x.trend !== 0 && <small title={t(lang, 'meta.trend')}><Icon name={x.trend > 0 ? 'chevron-up' : 'chevron-down'} size={12} />{number(Math.abs(Math.round(10 * x.trend) / 10))}</small>}
                    </span>
                    <span className={wr(x)}><b>{pct(x.wr)}</b><small>{recordText(x)}</small></span>
                    <span className="meta-won">{x.firsts || '–'}</span>
                  </button>
                </li>
              )
            })}
          </Glide>
          {all.length > common.length && <button type="button" className="btn ghost meta-more" aria-expanded={whole} onClick={() => setWhole(!whole)}><Icon name={whole ? 'chevron-up' : 'chevron-down'} />{t(lang, whole ? 'meta.fewer' : 'meta.whole', { n: all.length })}</button>}
        </section>

        <section className="panel meta-one" aria-label={shown.name}>
          <header>
            <Ambient key={`a${shown.name}`} src={cardThumb(shown.card)} /><LegendArt key={shown.name} card={shown.card} seen={0.3} />
            <h3>{shown.card.name}<small>{shown.card.subtitle}</small></h3>
            <p><b className={wr(shown)}>{shown.wr == null ? '—' : rate(shown.wr)}</b>{recordText(shown)} · {t(lang, 'meta.won', { n: shown.firsts })} · {t(lang, 'meta.top4', { n: shown.top4 })}</p>
          </header>
          <div className="meta-tools">
            <div className="hand-seg" role="group">
              {/* Germany's own matches are too few for single pairs (chances), so these are always from all of Europe. */}
              <button type="button" className={part === 'matchups' ? 'active' : ''} aria-pressed={part === 'matchups'} title={t(lang, 'mu.expectedHint')} onClick={() => setPart('matchups')}>{area === 'de' ? t(lang, 'meta.matchups') : 'Matchups'}</button>
              <button type="button" className={part === 'deck' ? 'active' : ''} aria-pressed={part === 'deck'} onClick={() => setPart('deck')}>Deck</button>
            </div>
            {own.filter((d) => d.full === shown.name).slice(0, 2).map((d) => <button key={d.id} type="button" className="btn small" title={t(lang, 'decks.matchupTitle')} onClick={() => onMatchup(d.id)}><Icon name="swords" /><span>{d.name}</span></button>)}
          </div>
          {part === 'deck'
            ? <div key={shown.name} className="meta-deck"><TopList lang={lang} legend={shown.card} name={shown.name} lists={lists} failed={noLists} cardOf={cardOf} textOf={textOf} onOpenCard={onOpenCard} openLink={openLink} /></div>
            : <ChanceField lang={lang} legends={faces} height={330} onPick={setPicked} />}
        </section>
      </div>
    </div>
  )
}
