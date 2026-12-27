import { useEffect, useState } from 'react'
import { gameResult, type GameRecord } from './games'
import { recordText } from './GamesView'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { DAYS_AHEAD, countdown, eventIcs, isOver, readEvent, riotKey, type Me, type MyEvent, type MyEventsFile, type MyEventsState } from './myEvents'
import type { OfficialPlayer } from './official'
import type { PlayerRecord } from './playerRecords'
import { localDay } from './soldLog'
import { EVENT_SEARCH_MAX_KM, eventUrl, type EventPlayer } from './stores'

/** More events than this wait behind a button. */
const SHOWN = 3

/** The user's own record against a player, next to the name in a player list. */
export function OwnRecord({ lang, name, record: r }: { lang: Lang; name: string; record?: GameRecord }) {
  return r ? (
    <span className={`games-score nx-record ${gameResult({ won: r.wins, lost: r.losses })}`} title={t(lang, 'myev.record', { name, w: r.wins, l: r.losses, d: r.draws })}>
      {recordText(r)}
    </span>
  ) : null
}

/** A player's record at all official events in Germany and the Legend they played last, quiet beside the name. */
export function TotalRecord({ lang, record: r, legends, short }: { lang: Lang; record: PlayerRecord | null; legends: Map<string, string>; short?: boolean }) {
  if (!r) return null
  const legend = r.legend && legends.get(r.legend)
  const last = legend && t(lang, 'records.last', { legend, day: new Date(r.day! * 86400000).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }) })
  return (
    <span className="event-player-total" title={[t(lang, 'records.title', { w: r.wins, l: r.losses, d: r.draws }), last].filter(Boolean).join(' · ')}>
      {r.wins}–{r.losses}{r.draws ? `–${r.draws}` : ''}{!short && legend ? ` · ${legend}` : ''}
    </span>
  )
}

type Live = Awaited<ReturnType<typeof readEvent>>
/** Answers of the last minute, so opening and closing a row does not ask Riot every time. */
const recent = new Map<string, { at: number; answer: Promise<Live> }>()

function liveEvent(me: Me, e: MyEvent) {
  const key = `${riotKey(me)} ${e.id}`
  const kept = recent.get(key)
  if (kept && Date.now() - kept.at < 60000) return kept.answer
  const answer = readEvent(me, e)
  recent.set(key, { at: Date.now(), answer })
  answer.catch(() => recent.delete(key))
  return answer
}

/** An opened event: what to do with it, and who else comes, live. */
function EventDetails({ lang, e, me, at, against, total, legends, onFresh, onSheet, onFile, openLink }: {
  lang: Lang
  e: MyEvent
  me: Me
  /** time of the last search: a newer one loads the list again */
  at: number
  against: (name: string) => GameRecord | undefined
  total: (id: string | null) => PlayerRecord | null
  legends: Map<string, string>
  onFresh: (e: MyEvent) => void
  onSheet?: (e: MyEvent) => void
  onFile: (name: string, content: string) => void
  openLink: (url: string) => void
}) {
  const [live, setLive] = useState<Live | 'loading' | 'error'>('loading')
  useEffect(() => {
    let alive = true
    liveEvent(me, e).then(
      // Not on the list any more: the row says so until the next search drops it.
      (r) => { if (alive) { setLive(r); onFresh(r?.mine ?? { ...e, waitlist: null, checkedIn: false }) } },
      () => { if (alive) setLive((l) => (l === 'loading' ? 'error' : l)) },
    )
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening and search, `onFresh` changes `e`
  }, [e.id, at])

  const url = eventUrl(e.id, lang)
  const person = (p: EventPlayer, i: number) => (
    <li key={`${p.id ?? ''}${p.name}`} title={p.tag ? `${p.name}#${p.tag}` : p.name}>
      {p.waitlist != null && <small>{i + 1}.</small>}
      <span className="nx-name">{p.name}</span>
      {p.id && p.id === me.id && <small>{t(lang, 'myev.you')}</small>}
      {p.checkedIn && <span className="event-player-in" title={t(lang, 'stores.checkedInHint')}><Icon name="check" size={12} /></span>}
      <TotalRecord lang={lang} record={total(p.id)} legends={legends} short />
      <OwnRecord lang={lang} name={p.name} record={against(p.name)} />
    </li>
  )
  const everybody = () => {
    if (live === 'loading' || live === 'error') {
      // As high as the list will be, so nothing below jumps when it arrives.
      return <p className="sub" style={live === 'loading' ? { minHeight: Math.min(232, 23 + Math.ceil(e.registered / 2) * 22) } : undefined}>{t(lang, live === 'error' ? 'stores.playersError' : 'stores.playersLoading')}</p>
    }
    if (!live) return <p className="sub">{t(lang, 'myev.gone')}</p>
    // People already met come first, the rest by name.
    const signedUp = live.players.filter((p) => p.waitlist == null).sort((a, b) => (against(b.name)?.n ?? 0) - (against(a.name)?.n ?? 0))
    const waiting = live.players.filter((p) => p.waitlist != null)
    const checkedIn = signedUp.filter((p) => p.checkedIn).length
    return (
      <>
        {!live.mine && <p className="sub">{t(lang, 'myev.left')}</p>}
        <div className="nx-people">
          <h3>{t(lang, 'stores.playersCount', { n: signedUp.length })}{checkedIn > 0 && ` · ${t(lang, 'stores.checkedIn', { n: checkedIn })}`}</h3>
          <ul>{signedUp.map(person)}</ul>
          {waiting.length > 0 && <><h3>{t(lang, 'stores.waitlist', { n: waiting.length })}</h3><ol>{waiting.map(person)}</ol></>}
        </div>
      </>
    )
  }

  return (
    <div className="nx-more">
      <div className="nx-actions">
        <button type="button" className="btn small" title={t(lang, 'stores.eventOpen')} onClick={() => openLink(url)}><Icon name="external-link" />{t(lang, 'myev.page')}</button>
        <button type="button" className="btn small" title={t(lang, 'myev.calendarHint')} onClick={() => onFile(`${e.name.slice(0, 100)} ${localDay(new Date(e.startsAt))}.ics`, eventIcs(e, url))}><Icon name="calendar" />{t(lang, 'myev.calendar')}</button>
        {onSheet && <button type="button" className="btn small" title={t(lang, 'sheet.open')} onClick={() => onSheet(e)}><Icon name="file-down" />{t(lang, 'myev.sheet')}</button>}
      </div>
      {everybody()}
    </div>
  )
}

