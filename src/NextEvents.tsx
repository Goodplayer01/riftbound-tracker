import { useEffect, useState } from 'react'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { DAYS_AHEAD, countdown, isOver, riotKey, type MyEvent, type MyEventsFile, type MyEventsState } from './myEvents'
import type { OfficialPlayer } from './official'
import { EVENT_SEARCH_MAX_KM } from './stores'

/** More events than this wait behind a button. */
const SHOWN = 3

/** Top of the Overview's last column: the next events the user is signed up for, each opens in its own window. One
 *  quiet line while there is nothing to show, nothing at all without a Riot ID and a place. */
export function NextEvents({ lang, player, home, file, state, onSetup, onRefresh, onOpen, onSheet }: {
  lang: Lang
  player: OfficialPlayer | null
  /** home place of the event search, empty while there is none */
  home: string
  file: MyEventsFile | null
  state: MyEventsState
  /** to where the Riot ID or the home place is entered */
  onSetup: (what: 'player' | 'home') => void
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

  const line = (text: string, action?: string, onAction?: () => void, hint?: string) => (
    <p className="sub nx-line" role="status">{text}{action && <button type="button" className="link-btn" title={hint} onClick={onAction}>{action}</button>}</p>
  )
  if (!player) return home ? line(t(lang, 'myev.needPlayer'), t(lang, 'myev.setPlayer'), () => onSetup('player')) : null
  if (!home) return line(t(lang, 'myev.needHome'), t(lang, 'myev.setHome'), () => onSetup('home'), t(lang, 'myev.homeHint'))

  // Found for another Riot ID: somebody else's events.
  const mine = file?.who === riotKey(player) ? file : null
  const events = (mine?.items ?? []).filter((e) => !isOver(e, now))
  const noPlace = state === 'noplace' && line(t(lang, 'myev.noPlace', { place: home }), t(lang, 'myev.changePlace'), () => onSetup('home'), t(lang, 'myev.homeHint'))
  if (!mine || !events.length) {
    if (noPlace) return noPlace
    if (state === 'error') return line(t(lang, 'myev.failed'), t(lang, 'official.refresh'), onRefresh)
    if (state === 'busy' || !mine?.at || mine.home !== home) return line(t(lang, 'myev.searching'))
    return line(t(lang, 'myev.none'), t(lang, 'official.refresh'), onRefresh)
  }

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const asOf = mine.at ? t(lang, 'official.asOf', { time: new Date(mine.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }) : ''
  return (
    <section className="panel home-block">
      <h2>
        {t(lang, 'myev.title')}
        <button type="button" className="link-btn" disabled={state === 'busy'} title={`${t(lang, 'myev.scope', { days: DAYS_AHEAD, km: EVENT_SEARCH_MAX_KM, place: home })} ${asOf}`} onClick={onRefresh}>
          {t(lang, state === 'busy' ? 'myev.busy' : 'official.refresh')}
        </button>
      </h2>
      {(all ? events : events.slice(0, SHOWN)).map((e) => {
        const at = new Date(e.startsAt)
        return (
          <div key={e.id} className="nx-event">
            <button type="button" className="mover-row home-row nx-row" title={t(lang, 'ev.openHint')} onClick={() => onOpen(e)}>
              <span className="nx-date">
                <b>{at.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })}</b>
                <span className="sub">{at.toLocaleDateString(locale, { weekday: 'short' })} {at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}</span>
              </span>
              <span className="mover-name">
                <b>{e.name}</b>
                <span className="sub">{e.store.includes(e.city) ? e.store : [e.store, e.city].filter(Boolean).join(', ')}</span>
                {e.waitlist != null && <span className="mu-tag">{t(lang, 'myev.wait', { n: e.waitlist })}</span>}
                {e.checkedIn && <span className="mu-tag"><Icon name="check" size={11} />{t(lang, 'stores.checkedInHint')}</span>}
              </span>
              <span className="mover-price">
                <b>{countdown(lang, e.startsAt, now)}</b>
                <span className="sub" title={e.capacity ? t(lang, 'myev.places', { n: e.registered, of: e.capacity }) : t(lang, 'stores.playersCount', { n: e.registered })}><Icon name="users" size={12} />{e.registered}{e.capacity ? ` / ${e.capacity}` : ''}</span>
              </span>
              <Icon name="chevron-right" size={14} />
            </button>
            <div className="nx-actions">
              <button type="button" className="btn small" title={t(lang, 'ev.openHint')} onClick={() => onOpen(e)}><Icon name="users" />{t(lang, 'ev.open')}</button>
              {onSheet && <button type="button" className="btn small ghost" title={t(lang, 'sheet.open')} onClick={() => onSheet(e)}><Icon name="file-down" />{t(lang, 'myev.sheet')}</button>}
            </div>
          </div>
        )
      })}
      {events.length > SHOWN && (
        <button type="button" className="store-stock-more" aria-expanded={all} onClick={() => setAll(!all)}>
          <Icon name={all ? 'chevron-up' : 'chevron-down'} size={13} />
          {t(lang, all ? 'stores.showLess' : 'home.all')}
        </button>
      )}
      {noPlace || (state === 'error' && line(`${t(lang, 'myev.offline')} ${asOf}`))}
    </section>
  )
}
