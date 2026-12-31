import { useMemo, useRef, useState, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb, layeredArtBackground } from './cardImages'
import { displayCardName } from './deckHelpers'
import { FormChart } from './FormChart'
import { gameRecord, gameResult, recordsBy, streak } from './games'
import { RANGES, recordText } from './GamesView'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { pct } from './MatchupView'
import { calm } from './motion'
import { allMatches, finishes, parseRiotId, type OfficialEvent, type OfficialFile, type OfficialPlayer } from './official'
import { DayLeaf, Figure, RecordBar, RecordKey, RecordPips, Ring, RunFigure, WinRing } from './RecordMarks'
import { SearchInput } from './SearchInput'
import { localDay } from './soldLog'
import type { Card } from './types'
import { placeText } from './yearReviewImage'

export type OfficialState = 'idle' | 'busy' | 'error'
/** The Legend whose art the page wears; `played`: Riot says so, else it is only the best guess. */
export type OwnLegend = { card: Card; played: boolean }

const SITE = 'https://playriftbound.com/events'
/** With fewer events the chart says nothing the list does not. */
const CHART_FROM = 3

/** The head of the page: the player's Legend runs out into it from the right. */
function Hero({ art, className = '', children }: { art?: Card; className?: string; children: ReactNode }) {
  return (
    <section className={`panel off-hero ${className}`}>
      {art
        ? <><Ambient src={cardThumb(art)} /><span className="off-art" aria-hidden style={{ backgroundImage: layeredArtBackground(art) }} /></>
        : <span className="off-mark" aria-hidden><Icon name="trophy" size={210} /></span>}
      {children}
    </section>
  )
}