/** Top of the Overview's last column: the next events the user is signed up for, each opens to who else comes. One
 *  quiet line while there is nothing to show, nothing at all without a Riot ID and a place. */
export function NextEvents({ lang, player, home, file, state, against, total, legends, onSetup, onRefresh, onFresh, onSheet, onFile, openLink }: {
  lang: Lang
  player: OfficialPlayer | null
  /** home place of the event search, empty while there is none */
  home: string
  file: MyEventsFile | null
  state: MyEventsState
  /** the user's record against a player of this name, from the official matches */
  against: (name: string) => GameRecord | undefined
  /** a player's record at all official events, by Riot player id */
  total: (id: string | null) => PlayerRecord | null
  /** Legend names by Riot's print id */
  legends: Map<string, string>
  /** to where the Riot ID or the home place is entered */
  onSetup: (what: 'player' | 'home') => void
  onRefresh: () => void
  /** an opened event as it is right now */
  onFresh: (e: MyEvent) => void
  /** opens the tournament deck list for this event, missing while there is no deck */
  onSheet?: (e: MyEvent) => void
  /** saves a file */
  onFile: (name: string, content: string) => void
  openLink: (url: string) => void
}) {
  const [open, setOpen] = useState<string | null>(null)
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
  const refresh = () => { recent.clear(); onRefresh() }
  if (!mine || !events.length) {
    if (noPlace) return noPlace
    if (state === 'error') return line(t(lang, 'myev.failed'), t(lang, 'official.refresh'), refresh)
    if (state === 'busy' || !mine?.at || mine.home !== home) return line(t(lang, 'myev.searching'))
    return line(t(lang, 'myev.none'), t(lang, 'official.refresh'), refresh)
  }

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const asOf = mine.at ? t(lang, 'official.asOf', { time: new Date(mine.at).toLocaleString(locale, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) }) : ''
  return (
    <section className="panel home-block">
      <h2>
        {t(lang, 'myev.title')}
        <button type="button" className="link-btn" disabled={state === 'busy'} title={`${t(lang, 'myev.scope', { days: DAYS_AHEAD, km: EVENT_SEARCH_MAX_KM, place: home })} ${asOf}`} onClick={refresh}>
          {t(lang, state === 'busy' ? 'myev.busy' : 'official.refresh')}
        </button>
      </h2>
      {(all ? events : events.slice(0, SHOWN)).map((e) => {
        const at = new Date(e.startsAt)
        const isOpen = open === e.id
        return (
          <div key={e.id} className={`nx-event${isOpen ? ' open' : ''}`}>
            <button type="button" className="mover-row home-row nx-row" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : e.id)}>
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
            {isOpen && <EventDetails lang={lang} e={e} me={{ id: mine.player ?? null, ...player }} at={mine.at} against={against} total={total} legends={legends} onFresh={onFresh} onSheet={onSheet} onFile={onFile} openLink={openLink} />}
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
