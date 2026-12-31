import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { EventSheet } from './eventSheet'
import { gameResult, recordText, type GameRecord } from './games'
import { Glide } from './Glide'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { FEW_GAMES, pct, Thumb, wrClass } from './MatchupView'
import { countdown, eventIcs, readEvent, type Me, type MyEvent } from './myEvents'
import type { PlayerRecord } from './playerRecords'
import { SearchInput } from './SearchInput'
import { localDay } from './soldLog'
import { eventUrl, formatEntryFee, type EventPlayer } from './stores'
import type { Card } from './types'

/** Everybody's records: counted, being counted, not possible without a Riot ID, or the counting failed. */
export type RecordsState = 'ready' | 'busy' | 'noplayer' | 'error'

type Live = Awaited<ReturnType<typeof readEvent>>
type SortBy = 'name' | 'record' | 'legend' | 'own'

/** Draws stay out, like everywhere in the app. */
const winRate = (r: PlayerRecord | null) => (r && r.wins + r.losses ? r.wins / (r.wins + r.losses) : null)
const matches = (r: PlayerRecord | null) => (r ? r.wins + r.losses + r.draws : 0)

/** One event in a big window, from the home page and from Local Events: the facts, what to do with it, and who
 *  plays, with record and last Legend. The list comes live from Riot on every opening. */
