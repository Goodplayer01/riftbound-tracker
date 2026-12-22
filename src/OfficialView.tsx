import { useMemo, useState } from 'react'
import { gameRecord, gameResult, recordsBy, streak } from './games'
import { RANGES, recordText } from './GamesView'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { FEW_GAMES, pct, wrClass } from './MatchupView'
import { AREA_KM, allMatches, parseRiotId, type OfficialFile, type OfficialPlayer } from './official'
import { SearchInput } from './SearchInput'

/** `place`: the typed place was not found. */
export type OfficialState = 'idle' | 'busy' | 'error' | 'place'

const SITE = 'https://playriftbound.com/events'

/** The player's official matches from Riot's event platform: Riot ID and area once, then new events come by themselves. */
export function OfficialView({ lang, player, file, state, progress, defaults, onLink, onRefresh, openLink }: {
  lang: Lang
  player: OfficialPlayer | null
  file: OfficialFile | null
  state: OfficialState
  /** events checked so far while loading */
  progress: { done: number; total: number } | null
  /** what the empty form starts with */
  defaults: { name: string; place: string }
  onLink: (id: { name: string; tag: string }, place: string, km: number) => void
  onRefresh: () => void
  openLink: (url: string) => void
}) {
  const [edit, setEdit] = useState(false)
  const [riotId, setRiotId] = useState(player ? `${player.name}#${player.tag}` : defaults.name)
  const [place, setPlace] = useState(player?.area.label ?? defaults.place)
  const [km, setKm] = useState<number>(player?.area.km ?? 50)
  const [range, setRange] = useState<(typeof RANGES)[number]>('all')

  const events = useMemo(() => {
    const from = range === 'all' ? 0 : Date.now() - Number(range) * 86400000
    return (file?.events ?? []).filter((e) => Date.parse(e.at) >= from)
  }, [file, range])
  const shown = useMemo(() => allMatches(events), [events])
  const all = gameRecord(shown)
  const run = streak(shown)
  const won = shown.reduce((s, m) => s + m.won, 0)
  const lost = shown.reduce((s, m) => s + m.lost, 0)
  const rivals = recordsBy(shown, (m) => m.opp).filter((r) => r.n > 1).slice(0, 10)

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const parsed = parseRiotId(riotId)
  const status = state === 'busy'
    ? (progress?.total ? t(lang, 'official.progress', { done: progress.done, total: progress.total }) : t(lang, 'official.loading'))
    : state === 'error' ? t(lang, 'official.unreachable') : state === 'place' ? t(lang, 'official.noPlace') : ''

  if (!player || edit) {
    return (
      <div className="games-page">
        <section className="panel off-link">
          <h2>{t(lang, 'official.linkTitle')}</h2>
          <p className="help">{t(lang, 'official.linkHelp')}</p>
          <form className="off-form" onSubmit={(e) => { e.preventDefault(); if (parsed && place.trim() && state !== 'busy') { setEdit(false); onLink(parsed, place.trim(), km) } }}>
            <label>
              {t(lang, 'official.riotId')}
              <SearchInput lang={lang} value={riotId} maxLength={52} placeholder="Name#EUW" aria-label={t(lang, 'official.riotId')} onChange={setRiotId} />
            </label>
            <label>
              {t(lang, 'official.place')}
              <SearchInput lang={lang} value={place} maxLength={80} placeholder={t(lang, 'official.placePh')} aria-label={t(lang, 'official.place')} onChange={setPlace} />
            </label>
            <label>
              {t(lang, 'official.radius')}
              <select className="select" value={km} onChange={(e) => setKm(Number(e.target.value))}>
                {AREA_KM.map((x) => <option key={x} value={x}>{x} km</option>)}
              </select>
            </label>
            <button type="submit" className="btn primary" disabled={!parsed || !place.trim() || state === 'busy'}><Icon name="search" />{t(lang, 'official.load')}</button>
            {edit && <button type="button" className="btn ghost" onClick={() => setEdit(false)}>{t(lang, 'decks.clearCancel')}</button>}
          </form>
          {riotId.trim() && !parsed && <p className="sub" role="status">{t(lang, 'official.needTag')}</p>}
          {status && <p className="sub" role="status">{status}</p>}
          <p className="sub off-source">{t(lang, 'official.source')}</p>
        </section>
      </div>
    )
  }

  return (
    <div className="games-page">
      <section className="panel off-head">
        <div className="grow">
          <h2>{player.name}<small>#{player.tag}</small></h2>
          <p className="sub" role="status">
            {t(lang, 'official.area', { km: player.area.km, place: player.area.label })}{' · '}
            {status || (file ? t(lang, 'official.asOf', { time: new Date(file.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }) : t(lang, 'official.loading'))}
            {' · '}<button type="button" className="link-btn" onClick={() => openLink(SITE)}>playriftbound.com<Icon name="external-link" size={12} /></button>
          </p>
          {state === 'busy' && progress && progress.total > 0 && <progress className="off-progress" max={progress.total} value={progress.done} aria-label={t(lang, 'official.loading')} />}
        </div>
        <button type="button" className="btn" disabled={state === 'busy'} onClick={onRefresh}><Icon name="refresh-cw" />{t(lang, 'official.refresh')}</button>
        <button type="button" className="btn ghost" disabled={state === 'busy'} title={t(lang, 'official.changeHint')} onClick={() => setEdit(true)}>{t(lang, 'official.change')}</button>
      </section>

      {file && (file.events.length === 0 ? state === 'idle' && (
        <div className="panel empty">{t(lang, 'official.none')}</div>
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
            <div className="deck-stat"><span>{t(lang, 'official.games')}</span><b>{won}:{lost}</b><small>{t(lang, 'official.gamesWon', { pct: pct(won + lost ? won / (won + lost) : null) })}</small></div>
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
                <details key={e.id} className="off-event" open={i === 0}>
                  <summary>
                    <Icon name="chevron-right" />
                    <span className="mu-row-name">
                      <b>{e.name || t(lang, 'official.oldEvent')}</b>
                      <small>{[new Date(e.at).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }), e.store].filter(Boolean).join(' · ')}</small>
                    </span>
                    <span className="sub">{e.rank != null && t(lang, 'official.rank', { rank: e.rank, of: e.of })}</span>
                    <b className="off-rec">{recordText(gameRecord(e.matches))}</b>
                  </summary>
                  {e.matches.map((m) => (
                    <div key={m.id} className="off-match">
                      <span className={`games-score ${gameResult(m)}`} title={t(lang, `games.${gameResult(m)}`)}>{m.won}:{m.lost}</span>
                      <span>{t(lang, 'games.vs', { opp: m.opp || t(lang, 'games.unknown') })}</span>
                      <span className="sub">{m.cut ? 'Top Cut' : t(lang, 'official.round', { n: m.round })}</span>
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