/** The player's official matches from Riot's event platform: the Riot ID once, then new events come by themselves. */
export function OfficialView({ lang, player, file, state, progress, defaultName, legend, onLink, onRefresh, openLink }: {
  lang: Lang
  player: OfficialPlayer | null
  file: OfficialFile | null
  state: OfficialState
  /** events checked so far while loading */
  progress: { done: number; total: number } | null
  /** what the empty form starts with */
  defaultName: string
  legend: OwnLegend | null
  onLink: (id: OfficialPlayer) => void
  onRefresh: () => void
  openLink: (url: string) => void
}) {
  const [edit, setEdit] = useState(false)
  const [riotId, setRiotId] = useState(player ? `${player.name}#${player.tag}` : defaultName)
  const [range, setRange] = useState<(typeof RANGES)[number]>('all')
  const page = useRef<HTMLDivElement>(null)

  const events = useMemo(() => {
    const from = range === 'all' ? 0 : Date.now() - Number(range) * 86400000
    return (file?.events ?? []).filter((e) => Date.parse(e.at) >= from)
  }, [file, range])
  const months = useMemo(() => {
    const m = new Map<string, OfficialEvent[]>()
    for (const e of events) {
      const key = localDay(new Date(e.at)).slice(0, 7)
      m.set(key, [...(m.get(key) ?? []), e])
    }
    return [...m]
  }, [events])
  const shown = useMemo(() => allMatches(events), [events])
  const all = gameRecord(shown)
  const run = streak(shown)
  const best = finishes(events)[0]
  const won = shown.reduce((s, m) => s + m.won, 0)
  const lost = shown.reduce((s, m) => s + m.lost, 0)
  const rivals = recordsBy(shown, (m) => m.opp).filter((r) => r.n > 1).slice(0, 10)

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const parsed = parseRiotId(riotId)
  const similar = file?.similar ? parseRiotId(file.similar) : null
  const found = !!file?.events.length
  const checked = state === 'busy' && progress?.total ? progress : null
  const status = checked ? t(lang, 'official.progress', { done: checked.done, total: checked.total })
    : state === 'error' ? t(lang, 'official.unreachable')
      : state === 'busy' || !file ? t(lang, 'official.loading')
        : t(lang, 'official.asOf', { time: new Date(file.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) })

  if (!player || edit) {
    return (
      <div className="games-page">
        <Hero art={legend?.card} className="off-link">
          <h2>{t(lang, 'official.linkTitle')}</h2>
          <p className="help">{t(lang, 'official.linkHelp')}</p>
          <form className="off-form" onSubmit={(e) => { e.preventDefault(); if (parsed) { setEdit(false); onLink(parsed) } }}>
            <label>
              {t(lang, 'official.riotId')}
              <SearchInput lang={lang} value={riotId} maxLength={52} placeholder="Name#EUW" aria-label={t(lang, 'official.riotId')} onChange={setRiotId} />
            </label>
            <button type="submit" className="btn primary" disabled={!parsed}><Icon name="search" />{t(lang, 'official.load')}</button>
            {edit && <button type="button" className="btn ghost" onClick={() => setEdit(false)}>{t(lang, 'decks.clearCancel')}</button>}
          </form>
          {riotId.trim() && !parsed && <p className="sub" role="status">{t(lang, 'official.needTag')}</p>}
          <p className="sub off-source">{t(lang, 'official.source')}</p>
        </Hero>
      </div>
    )
  }

  /** From a column of the chart to its event in the history, unfolded. */
  function pick(id: string) {
    const row = page.current?.querySelector<HTMLDetailsElement>(`[data-event="${CSS.escape(id)}"]`)
    const head = row?.querySelector('summary')
    if (!row || !head) return
    row.open = true
    head.focus({ preventScroll: true })
    head.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    if (!calm()) head.animate([{ backgroundColor: 'rgb(245 166 35 / .32)' }, { backgroundColor: 'rgb(245 166 35 / 0)' }], { duration: 1600, easing: 'ease-in' })
  }

  return (
    <div className="games-page" ref={page}>
      <Hero art={legend?.card}>
        <div className="off-top">
          {found ? <WinRing lang={lang} r={all} /> : checked && (
            <Ring parts={[['go', checked.done]]} total={checked.total}>
              <b>{pct(checked.done / checked.total)}</b>
              <small>{t(lang, 'official.checked')}</small>
            </Ring>
          )}
          <div className="off-who">
            <h2>{player.name}<small>#{player.tag}</small><button type="button" className="btn small ghost" onClick={() => setEdit(true)}>{t(lang, 'official.change')}</button></h2>
            <p className="sub off-status" role="status">
              <span>{status}</span>
              {state !== 'busy' && <button type="button" className="link-btn" onClick={onRefresh}><Icon name="refresh" size={12} />{t(lang, 'official.refresh')}</button>}
              <button type="button" className="link-btn" onClick={() => openLink(SITE)}>playriftbound.com<Icon name="external-link" size={12} /></button>
            </p>
            {found && (
              <>
                <RecordKey lang={lang} r={all} />
                <div className="hand-seg">
                  {RANGES.map((r) => (
                    <button key={r} type="button" className={range === r ? 'active' : ''} aria-pressed={range === r} onClick={() => setRange(r)}>{t(lang, `value.range.${r}`)}</button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
        {legend?.played && <span className="off-legend">{t(lang, 'official.last', { name: displayCardName(legend.card) })}</span>}
        {found && checked && <progress className="off-progress" max={checked.total} value={checked.done} aria-label={t(lang, 'official.loading')} />}
        {found && (
          <dl className="rec-figures">
            <Figure label={`${t(lang, shown.length === 1 ? 'official.matches.1' : 'official.matches')} ${t(lang, events.length === 1 ? 'official.atEvents.1' : 'official.atEvents', { n: events.length })}`}>{shown.length}</Figure>
            <Figure label={t(lang, 'official.gamesWon')} more={won + lost ? `${won}:${lost}` : ''}>{pct(won + lost ? won / (won + lost) : null)}</Figure>
            <RunFigure lang={lang} run={run} />
            {best && <Figure label={t(lang, 'official.best')} more={t(lang, 'year.placeOf', { n: best.of })} title={[best.name, new Date(best.at).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' })].filter(Boolean).join(', ')}>{placeText(lang, best.rank!)}</Figure>}
          </dl>
        )}
      </Hero>

      {similar && (
        <div className="panel off-ask" role="status">
          <span className="grow">{t(lang, 'official.similar', { id: file!.similar! })}</span>
          <button type="button" className="btn primary" onClick={() => { setRiotId(file!.similar!); onLink(similar) }}>{t(lang, 'official.useSimilar')}</button>
        </div>
      )}

      {file && !found && state === 'idle' && !similar && <div className="panel empty">{t(lang, 'official.none')}</div>}

      {found && (
        <>
          <div className="off-cols">
            <div className="off-main">
              {events.length >= CHART_FROM && <FormChart lang={lang} events={events} onPick={pick} />}
              <section className="panel">
                <h2>{t(lang, 'games.history')}</h2>
                {events.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
                {months.map(([month, list]) => (
                  <div key={month} className="rec-month">
                    <h3>{new Date(`${month}-15T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}<small>{recordText(gameRecord(list.flatMap((e) => e.matches)))}</small></h3>
                    {list.map((e) => (
                      <details key={e.id} className="off-event" data-event={e.id} open={e === events[0]}>
                        <summary>
                          <DayLeaf lang={lang} at={new Date(e.at)} />
                          <span className="mu-row-name" title={e.name || undefined}><b>{e.name || t(lang, 'official.oldEvent')}</b>{e.store && <small>{e.store}</small>}</span>
                          <RecordPips matches={e.matches} />
                          <span className={`off-place${e.rank != null && e.rank <= 3 ? ` top${e.rank}` : ''}`}>
                            {e.rank != null && <>{e.rank <= 3 && <Icon name="trophy" size={14} />}{t(lang, 'official.rank', { rank: e.rank, of: e.of })}</>}
                          </span>
                          <b className="off-rec">{recordText(gameRecord(e.matches))}</b>
                          <Icon name="chevron-down" size={14} />
                        </summary>
                        <div className="off-rounds">
                          {e.matches.map((m) => (
                            <div key={m.id} className="off-match">
                              <span className={`games-score ${gameResult(m)}`} title={t(lang, `games.${gameResult(m)}`)}>{m.won}:{m.lost}</span>
                              <span>{t(lang, 'games.vs', { opp: m.opp || t(lang, 'games.unknown') })}</span>
                              <span className="sub">{m.cut ? 'Top Cut' : t(lang, 'official.round', { n: m.round })}</span>
                            </div>
                          ))}
                        </div>
                      </details>
                    ))}
                  </div>
                ))}
              </section>
            </div>
            <section className="panel off-rivals">
              <h2>{t(lang, 'official.rivals')}</h2>
              {rivals.length === 0 && <p className="sub">{t(lang, 'official.noRivals')}</p>}
              <ul className="mu-list">
                {rivals.map((r) => (
                  <li key={r.key} className="off-rival">
                    <b>{r.key}</b>
                    <span className="sub">{recordText(r)}</span>
                    <b>{pct(r.wr)}</b>
                    <RecordBar r={r} />
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </>
      )}
    </div>
  )
}