export function EventView({ lang, event, me, against, total, legends, records, progress, onSetup, onCount, onSheet, onExport, onFile, onFresh, openLink, onClose }: {
  lang: Lang
  /** what is known before the live answer is there */
  event: MyEvent
  me: Me | null
  /** the user's own record against a player of this name */
  against: (name: string) => GameRecord | undefined
  /** a player's record at all official events, by Riot player id */
  total: (id: string | null) => PlayerRecord | null
  /** Legends by Riot's print id */
  legends: Map<string, Card>
  records: RecordsState
  progress: { done: number; total: number } | null
  /** to where the Riot ID is entered */
  onSetup: () => void
  /** counts the records (again) */
  onCount: () => void
  onSheet?: (e: MyEvent) => void
  /** shares the list as it is shown right now, as a picture and as text */
  onExport: (s: EventSheet) => Promise<void>
  onFile: (name: string, content: string) => void
  onFresh: (e: MyEvent) => void
  openLink: (url: string) => void
  onClose: () => void
}) {
  const [live, setLive] = useState<Live | 'loading' | 'error'>('loading')
  const [asked, setAsked] = useState(0)
  const [q, setQ] = useState('')
  const [legend, setLegend] = useState<string | null>(null)
  const [sort, setSort] = useState<SortBy>('name')
  const [exporting, setExporting] = useState(false)
  const closeButton = useRef<HTMLButtonElement>(null)
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    let alive = true
    setLive((l) => (l === 'error' ? 'loading' : l))
    readEvent(me ?? { id: null, name: '', tag: '' }, event).then(
      (r) => {
        if (!alive) return
        setLive(r)
        // Not on the list any more: the row on the home page says so until the next search drops it.
        if (me) onFresh(r?.mine ?? { ...event, waitlist: null, checkedIn: false })
      },
      () => { if (alive) setLive((l) => (l === 'loading' ? 'error' : l)) },
    )
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per opening and reload, `onFresh` changes `event`
  }, [event.id, asked])

  // Listens once and so before every window that opens on top later: the one key press never closes both.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.leaving)').length <= 1) close.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  useEffect(() => closeButton.current?.focus(), [])

  const got = live === 'loading' || live === 'error' ? null : live
  const info = got?.info
  const mine = got?.mine
  const everybody = got?.players ?? []
  const e = mine ?? event
  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const day = (iso: string | number) => new Date(iso).toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  const url = eventUrl(event.id, lang)

  const lastLegend = (p: EventPlayer) => { const l = total(p.id)?.legend; return l ? legends.get(l) : undefined }
  /** The Legends in the field by what each player played last, most played first. */
  const field = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of everybody) { const c = lastLegend(p); if (c) m.set(c.name, (m.get(c.name) ?? 0) + 1) }
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `total` and `legends` change with the records only
  }, [live, total, legends])

  const words = q.trim().toLowerCase()
  const shown = everybody.filter((p) => (!legend || lastLegend(p)?.name === legend) && (!words || `${p.name}#${p.tag ?? ''}`.toLowerCase().includes(words)))
  /** Few matches say little, so they come after everybody with enough of them. */
  const strength = (p: EventPlayer) => { const r = total(p.id); const wr = winRate(r); return wr == null ? -1 : matches(r) >= FEW_GAMES ? 1 + wr : wr }
  // The list arrives by name, so ties stay by name.
  if (sort === 'record') shown.sort((a, b) => strength(b) - strength(a))
  if (sort === 'legend') shown.sort((a, b) => (lastLegend(a)?.name ?? '\uffff').localeCompare(lastLegend(b)?.name ?? '\uffff'))
  if (sort === 'own') shown.sort((a, b) => (against(b.name)?.n ?? 0) - (against(a.name)?.n ?? 0))
  const signedUp = everybody.filter((p) => p.waitlist == null)
  const checkedIn = signedUp.filter((p) => p.checkedIn).length
  const waiting = everybody.length - signedUp.length
  const withRecord = everybody.filter((p) => total(p.id)).length

  const fact = (label: string, value: ReactNode, small?: ReactNode, warn?: boolean) => (
    <div className={`deck-stat${warn ? ' deck-stat-warn' : ''}`}><span>{label}</span><b>{value}</b>{small && <small>{small}</small>}</div>
  )
  const due = info?.deckListDue ?? null
  const fee = info ? formatEntryFee(info.fee, info.currency, locale) ?? t(lang, 'stores.eventFree') : null

  const share = async () => {
    const wordsOf = (p: EventPlayer) => {
      const r = total(p.id)
      const c = lastLegend(p)
      const wr = winRate(r)
      return {
        name: p.name,
        tag: p.tag,
        record: r ? `${r.wins}–${r.losses}${r.draws ? `–${r.draws}` : ''}` : '',
        rate: r ? pct(wr) : '',
        rating: (matches(r) < FEW_GAMES ? 'few' : wrClass(wr).trim() || 'few') as EventSheet['rows'][number]['rating'],
        ...(c ? { legend: { name: c.name, image: c.image }, day: day(r!.day! * 86400000) } : {}),
        waiting: p.waitlist != null,
        me: !!p.id && p.id === me?.id,
      }
    }
    setExporting(true)
    await onExport({
      title: e.name,
      when: [`${new Date(e.startsAt).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time(e.startsAt)}`, e.store, e.address || e.city].filter(Boolean).join(' · '),
      facts: [
        shown.length < everybody.length ? t(lang, 'ev.someOf', { n: shown.length, of: everybody.length }) : t(lang, 'ev.playersBtn', { n: shown.length }),
        info?.format,
        info?.rounds != null && `${info.rounds} ${t(lang, 'ev.rounds')}${info.topCut ? `, ${t(lang, 'ev.topCut', { n: info.topCut })}` : ''}`,
        due && `${t(lang, 'ev.deckList')} ${t(lang, 'ev.until', { time: `${day(due)} ${time(due)}` })}`,
      ].filter((x): x is string => !!x),
      rows: shown.map(wordsOf),
      asOf: `${day(Date.now())} ${time(new Date().toISOString())}`,
    }).finally(() => setExporting(false))
  }

  /** What the list is doing right now, always in the same place. */
  const status = () => {
    if (live === 'loading') return <p className="ev-status" role="status"><span className="ev-spin" aria-hidden />{t(lang, 'stores.playersLoading')}</p>
    if (live === 'error') return <p className="ev-status warn" role="status">{t(lang, 'stores.playersError')}<button type="button" className="btn small" onClick={() => setAsked((n) => n + 1)}><Icon name="refresh" />{t(lang, 'ev.retry')}</button></p>
    if (!live) return <p className="ev-status warn" role="status">{t(lang, 'myev.gone')}</p>
    if (!everybody.length) return <p className="ev-status" role="status">{t(lang, 'stores.playersNone')}</p>
    if (records === 'noplayer') return <p className="ev-status" role="status">{t(lang, 'records.needPlayer')}<button type="button" className="btn small" onClick={onSetup}>{t(lang, 'ev.setPlayer')}</button></p>
    if (records === 'error') return <p className="ev-status warn" role="status">{t(lang, 'records.failed')}<button type="button" className="btn small" onClick={onCount}><Icon name="refresh" />{t(lang, 'ev.retry')}</button></p>
    if (records === 'busy') {
      return (
        <div className="ev-status" role="status">
          <span className="ev-spin" aria-hidden />
          <span className="grow">
            {progress?.total ? t(lang, 'records.busy', progress) : t(lang, 'records.start')}
            <progress className="off-progress" max={progress?.total || 1} value={progress?.total ? progress.done : undefined} aria-label={t(lang, 'records.start')} />
          </span>
        </div>
      )
    }
    return <p className="ev-status" title={t(lang, 'records.note')}><Icon name="check" size={13} />{t(lang, 'records.ready', { n: withRecord, of: everybody.length })}</p>
  }

  const recordCell = (p: EventPlayer) => {
    const r = total(p.id)
    if (r) {
      const wr = winRate(r)
      return (
        <span className="ev-record" title={t(lang, 'records.title', { w: r.wins, l: r.losses, d: r.draws })}>
          <b>{r.wins}–{r.losses}{r.draws ? `–${r.draws}` : ''}</b>
          <span className={`mu-wr${matches(r) < FEW_GAMES ? ' few' : wrClass(wr)}`}>{pct(wr)}</span>
        </span>
      )
    }
    // Teams have no id of their own.
    return <span className="muted">{records === 'busy' ? t(lang, 'ev.counting') : records === 'ready' && p.id ? t(lang, 'ev.noMatches') : '–'}</span>
  }
  const legendCell = (p: EventPlayer) => {
    const r = total(p.id)
    const c = lastLegend(p)
    if (c) return <span className="ev-legend"><Thumb c={c} /><span>{c.name}<small>{day(r!.day! * 86400000)}</small></span></span>
    return <span className="muted">{r && records !== 'busy' ? t(lang, 'ev.unknown') : '–'}</span>
  }

  const head = (by: SortBy, label: string) => (
    <th scope="col" aria-sort={sort === by ? (by === 'name' || by === 'legend' ? 'ascending' : 'descending') : undefined}>
      <button type="button" className={sort === by ? 'on' : ''} title={t(lang, 'ev.sort')} onClick={() => setSort(by)}>{label}{sort === by && <Icon name="chevron-down" size={12} />}</button>
    </th>
  )

  return (
    <div className="card-lightbox ev-view" role="dialog" aria-modal="true" aria-labelledby="ev-title" onClick={(x) => { if (x.target === x.currentTarget) onClose() }}>
      <div className="panel ds-box ev-box">
        <div className="mu-head">
          <div className="grow">
            <h2 id="ev-title">{e.name}</h2>
            <p className="sub">
              {new Date(e.startsAt).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })}, {time(e.startsAt)} · <b>{countdown(lang, e.startsAt)}</b> · {[e.store, e.address || e.city].filter(Boolean).join(', ')}
            </p>
          </div>
          <button ref={closeButton} type="button" className="btn icon" aria-label={t(lang, 'decks.shareClose')} title={t(lang, 'decks.shareClose')} onClick={onClose}><Icon name="x" /></button>
        </div>

        <div className="ev-body">
          <div className="ev-actions">
            <button type="button" className="btn small" title={t(lang, 'stores.eventOpen')} onClick={() => openLink(url)}><Icon name="external-link" />{t(lang, 'myev.page')}</button>
            <button type="button" className="btn small" onClick={() => openLink(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([e.store, e.address || e.city].filter(Boolean).join(', '))}`)}><Icon name="map-pinned" />{t(lang, 'ev.route')}</button>
            <button type="button" className="btn small" title={t(lang, 'myev.calendarHint')} onClick={() => onFile(`${e.name.slice(0, 100)} ${localDay(new Date(e.startsAt))}.ics`, eventIcs(e, url))}><Icon name="calendar" />{t(lang, 'myev.calendar')}</button>
            {onSheet && <button type="button" className="btn small" title={t(lang, 'sheet.open')} onClick={() => onSheet(e)}><Icon name="file-down" />{t(lang, 'myev.sheet')}</button>}
          </div>

          <div className="ev-facts">
            {got && me && fact(t(lang, 'ev.you'), t(lang, !mine ? 'ev.notIn' : mine.waitlist != null ? 'ev.waiting' : mine.checkedIn ? 'stores.checkedInHint' : 'ev.in'), mine?.waitlist != null ? t(lang, 'myev.wait', { n: mine.waitlist }) : undefined)}
            {fact(t(lang, 'ev.players'), `${got ? signedUp.length : e.registered}${e.capacity ? ` / ${e.capacity}` : ''}`, [checkedIn > 0 && t(lang, 'stores.checkedIn', { n: checkedIn }), waiting > 0 && t(lang, 'stores.waitlist', { n: waiting })].filter(Boolean).join(' · '))}
            {due && fact(t(lang, 'ev.deckList'), t(lang, 'ev.until', { time: `${day(due)} ${time(due)}` }), Date.parse(due) < Date.now() ? t(lang, 'ev.over') : t(lang, 'ev.required'), !!mine && Date.parse(due) > Date.now() && Date.parse(due) < Date.now() + 2 * 86400000)}
            {info?.rounds != null && fact(t(lang, 'ev.rounds'), info.rounds, info.topCut ? t(lang, 'ev.topCut', { n: info.topCut }) : undefined)}
            {info?.format && fact(t(lang, 'ev.format'), info.format, info.team ? '2v2' : undefined)}
            {fee && fact(t(lang, 'ev.fee'), fee)}
          </div>
          {info?.about && <details className="ev-about"><summary><Icon name="chevron-right" size={14} />{t(lang, 'ev.about')}</summary><p>{info.about}</p></details>}

          {status()}

          {field.length > 0 && (
            <div className="ev-field" role="group" aria-label={t(lang, 'ev.field')}>
              <span className="sub">{t(lang, 'ev.field')}</span>
              {field.map(([name, n]) => (
                <button key={name} type="button" className={`chip${legend === name ? ' active' : ''}`} aria-pressed={legend === name} onClick={() => setLegend(legend === name ? null : name)}>{name} <b>{n}</b></button>
              ))}
            </div>
          )}

          {everybody.length > 0 && (
            <>
              <div className="ev-tools">
                {everybody.length > 12 && <SearchInput lang={lang} wrapClassName="grow" value={q} onChange={setQ} placeholder={t(lang, 'ev.search')} aria-label={t(lang, 'ev.search')} />}
                <button type="button" className="btn primary" disabled={exporting || !shown.length || records === 'busy'} title={t(lang, records === 'busy' ? 'ev.exportLater' : 'ev.exportHint')} onClick={() => void share()}>
                  <Icon name="image-down" />{t(lang, exporting ? 'ev.exporting' : 'ev.export')}
                </button>
              </div>
              <table className="ev-table">
                <thead><tr>{head('name', t(lang, 'ev.player'))}{head('record', t(lang, 'ev.record'))}{head('legend', t(lang, 'ev.lastLegend'))}{me && head('own', t(lang, 'ev.against'))}</tr></thead>
                <Glide as="tbody">
                  {shown.map((p) => {
                    const own = against(p.name)
                    const isMe = !!p.id && p.id === me?.id
                    return (
                      <tr key={`${p.id ?? ''}${p.name}`} className={isMe ? 'me' : undefined}>
                        <td>
                          <b>{p.name}</b>{p.tag && <span className="muted">#{p.tag}</span>}
                          {isMe && <span className="mu-tag">{t(lang, 'myev.you')}</span>}
                          {p.checkedIn && <span className="mu-tag in-deck" title={t(lang, 'stores.checkedInHint')}><Icon name="check" size={11} /></span>}
                          {p.waitlist != null && <span className="mu-tag">{t(lang, 'ev.waiting')}</span>}
                        </td>
                        <td>{recordCell(p)}</td>
                        <td>{legendCell(p)}</td>
                        {me && <td>{own ? <span className={`games-score ev-own ${gameResult({ won: own.wins, lost: own.losses })}`} title={t(lang, 'myev.record', { name: p.name, w: own.wins, l: own.losses, d: own.draws })}>{recordText(own)}</span> : <span className="muted">–</span>}</td>}
                      </tr>
                    )
                  })}
                </Glide>
              </table>
              {!shown.length && <p className="empty">{t(lang, 'ev.nobody')}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
