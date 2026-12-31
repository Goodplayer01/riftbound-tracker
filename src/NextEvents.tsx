import { useEffect, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { DAYS_AHEAD, countdown, isOver, riotKey, type MyEvent, type MyEventsFile, type MyEventsState } from './myEvents'
import type { OfficialPlayer } from './official'
import { DayLeaf } from './RecordMarks'
import { EVENT_SEARCH_MAX_KM } from './stores'

/** More events than this wait behind a button. */
const SHOWN = 3

/** On the home page: the next events the user is signed up for, the very next one with everything about it, each opens in
 *  its own window. While there are none the block says why. */
export function NextEvents({ lang, player, home, file, state, onSetup, onRefresh, onOpen, onSheet }: {
  lang: Lang
  player: OfficialPlayer
  /** home place of the event search, empty while there is none */
  home: string
  file: MyEventsFile | null
  state: MyEventsState
  /** to where the home place is entered */
  onSetup: () => void
  onRefresh: () => void
  /** opens the event's window */
  onOpen: (e: MyEvent) => void
  /** opens the tournament deck list for this event, missing while there is no deck */
  onSheet?: (e: MyEvent) => void
}) {
  const [all, setAll] = useState(false)
  const [now, setNow] = useState(Date.now)
  // Keeps the countdown right past midnight and drops events that are over.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60000)
    return () => window.clearInterval(timer)
  }, [])

  const block = (body: ReactNode, reload?: ReactNode) => <section className="panel home-block"><h2>{t(lang, 'myev.title')}{reload}</h2>{body}</section>
  const quiet = (text: string, action?: string, onAction?: () => void) => block(
    <p className="home-empty" role="status">{text}{action && <button type="button" className="btn small" onClick={onAction}>{action}</button>}</p>,
  )
  if (!home) return quiet(t(lang, 'myev.needHome'), t(lang, 'myev.setHome'), onSetup)

  // Found for another Riot ID: somebody else's events.
  const mine = file?.who === riotKey(player) ? file : null
  const events = (mine?.items ?? []).filter((e) => !isOver(e, now))
  const noPlace = t(lang, 'myev.noPlace', { place: home })
  if (!mine || !events.length) {
    if (state === 'noplace') return quiet(noPlace, t(lang, 'myev.changePlace'), onSetup)
    if (state === 'error') return quiet(t(lang, 'myev.failed'), t(lang, 'official.refresh'), onRefresh)
    if (state === 'busy' || !mine?.at || mine.home !== home) return quiet(t(lang, 'myev.searching'))
    return quiet(t(lang, 'myev.none'), t(lang, 'official.refresh'), onRefresh)
  }

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const asOf = mine.at ? t(lang, 'official.asOf', { time: new Date(mine.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }) : ''
  const when = (e: MyEvent) => {
    const at = new Date(e.startsAt)
    return `${at.toLocaleDateString(locale, { weekday: 'short' })} ${at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}`
  }
  const where = (e: MyEvent) => (e.store.includes(e.city) ? e.store : [e.store, e.city].filter(Boolean).join(', '))
  const [first, ...others] = all ? events : events.slice(0, SHOWN)
  return block(
    <>
      <button type="button" className="mover-row home-row nx-row" title={t(lang, 'ev.openHint')} onClick={() => onOpen(first)}>
        <DayLeaf lang={lang} at={new Date(first.startsAt)} month />
        <span className="mover-name">
          <b>{first.name}</b>
          <span className="sub">{when(first)} · {where(first)}</span>
          <span className="nx-tags">
            <span className="mu-tag trick">{countdown(lang, first.startsAt, now)}</span>
            <span className="mu-tag" title={first.capacity ? t(lang, 'myev.places', { n: first.registered, of: first.capacity }) : t(lang, 'stores.playersCount', { n: first.registered })}><Icon name="users" size={12} />{first.registered}{first.capacity ? ` / ${first.capacity}` : ''}</span>
            {first.waitlist != null && <span className="mu-tag">{t(lang, 'myev.wait', { n: first.waitlist })}</span>}
            {first.checkedIn && <span className="mu-tag"><Icon name="check" size={11} />{t(lang, 'stores.checkedInHint')}</span>}
          </span>
        </span>
      </button>
      <div className="nx-actions">
        <button type="button" className="btn small" title={t(lang, 'ev.openHint')} onClick={() => onOpen(first)}><Icon name="users" />{t(lang, 'ev.open')}</button>
        {onSheet && <button type="button" className="btn small" title={t(lang, 'sheet.open')} onClick={() => onSheet(first)}><Icon name="file-down" />{t(lang, 'myev.sheet')}</button>}
      </div>
      {others.map((e) => (
        <button key={e.id} type="button" className="mover-row home-row nx-row later" title={t(lang, 'ev.openHint')} onClick={() => onOpen(e)}>
          <DayLeaf lang={lang} at={new Date(e.startsAt)} month />
          <span className="mover-name">
            <span className="nx-title"><b>{e.name}</b><span className="sub">{countdown(lang, e.startsAt, now)}</span></span>
            <span className="sub">{e.waitlist != null && <em>{t(lang, 'myev.wait', { n: e.waitlist })} · </em>}{when(e)} · {where(e)}</span>
          </span>
        </button>
      ))}
      {events.length > SHOWN && (
        <button type="button" className="store-stock-more" aria-expanded={all} onClick={() => setAll(!all)}>
          <Icon name={all ? 'chevron-up' : 'chevron-down'} size={13} />
          {t(lang, all ? 'stores.showLess' : 'home.all')}
        </button>
      )}
      {(state === 'noplace' || state === 'error') && (
        <p className="sub nx-line" role="status">
          {state === 'error' ? `${t(lang, 'myev.offline')} ${asOf}` : <>{noPlace}<button type="button" className="link-btn" onClick={onSetup}>{t(lang, 'myev.changePlace')}</button></>}
        </p>
      )}
    </>,
    <button type="button" className="link-btn" disabled={state === 'busy'} title={`${t(lang, 'myev.scope', { days: DAYS_AHEAD, km: EVENT_SEARCH_MAX_KM, place: home })} ${asOf}`} onClick={onRefresh}>
      {t(lang, state === 'busy' ? 'myev.busy' : 'official.refresh')}
    </button>,
  )
}
