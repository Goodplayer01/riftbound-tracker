import { useEffect, useMemo, useState } from 'react'
import { cardsSeen, chanceAtLeast, CURVE_MAX, CURVE_TYPES, deckStats, runesSeen } from './deckStats'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { Thumb } from './MatchupView'
import { RollingSum } from './motion'
import type { Card, Deck } from './types'

/** Last turn of the odds slider; games are over by then. */
const MAX_TURN = 10

/** "93 %", with one decimal below 10 %, and never a rounded 100 % or 0 % for something uncertain. */
function chance(lang: Lang, p: number) {
  if (p > 0.995 && p < 1) return '> 99 %'
  const x = p * 100
  return `${x.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: x < 10 ? 1 : 0 })} %`
}

/** The deck builder's Statistics view: Energy and Might curve, types and domains, and draw odds by turn. */
export function DeckStatsView({ lang, deck, byId, domainIcon, onOpenCard, onClose }: {
  lang: Lang
  deck: Deck
  byId: Map<string, Card>
  domainIcon: (domain: string) => string | undefined
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  const s = useMemo(() => deckStats(deck.cards, byId), [deck, byId])
  /** Card names the odds are for: any one of them counts. */
  const [picked, setPicked] = useState<string[]>([])
  const [want, setWant] = useState(1)
  const [turn, setTurn] = useState(3)
  const [first, setFirst] = useState(true)
  const [mulligan, setMulligan] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.leaving)').length <= 1) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const namesOfCost = (i: number) => s.lines.filter((l) => l.card.energy != null && Math.min(l.card.energy, CURVE_MAX) === i).map((l) => l.name)
  const allPicked = (names: string[]) => names.length > 0 && names.every((n) => picked.includes(n))
  const toggle = (names: string[]) => setPicked(allPicked(names) ? picked.filter((n) => !names.includes(n)) : [...new Set([...picked, ...names])])
  const hits = s.lines.filter((l) => picked.includes(l.name)).reduce((n, l) => n + l.qty, 0)
  const seen = cardsSeen(turn, mulligan)
  const runes = runesSeen(turn, first)
  const runeTotal = s.runes.reduce((n, [, q]) => n + q, 0)
  const colLabel = (i: number) => (i === CURVE_MAX ? `${i}+` : String(i))
  const maxEnergy = Math.max(1, ...s.energy.map((c) => c.n))
  const maxMight = Math.max(1, ...s.might)

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="ds-title" onClick={onClose}>
      <div className="panel ds-box" onClick={(e) => e.stopPropagation()}>
        <div className="mu-head">
          <div className="grow">
            <h2 id="ds-title">{t(lang, 'ds.title', { deck: deck.name })}</h2>
            <p className="sub">{t(lang, 'ds.help', { n: s.total })}</p>
          </div>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </div>

        <div className="ds-body">
          <div className="ds-col">
            <section>
              <h3>{t(lang, 'ds.energy')}{s.avgEnergy != null && <small>{t(lang, 'ds.avg', { n: s.avgEnergy.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { maximumFractionDigits: 1 }) })}</small>}</h3>
              <div className="ds-legend" aria-hidden>
                {CURVE_TYPES.filter((ty) => s.types[ty] > 0).map((ty) => <span key={ty} className={`ds-${ty.toLowerCase()}`}><i />{ty} <b>{s.types[ty]}</b></span>)}
              </div>
              <div className="ds-chart">
                {s.energy.map((c, i) => {
                  const names = namesOfCost(i)
                  const parts = CURVE_TYPES.filter((ty) => c[ty] > 0).map((ty) => `${c[ty]} ${ty}`).join(', ')
                  return (
                    <button
                      key={i}
                      type="button"
                      className={`ds-bar${allPicked(names) ? ' on' : ''}`}
                      disabled={!c.n}
                      aria-pressed={allPicked(names)}
                      title={c.n ? `${t(lang, 'ds.costOf', { n: colLabel(i) })}: ${parts}\n${t(lang, 'ds.pickCost')}` : undefined}
                      onClick={() => toggle(names)}
                    >
                      <span className="ds-n">{c.n || ''}</span>
                      <span className="ds-stack" style={{ height: `${(c.n / maxEnergy) * 100}%` }}>
                        {[...CURVE_TYPES].reverse().filter((ty) => c[ty] > 0).map((ty) => <span key={ty} className={`ds-${ty.toLowerCase()}`} style={{ flex: c[ty] }} />)}
                      </span>
                      <span className="ds-x">{colLabel(i)}</span>
                    </button>
                  )
                })}
              </div>
            </section>
            <section>
              <h3>{t(lang, 'ds.might')}</h3>
              <div className="ds-chart ds-low">
                {s.might.map((n, i) => (
                  <div key={i} className="ds-bar" title={n ? t(lang, 'ds.mightOf', { n, might: colLabel(i) }) : undefined}>
                    <span className="ds-n">{n || ''}</span>
                    <span className="ds-stack" style={{ height: `${(n / maxMight) * 100}%` }}>{n > 0 && <span className="ds-unit" style={{ flex: 1 }} />}</span>
                    <span className="ds-x">{colLabel(i)}</span>
                  </div>
                ))}
              </div>
            </section>
            <section>
              <h3>{t(lang, 'ds.domains')}</h3>
              <div className="ds-domains">
                {s.domains.map(([d, n]) => {
                  const r = s.runes.find(([x]) => x === d)?.[1] ?? 0
                  return <span key={d} title={t(lang, 'ds.powerHint')}><img src={domainIcon(d)} alt="" />{d} <b>{n}</b><small>{t(lang, 'ds.powerOf', { n: s.power.get(d) ?? 0 })} · {t(lang, 'ds.runesOf', { n: r })}</small></span>
                })}
              </div>
            </section>
          </div>

          <div className="ds-col">
            <section>
              <h3>{t(lang, 'ds.odds')}</h3>
              <div className="ds-controls">
                <label className="ds-turn">
                  <span>{turn === 0 ? t(lang, 'ds.opening') : t(lang, 'ds.byTurn', { n: turn })}</span>
                  <input type="range" min={0} max={MAX_TURN} value={turn} onChange={(e) => setTurn(Number(e.target.value))} />
                </label>
                <div className="hand-seg" role="group" aria-label={t(lang, 'ds.start')}>
                  <button type="button" className={first ? 'active' : ''} aria-pressed={first} onClick={() => setFirst(true)}>{t(lang, 'ds.first')}</button>
                  <button type="button" className={first ? '' : 'active'} aria-pressed={!first} onClick={() => setFirst(false)}>{t(lang, 'ds.second')}</button>
                </div>
                <button type="button" className={`chip${mulligan ? ' active' : ''}`} aria-pressed={mulligan} title={t(lang, 'ds.mulliganHint')} onClick={() => setMulligan(!mulligan)}>{t(lang, 'ds.mulligan')}</button>
              </div>

              <div className="ds-answer">
                {picked.length ? (
                  <>
                    <b><RollingSum value={chanceAtLeast(s.total, hits, seen, Math.min(want, hits))} format={(p) => chance(lang, p)} /></b>
                    <span>
                      {t(lang, 'ds.answer', { want: Math.min(want, hits), hits, seen: Math.min(seen, s.total) })}
                      <span className="ds-want">
                        {[1, 2, 3].map((n) => (
                          <button key={n} type="button" className={`chip${Math.min(want, hits) === n ? ' active' : ''}`} disabled={n > hits} onClick={() => setWant(n)}>{n}+</button>
                        ))}
                        <button type="button" className="link-btn" onClick={() => setPicked([])}>{t(lang, 'ds.clear')}</button>
                      </span>
                    </span>
                  </>
                ) : <span>{t(lang, 'ds.pick')}</span>}
              </div>
            </section>

            {s.runes.length > 0 && (
              <section>
                <h3>{t(lang, 'ds.runes')}<small>{t(lang, 'ds.runesSeen', { n: Math.min(runes, runeTotal), total: runeTotal })}</small></h3>
                <table className="ds-table">
                  <thead><tr><th />{[1, 2, 3, 4].map((n) => <th key={n}>{n}+</th>)}</tr></thead>
                  <tbody>
                    {s.runes.map(([d, n]) => (
                      <tr key={d}>
                        <th><img src={domainIcon(d)} alt="" />{d} ×{n}</th>
                        {[1, 2, 3, 4].map((w) => <td key={w}>{chance(lang, chanceAtLeast(runeTotal, n, runes, w))}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}

            <section className="ds-cards">
              <h3>{t(lang, 'ds.cards')}<small>{t(lang, 'ds.cardsHint')}</small></h3>
              <ul>
                {s.lines.map((l) => (
                  <li key={l.name} className={picked.includes(l.name) ? 'on' : ''}>
                    <button type="button" className="ds-thumb" aria-label={l.name} onClick={() => onOpenCard(l.card)}><Thumb c={l.card} /></button>
                    <button type="button" className="ds-card" aria-pressed={picked.includes(l.name)} onClick={() => toggle([l.name])}>
                      <span>{l.name}</span>
                      <small>×{l.qty}</small>
                      <b>{chance(lang, chanceAtLeast(s.total, l.qty, seen, 1))}</b>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
