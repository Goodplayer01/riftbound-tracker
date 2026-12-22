import { useEffect, useMemo, useState } from 'react'
import { displayCardName } from './deckHelpers'
import { gameRecord, gameResult, newestFirst, recordsBy, streak, type GameEntry, type GameRecord } from './games'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { FEW_GAMES, Thumb, pct, wrClass } from './MatchupView'
import { legendKey, loadMatchups, type MatchupsFile } from './matchups'
import { cardMatchesQuery } from './search'
import { localDay } from './soldLog'
import type { Card, Deck } from './types'

/** Games won : lost of one match, the ways a Bo1 or Bo3 can end. */
const RESULTS: [number, number][] = [[1, 0], [2, 0], [2, 1], [1, 1], [1, 2], [0, 2], [0, 1]]
export const RANGES = ['30', '90', 'all'] as const

/** What the log form holds; `id` while an entry is being changed. */
type Draft = { id?: string; at: string; deckId: string; opp: string; result: string; first: boolean | null; event: string; note: string }

/** "5–2" or "5–2–1" with draws. */
export function recordText(r: GameRecord) {
  return `${r.wins}–${r.losses}${r.draws ? `–${r.draws}` : ''}`
}

/**
 * The player's own matches: a short form to log one, then win rates per opponent and deck and the
 * history. Community win rates (RiftLite) stand next to the own ones.
 */
