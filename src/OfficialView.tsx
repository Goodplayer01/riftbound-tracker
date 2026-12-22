import { useMemo, useState } from 'react'
import { ELO_SITE } from './elo'
import { gameRecord, gameResult, recordsBy, streak } from './games'
import { RANGES, recordText } from './GamesView'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { FEW_GAMES, pct, wrClass } from './MatchupView'
import { MIN_NAME, byEvent, isLimited, searchName, searchPlayers, type OfficialFile, type OfficialPlayer } from './official'
import { SearchInput } from './SearchInput'

export type OfficialState = 'idle' | 'busy' | 'error' | 'limited'

const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : '±'}${Math.abs(n)}`

/** The player's official matches: pick yourself once by name, then the history comes by itself. */
export function OfficialView({ lang, player, file, state, onPlayer, onRefresh, openLink }: {
  lang: Lang
  player: OfficialPlayer | null
  file: OfficialFile | null
  state: OfficialState
  onPlayer: (p: OfficialPlayer | null) => void
  onRefresh: () => void
  openLink: (url: string) => void
}) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<OfficialPlayer[] | null>(null)
  const [search, setSearch] = useState<OfficialState>('idle')
  const [range, setRange] = useState<(typeof RANGES)[number]>('all')

  async function find() {
    if (searchName(q).length < MIN_NAME || search === 'busy') return
    setSearch('busy')
    try {
      setHits(await searchPlayers(q))
      setSearch('idle')
    } catch (e) {
      setHits(null)
      setSearch(isLimited(e) ? 'limited' : 'error')
    }
  }

  const shown = useMemo(() => {
    const from = range === 'all' ? 0 : Date.now() - Number(range) * 86400000
    return (file?.matches ?? []).filter((m) => Date.parse(m.at) >= from)
  }, [file, range])
  const all = gameRecord(shown)
  const run = streak(shown)
  const events = useMemo(() => byEvent(shown), [shown])
  const rivals = recordsBy(shown, (m) => m.opp).filter((r) => r.n > 1).slice(0, 10)

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const place = (p: OfficialPlayer) => [p.community, p.country].filter(Boolean).join(' · ')
  const source = (
    <button type="button" className="link-btn" onClick={() => openLink(ELO_SITE)}>eloshowdown.com<Icon name="external-link" size={12} /></button>
  )
  const problem = (s: OfficialState) => (s === 'limited' ? t(lang, 'stores.eloLimited') : s === 'error' ? t(lang, 'stores.eloError') : '')

  if (!player) {
    return (
      <div className="games-page">
        <section className="panel off-link">
          <h2>{t(lang, 'official.linkTitle')}</h2>
          <p className="help">{t(lang, 'official.linkHelp')}</p>
          <form className="off-search" onSubmit={(e) => { e.preventDefault(); void find() }}>
            <SearchInput lang={lang} wrapClassName="grow" value={q} maxLength={80} placeholder={t(lang, 'official.namePh')} aria-label={t(lang, 'official.namePh')} onChange={(v) => { setQ(v); setHits(null); setSearch('idle') }} />
            <button type="submit" className="btn primary" disabled={searchName(q).length < MIN_NAME || search === 'busy'}>
              <Icon name="search" />{t(lang, search === 'busy' ? 'stores.searching' : 'stores.search')}
            </button>
          </form>
          {problem(search) && <p className="sub" role="status">{problem(search)}</p>}
          {hits && (hits.length === 0 ? <p className="sub" role="status">{t(lang, 'official.none')}</p> : (
            <ul className="mu-list off-hits">
              {hits.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onPlayer(p)}>
                    <span className="mu-row-name"><b>{p.name}</b><small>{place(p) || '–'}</small></span>
                    <span className="link-btn">{t(lang, 'official.pick')}</span>
                  </button>
                </li>
              ))}
            </ul>
          ))}
          <p className="sub off-source">{t(lang, 'official.source')} {source}</p>
        </section>
      </div>
    )
  }

  return (
    <div className="games-page">
      <section className="panel off-head">
        <div className="grow">
          <h2>
            {player.name}
            {file?.rank && <span className={`event-player-elo tier-${file.rank.tier}`}>{file.rank.tier[0].toUpperCase() + file.rank.tier.slice(1)}</span>}
          </h2>
          <p className="sub">
            {place(player)}{place(player) && ' · '}
            {problem(state) || (state === 'busy' || !file
              ? t(lang, 'official.loading')
              : t(lang, 'official.asOf', { time: new Date(file.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }))}
            {' · '}{source}
          </p>
        </div>
        <button type="button" className="btn" disabled={state === 'busy'} title={t(lang, 'official.refreshHint')} onClick={onRefresh}><Icon name="refresh-cw" />{t(lang, 'official.refresh')}</button>
        <button type="button" className="btn ghost" onClick={() => { setQ(''); setHits(null); onPlayer(null) }}>{t(lang, 'official.change')}</button>
      </section>

      {file && (file.matches.length === 0 ? (
        <div className="panel empty">{t(lang, 'official.empty')}</div>
      ) : (
        <>
          <div className="toolbar games-filter">
            <div className="hand-seg">
              {RANGES.map((r) => (
                <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>{t(lang, `value.range.${r}`)}</button>
              ))}
            </div>
          </div>

          <div className="deck-hero-stats games-tiles">
            <div className="deck-stat"><span>{t(lang, 'games.winRate')}</span><b>{pct(all.wr)}</b><small>{recordText(all)}</small></div>
            <div className="deck-stat"><span>{t(lang, 'official.events')}</span><b>{events.length}</b><small>{t(lang, 'official.matches', { n: shown.length })}</small></div>
            {file.rank && (
              <div className="deck-stat"><span>{t(lang, 'official.elo')}</span><b>{file.matches[0].elo}</b><small>{t(lang, 'official.rank', { rank: file.rank.rank, ranked: file.rank.ranked })}</small></div>
            )}
            {run && (
              <div className={`deck-stat${run.result === 'win' ? ' sold-up' : run.result === 'loss' ? ' sold-down' : ''}`}>
                <span>{t(lang, 'games.streak')}</span><b>{run.n}×</b><small>{t(lang, `games.${run.result}`)}</small>
              </div>
            )}
          </div>

          <div className="off-cols">
            <section className="panel">
              <h2>{t(lang, 'games.history')}</h2>
              {events.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
              {events.map((e, i) => (
                <details key={e.at} className="off-event" open={i === 0}>
                  <summary>
                    <Icon name="chevron-right" />
                    <b>{new Date(e.at).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })}</b>
                    <span className="sub">{new Date(e.at).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>
                    <b className="off-rec">{recordText(gameRecord(e.list))}</b>
                    <span className={`off-change ${e.change < 0 ? 'value-down' : 'value-up'}`}>{signed(e.change)} Elo</span>
                  </summary>
                  {[...e.list].reverse().map((m) => (
                    <div key={m.id} className="off-match">
                      <span className={`games-score ${gameResult(m)}`} title={t(lang, `games.${gameResult(m)}`)}>{t(lang, `official.${gameResult(m)}`)}</span>
                      <span>{t(lang, 'games.vs', { opp: m.opp || t(lang, 'games.unknown') })}</span>
                      <span className="sub">{signed(m.change)}</span>
                    </div>
                  ))}
                </details>
              ))}
            </section>
            <section className="panel">
              <h2>{t(lang, 'official.rivals')}</h2>
              {rivals.length === 0 && <p className="sub">{t(lang, 'official.noRivals')}</p>}
              <ul className="mu-list">
                {rivals.map((r) => (
                  <li key={r.key} className="off-rival">
                    <span className="mu-row-name"><b>{r.key}</b><small>{recordText(r)}</small></span>
                    <span className={`mu-wr${wrClass(r.wr)}${r.n < FEW_GAMES ? ' few' : ''}`}>
                      <span className="mu-bar" aria-hidden><span style={{ width: `${Math.round((r.wr ?? 0) * 100)}%` }} /></span>
                      <b>{pct(r.wr)}</b>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      ))}
    </div>
  )
}
