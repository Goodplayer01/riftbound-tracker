import { useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { FormChart } from './FormChart'
import { gameRecord, gameResult, recordsBy, recordText } from './games'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { pct } from './MatchupView'
import { calm } from './motion'
import { allMatches, type OfficialEvent } from './official'
import { DayLeaf, RecordBar, RecordPips } from './RecordMarks'
import { localDay } from './soldLog'

/** With fewer events the chart says nothing the list does not. */
const CHART_FROM = 3
/** The newest events of the history; the others wait behind "Show all". */
const SHOWN = 6
const RIVALS = 6

/** The official events: a column each, and below them the history by month, whose events unfold into their matches. */
export function EventHistory({ lang, events }: { lang: Lang; events: OfficialEvent[] }) {
  const [all, setAll] = useState(false)
  const list = useRef<HTMLElement>(null)
  const months = useMemo(() => {
    const m = new Map<string, OfficialEvent[]>()
    for (const e of events) {
      const key = localDay(new Date(e.at)).slice(0, 7)
      m.set(key, [...(m.get(key) ?? []), e])
    }
    return [...m]
  }, [events])
  const inView = new Set(all ? events : events.slice(0, SHOWN))
  const locale = lang === 'de' ? 'de-DE' : 'en-GB'

  /** From a column of the chart to its event in the history, unfolded. */
  function pick(id: string) {
    if (![...inView].some((e) => e.id === id)) flushSync(() => setAll(true))
    const row = list.current?.querySelector<HTMLDetailsElement>(`[data-event="${CSS.escape(id)}"]`)
    const head = row?.querySelector('summary')
    if (!row || !head) return
    row.open = true
    head.focus({ preventScroll: true })
    head.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' })
    if (!calm()) head.animate([{ backgroundColor: 'rgb(245 166 35 / .32)' }, { backgroundColor: 'rgb(245 166 35 / 0)' }], { duration: 1600, easing: 'ease-in' })
  }

  return (
    <>
      {events.length >= CHART_FROM && <FormChart lang={lang} events={events} onPick={pick} />}
      <section className="panel home-block" ref={list}>
        <h2>
          {t(lang, 'games.history')}
          {events.length > SHOWN && <button type="button" className="link-btn" aria-expanded={all} onClick={() => setAll(!all)}>{t(lang, all ? 'stores.showLess' : 'home.all')}</button>}
        </h2>
        {events.length === 0 && <p className="sub">{t(lang, 'games.noneShown')}</p>}
        {months.map(([month, own]) => own.some((e) => inView.has(e)) && (
          <div key={month} className="rec-month">
            <h3>{new Date(`${month}-15T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' })}<small>{recordText(gameRecord(own.flatMap((e) => e.matches)))}</small></h3>
            {own.filter((e) => inView.has(e)).map((e) => (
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
    </>
  )
}

/** Whom the player met more than once, with the record against each. */
export function Rivals({ lang, events }: { lang: Lang; events: OfficialEvent[] }) {
  const rivals = useMemo(() => recordsBy(allMatches(events), (m) => m.opp).filter((r) => r.n > 1).slice(0, RIVALS), [events])
  if (!rivals.length) return null
  return (
    <section className="panel home-block">
      <h2>{t(lang, 'official.rivals')}</h2>
      <ul className="off-rivals">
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
  )
}
