import { useEffect, useMemo, useState } from 'react'
import { Ambient } from './Ambient'
import { cardThumb, layeredArtBackground } from './cardImages'
import { t, type Lang } from './i18n'
import { Icon, type IconName } from './Icon'
import { daysUntil, headlines, loadRoadmap, setOf, upcoming, type RoadmapFile, type RoadmapItem, type RoadmapKind } from './roadmap'
import { setFaces } from './SetsView'
import { localDay } from './soldLog'
import type { Card } from './types'

const KIND_ICON: Record<RoadmapKind, IconName> = {
  release: 'package',
  prerift: 'deck',
  skirmish: 'swords',
  regional: 'trophy',
  continental: 'globe',
  showdown: 'zap',
  convention: 'users',
}

/** "in 22 days", "tomorrow", "today", or that it is running. */
export function whenText(lang: Lang, i: RoadmapItem, today: string) {
  const n = daysUntil(i, today)
  if (n === 0) return t(lang, i.from < today ? 'roadmap.running' : 'roadmap.today')
  return t(lang, n === 1 ? 'roadmap.tomorrow' : 'roadmap.inDays', { n })
}

/** "Dates" view of the Stores tab: Riot's official dates still ahead. On top what comes next, in the colours of its set,
 *  below everything by month. */
export function RoadmapView({ lang, cards, sets, openLink }: { lang: Lang; cards: Card[]; sets: Record<string, string>; openLink: (url: string) => void }) {
  const [file, setFile] = useState<RoadmapFile | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let alive = true
    loadRoadmap().then((f) => {
      if (!alive) return
      setFile(f)
      setFailed(!f)
    })
    return () => { alive = false }
  }, [])

  const locale = lang === 'de' ? 'de-DE' : 'en-GB'
  const today = localDay()
  const months = useMemo(() => {
    const out = new Map<string, RoadmapItem[]>()
    for (const i of upcoming(file?.items ?? [], today)) out.set(i.from.slice(0, 7), [...(out.get(i.from.slice(0, 7)) || []), i])
    return [...out]
  }, [file, today])
  // Two dates of one set get two different faces.
  const top = useMemo(() => {
    const used: Record<string, number> = {}
    return headlines(file?.items ?? [], today).map(({ why, item }) => {
      const set = setOf(item, sets)
      const faces = set ? setFaces(cards, set) : []
      const n = set ? (used[set] = (used[set] ?? -1) + 1) : 0
      return { why, item, art: faces[n % (faces.length || 1)] as Card | undefined }
    })
  }, [file, today, cards, sets])
  const countries = useMemo(() => new Intl.DisplayNames([locale], { type: 'region' }), [locale])
  const noon = (d: string) => new Date(`${d}T12:00:00`)
  const day = (d: string, opts: Intl.DateTimeFormatOptions) => noon(d).toLocaleDateString(locale, opts)
  const range = (i: RoadmapItem, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, opts).formatRange(noon(i.from), noon(i.to ?? i.from))
  /** The days on the leaf: "29", "22–28", and with the month when it ends in another one: "28–1 Nov". */
  const days = (i: RoadmapItem) => {
    const from = String(noon(i.from).getDate())
    if (!i.to || i.to === i.from) return from
    return `${from}–${i.to.slice(0, 7) === i.from.slice(0, 7) ? noon(i.to).getDate() : day(i.to, { day: 'numeric', month: 'short' })}`
  }
  const weekdays = (i: RoadmapItem) => [i.from, i.to].filter((d, n) => d && !(n && d === i.from)).map((d) => day(d!, { weekday: 'short' })).join(' – ')
  const place = (i: RoadmapItem) => [i.city, i.country ? countries.of(i.country) : ''].filter(Boolean).join(', ')
  const flag = (i: RoadmapItem) => i.country === 'DE' && <img className="rm-flag" src="flags/de.svg" alt="" />

  return (
    <div className="rules-page roadmap-page">
      <h2 className="section-title">{t(lang, 'roadmap.title')}</h2>
      <p className="help">{t(lang, 'roadmap.help')}</p>
      {!file ? (
        <div className="panel empty">{t(lang, failed ? 'roadmap.failed' : 'roadmap.loading')}</div>
      ) : months.length === 0 ? (
        <div className="panel empty">{t(lang, 'roadmap.empty')}</div>
      ) : (
        <>
          <div className="rm-top">
            {top.map(({ why, item, art }) => {
              const n = daysUntil(item, today)
              return (
                <section key={why} className="panel rm-hero">
                  {art
                    ? <><Ambient src={cardThumb(art)} /><span className="rm-art" aria-hidden style={{ backgroundImage: layeredArtBackground(art) }} /></>
                    : <span className="rm-mark" aria-hidden><Icon name={KIND_ICON[item.kind]} size={150} /></span>}
                  <h3>{t(lang, `roadmap.top.${why}`)}</h3>
                  <p className="rm-count">{n > 1 ? <><b>{n}</b> {t(lang, 'roadmap.days')}</> : <b>{whenText(lang, item, today)}</b>}</p>
                  <div>
                    <b>{item.name}</b>
                    <span>{t(lang, `roadmap.kind.${item.kind}`)} · {range(item, { day: 'numeric', month: 'long' })}</span>
                    {place(item) && <span>{flag(item)}{place(item)}</span>}
                  </div>
                </section>
              )
            })}
          </div>
          {months.map(([month, items]) => (
            <section key={month} className="rm-month">
              <h3>{day(`${month}-15`, { month: 'long' })}<small>{month.slice(0, 4)}</small></h3>
              <div className="panel">
                {items.map((i) => {
                  // Release and Pre-Rift always mean product in stores; other events only when Riot announced it.
                  const buy = i.buy ? t(lang, 'roadmap.buyAt', { what: i.buy }) : i.kind === 'release' || i.kind === 'prerift' ? t(lang, `roadmap.buy.${i.kind}`) : null
                  return (
                    <div key={`${i.kind}-${i.name}-${i.from}`} className={`rm-row rm-${i.kind}${i.country === 'DE' ? ' rm-home' : ''}`}>
                      <span className="rec-day"><small>{weekdays(i)}</small><b>{days(i)}</b></span>
                      <span className="rm-kind"><Icon name={KIND_ICON[i.kind]} size={18} /></span>
                      <span className="rm-name">
                        <b>{i.name}</b>
                        <small><em>{t(lang, `roadmap.kind.${i.kind}`)}</em>{flag(i)}{place(i) || buy}</small>
                        {place(i) && buy && <small>{buy}</small>}
                      </span>
                      <span className="rm-when">{whenText(lang, i, today)}</span>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </>
      )}
      {file && (
        <p className="rules-meta muted">
          {t(lang, 'roadmap.updated', { date: day(file.updatedAt, { day: '2-digit', month: '2-digit', year: 'numeric' }) })}
          <button type="button" className="link-btn" onClick={() => openLink(file.source)}>
            <Icon name="external-link" size={13} />{t(lang, 'roadmap.source')}
          </button>
        </p>
      )}
    </div>
  )
}