export function GamesView({ lang, log, onChange, decks, legendOf, legends, startDeck, onOpenDeck }: {
  lang: Lang
  log: GameEntry[]
  onChange: (next: GameEntry[]) => void
  decks: Deck[]
  legendOf: (d: Deck) => Card | undefined
  /** every Legend once (its ordinary print) */
  legends: Card[]
  /** deck preselected in the form ("Log a match" in a deck's header) */
  startDeck: string | null
  onOpenDeck: (id: string) => void
}) {
  // A new match usually continues with the deck of the last one.
  const empty = (deckId?: string, event = ''): Draft => ({ at: localDay(), deckId: deckId ?? '', opp: '', result: '', first: null, event, note: '' })
  const lastDeck = newestFirst(log).find((g) => decks.some((d) => d.id === g.deckId))?.deckId
  const [draft, setDraft] = useState<Draft>(() => empty(startDeck ?? lastDeck ?? decks[0]?.id))
  const [oppQ, setOppQ] = useState('')
  const [deckFilter, setDeckFilter] = useState('')
  const [range, setRange] = useState<(typeof RANGES)[number]>('all')
  const [undo, setUndo] = useState<GameEntry[] | null>(null)
  const [file, setFile] = useState<MatchupsFile | null>(null)
  useEffect(() => {
    let alive = true
    void loadMatchups().then((f) => { if (alive) setFile(f) })
    return () => { alive = false }
  }, [])

  const byName = useMemo(() => new Map(legends.map((c) => [displayCardName(c), c])), [legends])
  const deckName = (g: GameEntry) => decks.find((d) => d.id === g.deckId)?.name || g.deck || t(lang, 'games.noDeck')

  const shown = useMemo(() => {
    const from = range === 'all' ? '' : localDay(new Date(Date.now() - Number(range) * 86400000))
    return newestFirst(log).filter((g) => g.at >= from && (!deckFilter || (g.deckId || g.deck) === deckFilter))
  }, [log, range, deckFilter])
  const all = gameRecord(shown)
  const first = gameRecord(shown.filter((g) => g.first === true))
  const second = gameRecord(shown.filter((g) => g.first === false))
  const run = streak(shown)
  const byOpp = recordsBy(shown, (g) => g.opp)
  const byDeck = recordsBy(shown, (g) => g.deckId || g.deck)
  const months = useMemo(() => {
    const m = new Map<string, GameEntry[]>()
    for (const g of shown) m.set(g.at.slice(0, 7), [...(m.get(g.at.slice(0, 7)) || []), g])
    return [...m]
  }, [shown])
  /** Decks that have matches, deleted ones included, for the filter. */
  const playedDecks = recordsBy(log, (g) => g.deckId || g.deck).map((r) => ({ key: r.key, name: deckName(log.find((g) => (g.deckId || g.deck) === r.key)!) }))
  const events = [...new Set(log.map((g) => g.event).filter(Boolean))] as string[]

  /** Community win rate against this opponent; only when all shown matches against it used one Legend. */
  const community = (opp: string) => {
    const mine = [...new Set(shown.filter((g) => g.opp === opp).map((g) => g.legend))]
    const a = mine.length === 1 ? byName.get(mine[0]) : undefined
    const b = byName.get(opp)
    if (!file || !a || !b) return null
    const row = file.matrix[legendKey(file, a.name, displayCardName(a)) ?? '']?.[legendKey(file, b.name, displayCardName(b)) ?? '']
    return row && row[0] + row[1] > 0 ? { wr: row[0] / (row[0] + row[1]), n: row[0] + row[1] } : null
  }

  // Empty search: the opponents met most often, so a regular one is a single click.
  const oppHits = oppQ.trim()
    ? legends.filter((c) => cardMatchesQuery(c, oppQ)).slice(0, 8)
    : recordsBy(log, (g) => g.opp).slice(0, 8).flatMap((r) => byName.get(r.key) ?? [])

  function save() {
    if (!draft.result) return
    const [won, lost] = draft.result.split(':').map(Number)
    const deck = decks.find((d) => d.id === draft.deckId)
    const old = draft.id ? log.find((g) => g.id === draft.id) : undefined
    const legend = deck ? legendOf(deck) : undefined
    // Changing an old match keeps the Legend it was played with, unless the deck was changed.
    const sameDeck = old && (old.deckId || '') === draft.deckId
    const entry: GameEntry = {
      id: draft.id ?? crypto.randomUUID(),
      at: draft.at,
      ...(sameDeck
        ? { ...(old.deckId ? { deckId: old.deckId } : {}), deck: deck?.name ?? old.deck, legend: old.legend }
        : { ...(deck ? { deckId: deck.id } : {}), deck: deck?.name ?? '', legend: legend ? displayCardName(legend) : '' }),
      opp: draft.opp,
      won,
      lost,
      ...(draft.first == null ? {} : { first: draft.first }),
      ...(draft.event.trim() ? { event: draft.event.trim() } : {}),
      ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    }
    onChange(old ? log.map((g) => (g.id === old.id ? entry : g)) : [entry, ...log])
    // The next round of the same evening keeps deck and event.
    setDraft(empty(draft.deckId, old ? '' : draft.event))
    setOppQ('')
    setUndo(null)
  }

  function edit(g: GameEntry) {
    setDraft({ id: g.id, at: g.at, deckId: g.deckId && decks.some((d) => d.id === g.deckId) ? g.deckId : '', opp: g.opp, result: `${g.won}:${g.lost}`, first: g.first ?? null, event: g.event ?? '', note: g.note ?? '' })
    setOppQ('')
    document.querySelector('.main')?.scrollTo({ top: 0 })
  }

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const oppCard = byName.get(draft.opp)
  const winRate = (r: GameRecord) => (
    <span className={`mu-wr${wrClass(r.wr)}${r.n < FEW_GAMES ? ' few' : ''}`}>
      <span className="mu-bar" aria-hidden><span style={{ width: `${Math.round((r.wr ?? 0) * 100)}%` }} /></span>
      <b>{pct(r.wr)}</b>
    </span>
  )
  const tile = (label: string, r: GameRecord) => (
    <div className="deck-stat">
      <span>{label}</span>
      <b>{pct(r.wr)}</b>
      <small>{recordText(r)}</small>
    </div>
  )

  return (
    <div className="games-page">
      <div className="toolbar">
        <div className="grow">
          <h2 className="section-title">{t(lang, 'games.title')}</h2>
          <p className="help" style={{ margin: 0 }}>{t(lang, 'games.help')}</p>
        </div>
      </div>

      <section className="panel games-form" aria-label={t(lang, draft.id ? 'games.edit' : 'games.log')}>
        <h2>{t(lang, draft.id ? 'games.edit' : 'games.log')}</h2>
        <div className="games-fields">
          <label>
            {t(lang, 'games.deck')}
            <select className="select" value={draft.deckId} onChange={(e) => setDraft({ ...draft, deckId: e.target.value })}>
              {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              <option value="">{t(lang, 'games.noDeck')}</option>
            </select>
          </label>
          <label>
            {t(lang, 'games.date')}
            <input type="date" className="field" value={draft.at} max={localDay()} onChange={(e) => e.target.value && setDraft({ ...draft, at: e.target.value })} />
          </label>
          <label>
            {t(lang, 'games.event')}
            <input className="field" list="games-events" value={draft.event} maxLength={80} placeholder={t(lang, 'games.eventPh')} onChange={(e) => setDraft({ ...draft, event: e.target.value })} />
            <datalist id="games-events">{events.map((e) => <option key={e} value={e} />)}</datalist>
          </label>
          <label>
            {t(lang, 'games.note')}
            <input className="field" value={draft.note} maxLength={500} placeholder={t(lang, 'games.notePh')} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
          </label>
        </div>

        <div className="games-step">
          <span className="games-label">{t(lang, 'games.opp')}</span>
          {draft.opp ? (
            <button type="button" className="games-opp picked" title={t(lang, 'games.oppClear')} onClick={() => setDraft({ ...draft, opp: '' })}>
              <Thumb c={oppCard} /><b>{draft.opp}</b><Icon name="x" size={14} />
            </button>
          ) : (
            <>
              <input
                className="field games-opp-search"
                value={oppQ}
                placeholder={t(lang, 'games.oppPh')}
                aria-label={t(lang, 'games.oppPh')}
                onChange={(e) => setOppQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key !== 'Enter' || !oppQ.trim() || !oppHits[0]) return
                  setDraft({ ...draft, opp: displayCardName(oppHits[0]) })
                  setOppQ('')
                }}
              />
              {oppHits.map((c) => (
                <button key={c.id} type="button" className="games-opp" title={displayCardName(c)} onClick={() => { setDraft({ ...draft, opp: displayCardName(c) }); setOppQ('') }}>
                  <Thumb c={c} /><span>{c.name}</span>
                </button>
              ))}
            </>
          )}
        </div>

        <div className="games-step">
          <span className="games-label">{t(lang, 'games.result')}</span>
          <div className="games-results" role="group" aria-label={t(lang, 'games.result')}>
            {RESULTS.map(([won, lost]) => {
              const key = `${won}:${lost}`
              const kind = gameResult({ won, lost })
              return (
                <button
                  key={key}
                  type="button"
                  className={`games-result ${kind}${draft.result === key ? ' on' : ''}`}
                  aria-pressed={draft.result === key}
                  onClick={() => setDraft({ ...draft, result: key })}
                ><b>{key}</b><small>{t(lang, `games.${kind}`)}</small></button>
              )
            })}
          </div>
          <span className="games-label">{t(lang, 'games.start')}</span>
          <div className="hand-seg" role="group" aria-label={t(lang, 'games.start')} title={t(lang, 'games.startHint')}>
            {([true, false] as const).map((f) => (
              <button key={String(f)} type="button" className={draft.first === f ? 'active' : ''} aria-pressed={draft.first === f} onClick={() => setDraft({ ...draft, first: draft.first === f ? null : f })}>
                {t(lang, f ? 'games.first' : 'games.second')}
              </button>
            ))}
          </div>
          <span style={{ flex: 1 }} />
          {draft.id && <button type="button" className="btn" onClick={() => setDraft(empty(lastDeck))}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>}
          <button type="button" className="btn primary" disabled={!draft.result} title={draft.result ? undefined : t(lang, 'games.pickResult')} onClick={save}>
            <Icon name="check" />{t(lang, draft.id ? 'games.save' : 'games.add')}
          </button>
        </div>
      </section>

      {undo && (
        <div className="deck-notice" role="status">
          <span>{t(lang, 'games.deleted')}</span>
          <button type="button" className="btn small" onClick={() => { onChange(undo); setUndo(null) }}><Icon name="rotate-ccw" />{t(lang, 'games.undo')}</button>
        </div>
      )}

      {log.length === 0 ? (
        <div className="panel empty">{t(lang, 'games.empty')}</div>
      ) : (
        <>
          <div className="toolbar games-filter">
            <select className="select" value={deckFilter} aria-label={t(lang, 'games.deck')} onChange={(e) => setDeckFilter(e.target.value)}>
              <option value="">{t(lang, 'games.allDecks')}</option>
              {playedDecks.map((d) => <option key={d.key} value={d.key}>{d.name}</option>)}
            </select>
            <div className="hand-seg">
              {RANGES.map((r) => (
                <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>{t(lang, `value.range.${r}`)}</button>
              ))}
            </div>
          </div>

          <div className="deck-hero-stats games-tiles">
            {tile(t(lang, 'games.winRate'), all)}
            {tile(t(lang, 'games.first'), first)}
            {tile(t(lang, 'games.second'), second)}
            {run && (
              <div className={`deck-stat${run.result === 'win' ? ' sold-up' : run.result === 'loss' ? ' sold-down' : ''}`}>
                <span>{t(lang, 'games.streak')}</span>
                <b>{run.n}×</b>
                <small>{t(lang, `games.${run.result}`)}</small>
              </div>
            )}
          </div>

          <div className="games-tables">
            <section className="panel">
              <h2>{t(lang, 'games.byOpp')}</h2>
              {byOpp.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
              <ul className="mu-list">
                {byOpp.map((r) => {
                  const com = community(r.key)
                  return (
                    <li key={r.key} className="games-row">
                      <Thumb c={byName.get(r.key)} />
                      <span className="mu-row-name">
                        <b>{r.key}</b>
                        <small>{recordText(r)}{com ? ` · ${t(lang, 'games.community', { wr: pct(com.wr), n: com.n })}` : ''}</small>
                      </span>
                      {winRate(r)}
                    </li>
                  )
                })}
              </ul>
            </section>
            <section className="panel">
              <h2>{t(lang, 'games.byDeck')}</h2>
              {byDeck.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
              <ul className="mu-list">
                {byDeck.map((r) => {
                  const g = shown.find((x) => (x.deckId || x.deck) === r.key)!
                  const alive = decks.some((d) => d.id === g.deckId)
                  return (
                    <li key={r.key} className="games-row">
                      <Thumb c={byName.get(g.legend)} />
                      <span className="mu-row-name">
                        {alive ? <button type="button" className="link-btn games-deck" onClick={() => onOpenDeck(g.deckId!)}>{deckName(g)}</button> : <b>{deckName(g)}</b>}
                        <small>{recordText(r)}{g.legend ? ` · ${g.legend}` : ''}</small>
                      </span>
                      {winRate(r)}
                    </li>
                  )
                })}
              </ul>
            </section>
          </div>

          <section className="panel games-history">
            <h2>{t(lang, 'games.history')}</h2>
            {months.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
            {months.map(([month, list]) => (
              <div key={month}>
                <h3>{new Date(`${month}-15T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })} <small>{recordText(gameRecord(list))}</small></h3>
                {list.map((g) => (
                  <div key={g.id} className="games-entry">
                    <span className="sold-at">{new Date(`${g.at}T12:00:00`).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}</span>
                    <span className={`games-score ${gameResult(g)}`} title={t(lang, `games.${gameResult(g)}`)}>{g.won}:{g.lost}</span>
                    <Thumb c={byName.get(g.opp)} />
                    <span className="mu-row-name">
                      <b>{t(lang, 'games.vs', { opp: g.opp || t(lang, 'games.unknown') })}</b>
                      <small>{[deckName(g), g.first == null ? '' : t(lang, g.first ? 'games.first' : 'games.second'), g.event, g.note].filter(Boolean).join(' · ')}</small>
                    </span>
                    <button type="button" className="btn small ghost" onClick={() => edit(g)}>{t(lang, 'games.change')}</button>
                    <button type="button" className="sold-del" aria-label={t(lang, 'games.delete')} title={t(lang, 'games.delete')} onClick={() => { setUndo(log); onChange(log.filter((x) => x.id !== g.id)); if (draft.id === g.id) setDraft(empty(lastDeck)) }}>
                      <Icon name="trash-2" size={15} />
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </section>
        </>
      )}
    </div>
  )
}
