import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { sectionOf } from './deckHelpers'
import { betterRunes, cardsSeen, chanceAtLeast, CURVE_MAX, CURVE_TYPES, curveOf, deckStats, onTime, type CurveBy, type CurveCard } from './deckStats'
import { Icon } from './Icon'
import { listed, t, type Lang } from './i18n'
import { LegendArt } from './LegendArt'
import { Count, RollingSum } from './motion'
import { peek } from './peek'
import { Ring } from './RecordMarks'
import type { Card, Deck } from './types'

/** Turns the draw odds show; games are mostly over by then. */
const TURNS = 8
/** So many columns at least, or a low curve would get pieces as wide as a page. */
const COLUMNS = 6
/** What counts as an early card: the draw odds while nothing is picked. */
const EARLY = 2

/** "93 %", with one decimal below 10 %, and never a rounded 100 % or 0 % for something uncertain. */
function chance(lang: Lang, p: number) {
  if (p > 0.995 && p < 1) return '> 99 %'
  const x = p * 100
  return `${x.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: x < 10 ? 1 : 0 })} %`
}

/** The curve, built of the deck's cards: each one is as high as it has copies. Between Energy and Might they slide over. */
function Curve({ lang, lines, by, picked, onPick }: { lang: Lang; lines: CurveCard[]; by: CurveBy; picked: Set<string>; onPick: (names: string[]) => void }) {
  const { energy, might, from, to, tall } = useMemo(() => {
    const [energy, might] = (['energy', 'might'] as const).map((x) => curveOf(lines, x))
    const used = [...energy.at.values(), ...might.at.values()].map((p) => p.col)
    let [from, to] = [Math.min(1, ...used), Math.max(...used)]
    while (to - from + 1 < COLUMNS) { if (to < CURVE_MAX) to++; else from-- }
    return { energy, might, from, to, tall: Math.max(...energy.tall, ...might.tall) }
  }, [lines])
  const { at, tall: now } = by === 'energy' ? energy : might
  const label = (col: number) => (col === CURVE_MAX ? `${col}+` : String(col))
  return (
    <div className={`ds-curve${picked.size ? ' picking' : ''}`} style={{ '--cols': to - from + 1, '--tall': tall } as CSSProperties}>
      {Array.from({ length: to - from + 1 }, (_, i) => i + from).map((col) => {
        const names = lines.filter((l) => at.get(l.name)?.col === col).map((l) => l.name)
        return (
          <button
            key={col}
            type="button"
            className="ds-col"
            style={{ '--col': col - from, '--stack': now[col] } as CSSProperties}
            disabled={!names.length}
            aria-pressed={names.length > 0 && names.every((n) => picked.has(n))}
            aria-label={`${t(lang, by === 'energy' ? 'ds.costOf' : 'ds.mightOf', { n: label(col) })}: ${now[col]}`}
            onClick={() => onPick(names)}
          >
            {now[col] > 0 && <Count n={now[col]} />}
            <span className={`ds-x ${by}`}>{label(col)}</span>
          </button>
        )
      })}
      {lines.map(({ name, card, qty, type }, i) => {
        const place = at.get(name)
        const { col, under } = place ?? energy.at.get(name) ?? { col: from, under: 0 }
        return (
          <button
            key={name}
            type="button"
            className={`ds-piece ds-${type.toLowerCase()}${picked.has(name) ? ' on' : ''}${place ? '' : ' off'}`}
            style={{ '--col': col - from, '--under': under, '--n': qty, '--i': i, backgroundImage: `url("${cardThumb(card)}")` } as CSSProperties}
            disabled={!place}
            aria-pressed={picked.has(name)}
            onClick={() => onPick([name])}
            {...peek(place ? card : null)}
          >
            <span>{name}</span>
            <i>×{qty}</i>
          </button>
        )
      })}
    </div>
  )
}

/** "Deck Curve" of a deck: its Main Deck as a curve, how likely picked cards are drawn by which turn, and whether the runes
 *  fit the cards. */
