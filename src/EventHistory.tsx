import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { FormChart } from './FormChart'
import { gameRecord, gameResult, recordsBy, recordText } from './games'
import { Glide } from './Glide'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { pct } from './MatchupView'
import { calm } from './motion'
import { allMatches, type OfficialEvent } from './official'
import { DayLeaf, RecordBar, RecordPips } from './RecordMarks'

/** With fewer events the chart says nothing the list does not. */
const CHART_FROM = 3
/** The newest events of the history; the others wait behind "Show all". */
const SHOWN = 6
const RIVALS = 6

/** The official events: a column each beside the opponents met most, below them the history, whose events unfold into
 *  their matches. */
export function EventHistory({ lang, events, span }: { lang: Lang; events: OfficialEvent[]; /** The time they cover. */ span: string }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLElement>(null)
  const rivals = useMemo(() => recordsBy(allMatches(events), (m) => m.opp).filter((r) => r.n > 1).slice(0, RIVALS), [events])
  const shown = all ? events : events.slice(0, SHOWN)
  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const chart = events.length >= CHART_FROM

  /** From a column of the chart to its event in the history, unfolded. */
  function pick(id: string) {
    if (!shown.some((e) => e.id === id)) flushSync(() => setAll(true))
    const row = list.current?.querySelector<HTMLDetailsElement>(`[data-event="${CSS.escape(id)}"]`)
    const head = row?.querySelector('summary')
    if (!row || !head) return
    row.open = true
    head.focus({ preventScroll: true })
    head.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    if (!calm()) head.animate([{ backgroundColor: 'rgb(245 166 35 / .32)' }, { backgroundColor: 'rgb(245 166 35 / 0)' }], { duration: 1600, easing: 'ease-in' })
  }

  const row = (e: OfficialEvent) => (
    <details key={e.id} className="off-event" data-event={e.id}>
      <summary>
        <DayLeaf lang={lang} at={new Date(e.at)} month />
        <span className="mu-row-name" title={e.name || undefined}><b>{e.name || t(lang, 'official.oldEvent')}</b><small>{[new Date(e.at).toLocaleDateString(locale, { weekday: 'short' }), e.store].filter(Boolean).join(' · ')}</small></span>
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
  )

  return (
    <>
      {(chart || rivals.length > 0) && (
        <div className="home-band played">
          {/* Over another span of time the columns grow anew. */}
          {chart && <FormChart key={span} lang={lang} events={events} onPick={pick} />}
          {rivals.length > 0 && <Rivals lang={lang} rivals={rivals} />}
        </div>
      )}
      <section className="panel home-block" ref={list}>
        <h2>
          {t(lang, 'games.history')}
          {events.length > SHOWN && <button type="button" className="link-btn" aria-expanded={all} onClick={() => setAll(!all)}>{t(lang, all ? 'stores.showLess' : 'home.all')}</button>}
        </h2>
        {events.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
        {/* Two columns side by side, the events in turns, so one that unfolds moves nothing beside it. */}
        <div className="off-cols">
          {[0, 1].map((side) => shown.length > side && <Glide key={side} grow>{shown.filter((_, i) => i % 2 === side).map(row)}</Glide>)}
        </div>
      </section>
    </>
  )
}

/** Whom the player met more than once, with the record against each. */
function Rivals({ lang, rivals }: { lang: Lang; rivals: ReturnType<typeof recordsBy> }) {
  return (
    <section className="panel home-block">
      <h2>{t(lang, 'official.rivals')}</h2>
      <Glide as="ul" className={`off-rivals${rivals.length > 3 ? ' two' : ''}`}>
        {rivals.map((r) => (
          <li key={r.key} className="off-rival">
            <b>{r.key}</b>
            <span className="sub">{recordText(r)}</span>
            <b>{pct(r.wr)}</b>
            <RecordBar r={r} />
          </li>
        ))}
      </Glide>
    </section>
  )
}