export function DeckStatsView({ lang, deck, byId, domainIcon, onClose }: {
  lang: Lang
  deck: Deck
  byId: Map<string, Card>
  domainIcon: (domain: string) => string | undefined
  onClose: () => void
}) {
  const { lines, champion, total, runes, avgEnergy } = useMemo(() => deckStats(deck.cards, byId), [deck, byId])
  const legend = byId.get(deck.cards.find((c) => sectionOf(c) === 'legend')?.id ?? '')
  const [by, setBy] = useState<CurveBy>('energy')
  /** Card names the odds are for: any one of them counts. */
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [want, setWant] = useState(1)
  const [mulligan, setMulligan] = useState(false)
  const [first, setFirst] = useState(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.leaving)').length <= 1) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const has = (names: string[]) => names.length > 0 && names.every((n) => picked.has(n))
  const pick = (names: string[]) => setPicked(has(names) ? new Set([...picked].filter((n) => !names.includes(n))) : new Set([...picked, ...names]))
  const wanted = lines.filter((l) => (picked.size ? picked.has(l.name) : (l.card.energy ?? 99) <= EARLY))
  const hits = wanted.reduce((n, l) => n + l.qty, 0)
  const atLeast = Math.min(want, Math.max(1, hits))

  // The Champion is not drawn, but its Power wants paying too.
  const paid = champion ? [...lines, champion] : lines
  const inTime = onTime(paid, runes, first)
  const better = betterRunes(paid, runes, first)

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="ds-title" onClick={onClose}>
      <div className="panel ds-box" onClick={(e) => e.stopPropagation()}>
        <header className="ds-head">
          {legend && <><Ambient src={cardThumb(legend)} /><LegendArt card={legend} seen={0.16} /></>}
          <div className="grow">
            <h2 id="ds-title">{deck.name}</h2>
            <p>{t(lang, 'ds.help', { n: total })}{avgEnergy != null && ` · ${t(lang, 'ds.avg', { n: avgEnergy.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 }) })}`}</p>
          </div>
          <button type="button" className="btn small over-art" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </header>

        {!total ? <p className="empty">{t(lang, 'ds.empty')}</p> : (
          <div className="ds-body">
            <div className="ds-tools">
              <div className="hand-seg" role="group" aria-label={t(lang, 'ds.open')}>
                {(['energy', 'might'] as const).map((x) => <button key={x} type="button" className={by === x ? 'active' : ''} aria-pressed={by === x} onClick={() => setBy(x)}>{x === 'energy' ? 'Energy' : 'Might'}</button>)}
              </div>
              {CURVE_TYPES.map((type) => {
                const of = lines.filter((l) => l.type === type)
                return of.length > 0 && (
                  <button key={type} type="button" className={`chip ds-type ds-${type.toLowerCase()}${has(of.map((l) => l.name)) ? ' active' : ''}`} aria-pressed={has(of.map((l) => l.name))} disabled={by === 'might' && type !== 'Unit'} onClick={() => pick(of.map((l) => l.name))}>
                    <i />{type} <small>{of.reduce((n, l) => n + l.qty, 0)}</small>
                  </button>
                )
              })}
              {picked.size > 0 && <button type="button" className="link-btn" onClick={() => setPicked(new Set())}>{t(lang, 'ds.clear')}</button>}
            </div>
            <Curve lang={lang} lines={lines} by={by} picked={picked} onPick={pick} />

            <div className="ds-panels">
              <section>
                <h3>
                  {t(lang, 'ds.odds')}
                  <small>{t(lang, picked.size ? 'ds.picked' : 'ds.early', { n: hits, want: atLeast, max: EARLY })}</small>
                </h3>
                <div className="ds-want">
                  <button type="button" className={`chip${mulligan ? ' active' : ''}`} aria-pressed={mulligan} title={t(lang, 'ds.mulliganHint')} onClick={() => setMulligan(!mulligan)}>Mulligan</button>
                  <div className="hand-seg" role="group" aria-label={t(lang, 'ds.want')}>
                    {[1, 2, 3].map((n) => <button key={n} type="button" className={atLeast === n ? 'active' : ''} aria-pressed={atLeast === n} title={t(lang, 'ds.atLeast', { n })} disabled={n > Math.max(1, hits)} onClick={() => setWant(n)}>{n}+</button>)}
                  </div>
                </div>
                <ol className="ds-odds">
                  {Array.from({ length: TURNS + 1 }, (_, turn) => {
                    const p = chanceAtLeast(total, hits, cardsSeen(turn, mulligan), atLeast)
                    return (
                      <li key={turn}>
                        <b><RollingSum value={p} format={(x) => chance(lang, x)} /></b>
                        <i style={{ '--p': p } as CSSProperties} />
                        <span>{turn ? t(lang, 'ds.turn', { n: turn }) : t(lang, 'ds.hand')}</span>
                      </li>
                    )
                  })}
                </ol>
              </section>

              <section>
                <h3>Runes</h3>
                <div className="ds-want">
                  <div className="hand-seg" role="group" aria-label={t(lang, 'ds.start')}>
                    <button type="button" className={first ? 'active' : ''} aria-pressed={first} onClick={() => setFirst(true)}>{t(lang, 'ds.first')}</button>
                    <button type="button" className={first ? '' : 'active'} aria-pressed={!first} onClick={() => setFirst(false)}>{t(lang, 'ds.second')}</button>
                  </div>
                </div>
                {runes.length === 0 ? <p className="empty">{t(lang, 'ds.noRunes')}</p> : (
                  <div className="ds-runes">
                    <Ring parts={[['go', inTime ?? 1]]} total={1}>
                      <b>{inTime == null ? '—' : <RollingSum value={100 * inTime} format={(x) => `${Math.round(x)} %`} />}</b>
                      <small title={t(lang, 'ds.inTimeHint')}>{t(lang, 'ds.inTime')}</small>
                    </Ring>
                    <div>
                      {runes.map(([domain, n]) => {
                        const own = paid.filter((l) => l.card.domains.includes(domain))
                        const p = onTime(own, runes, first)
                        return (
                          <p key={domain}>
                            <b>{domain}</b>
                            <span aria-label={t(lang, 'ds.runesOf', { n })}>{Array.from({ length: n }, (_, i) => <img key={i} src={domainIcon(domain)} alt="" />)}</span>
                            <small title={t(lang, 'ds.powerHint')}>{t(lang, 'ds.powerOf', { n: own.reduce((s, l) => s + (l.card.power ?? 0) * l.qty, 0) })}</small>
                            <b title={t(lang, 'ds.inTimeHint')}>{p == null ? '—' : <RollingSum value={100 * p} format={(x) => `${Math.round(x)} %`} />}</b>
                          </p>
                        )
                      })}
                      {better && <p className="ds-better"><Icon name="swap" size={14} />{t(lang, 'ds.better', { split: listed(lang, better.map(([d, n]) => `${n} ${d}`)), p: `${Math.round(100 * onTime(paid, better, first)!)} %` })}</p>}
                    </div>
                  </div>
                )}
              </section>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
