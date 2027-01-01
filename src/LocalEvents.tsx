import { memo, useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import { Glide } from './Glide'
import { Icon, type IconName } from './Icon'
import { eventWord, storeWord, t, type Lang } from './i18n'
import { canFly, RollingSum } from './motion'
import type { MyEvent } from './myEvents'
import { DayLeaf } from './RecordMarks'
import { SearchInput } from './SearchInput'
import { StoresMap } from './StoresMap'
import {
  EventSearchError,
  STORE_LOCATOR_URL,
  STORE_RADIUS_KM_DEFAULT,
  STORE_RADIUS_KM_MAX,
  STORE_RADIUS_KM_MIN,
  clampStoreRadiusKm,
  eventKindMatches,
  formatEntryFee,
  geocodeQuery,
  inEventWindow,
  mapsUrl,
  nearestFirst,
  searchStoresInGermany,
  searchStoresNear,
  websiteUrl,
  type EventKind,
  type EventWhen,
  type GeoPoint,
  type StoreEvent,
  type StoreHit,
} from './stores'

/** What the user looks for and what was found. It lives in App, so a search goes on and its stores are still there
 *  after a visit to another tab. */
export type LocalSearch = {
  query: string
  km: number
  germany: boolean
  when: EventWhen
  kind: EventKind
  /** The place the list is about, with the words it was looked up by. */
  spot: (GeoPoint & { query: string }) | null
  busy: boolean
  /** Why the newest search failed: nobody knows the place, its search or Riot's did not answer. */
  trouble: { why: 'place' | 'map' | 'riot'; query: string; error: string } | null
  /** `all`: every event is in. Until then the map shows what there is and the list waits. */
  found: { hits: StoreHit[]; km: number; germany: boolean; truncated: boolean; all: boolean } | null
}

/** Only the newest search may say what it found. */
let newest = 0

/** Nothing looked for yet. What is still running counts for nothing. */
export function newSearch(home: string): LocalSearch {
  newest++
  return { query: home, km: STORE_RADIUS_KM_DEFAULT, germany: false, when: 'all', kind: 'all', spot: null, busy: false, trouble: null, found: null }
}

/** NEXUS_NIGHT -> Nexus Night. */
const kindName = (type: string | null) => (type || '').toLowerCase().split('_').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
/** "Berlin, Deutschland" -> "Berlin", "10115, Mitte, Berlin" -> "10115 Mitte". */
function shortPlace(label: string) {
  const [a, b] = label.split(', ')
  return /^\d+$/.test(a) && b ? `${a} ${b}` : a
}
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
const localeOf = (lang: Lang) => (lang === 'de' ? 'de-DE' : 'en-GB')
/** The first few events, or all when only one more would be left out. */
const few = (events: StoreEvent[], n: number) => (events.length <= n + 1 ? events : events.slice(0, n))
/** Rows of a store before "more events". */
const PREVIEW = 3
/** Cards in the list at first, and how many join them whenever its end comes near: all of Germany has hundreds. */
const CARDS = 24
/** What the next bigger radius is, where nobody plays. */
const STEPS = [25, 50, 100, 160, STORE_RADIUS_KM_MAX]

/** One of a few. */
function Seg<T extends string>({ label, value, of, onPick }: { label: string; value: T; of: readonly (readonly [T, string, string?])[]; onPick: (v: T) => void }) {
  return (
    <div className="hand-seg" role="group" aria-label={label}>
      {of.map(([v, text, title]) => (
        <button key={v} type="button" className={v === value ? 'active' : ''} aria-pressed={v === value} title={title} onClick={() => onPick(v)}>{text}</button>
      ))}
    </div>
  )
}

/** One store with its next events; each of them opens in its own window. */
const StoreCard = memo(function StoreCard({ lang, h, lit, onPoint, onOpen, openLink }: {
  lang: Lang
  h: StoreHit
  /** Its pin is under the pointer. */
  lit: boolean
  onPoint: (id: string | null) => void
  onOpen: (h: StoreHit, ev: StoreEvent) => void
  openLink: (url: string) => void
}) {
  const [open, setOpen] = useState(false)
  const locale = localeOf(lang)
  const rest = h.events.length - few(h.events, PREVIEW).length
  return (
    <article id={`store-${h.id}`} className={`store-card${lit ? ' hovered' : ''}`} onMouseEnter={() => onPoint(h.id)} onMouseLeave={() => onPoint(null)}>
      <div className="store-card-top">
        <div className="name">{h.name}</div>
        {h.distanceKm != null && (
          <div className="store-dist">{t(lang, 'stores.distance', { km: h.distanceKm.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</div>
        )}
      </div>
      <div className="store-contact">
        <button type="button" title={t(lang, 'stores.mapsHint')} onClick={() => openLink(mapsUrl(h))}>
          <Icon name="map-pinned" size={14} />{h.address?.replace(/,\s*(Germany|Deutschland)$/, '') || t(lang, 'stores.maps')}
        </button>
        {h.website && <button type="button" onClick={() => openLink(websiteUrl(h.website!))}><Icon name="external-link" size={14} />{t(lang, 'stores.website')}</button>}
        {h.email && <button type="button" onClick={() => openLink(`mailto:${h.email}`)}>{h.email}</button>}
        {h.phone && <span>{h.phone}</span>}
      </div>
      <Glide as="ul" grow className="store-events">
        {[...(open ? h.events : few(h.events, PREVIEW)).map((ev) => {
          const when = ev.startsAt ? new Date(ev.startsAt) : null
          const kind = kindName(ev.type)
          const name = ev.name || kind
          return (
            <li key={ev.id}>
              <button type="button" className="store-event" onClick={() => onOpen(h, ev)} title={t(lang, 'ev.openHint')}>
                {when ? <DayLeaf lang={lang} at={when} month /> : <span />}
                <span className="store-event-name">{name}</span>
                <span className="store-event-meta">
                  {[
                    when ? `${when.toLocaleDateString(locale, { weekday: 'short' })} ${when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}` : '',
                    name.toLowerCase().includes(kind.toLowerCase()) ? '' : kind,
                    formatEntryFee(ev.feeMinor, ev.currency, locale) ?? t(lang, 'stores.eventFree'),
                  ].filter(Boolean).join(' · ')}
                </span>
                <span className={`store-event-players${ev.registered > 0 ? ' some' : ''}`} aria-label={t(lang, 'ev.playersBtn', { n: ev.registered })}>
                  <Icon name="users" size={14} />{ev.capacity ? `${ev.registered} / ${ev.capacity}` : ev.registered}
                </span>
                <Icon name="chevron-right" size={14} />
              </button>
            </li>
          )
        }), rest > 0 && (
          <li key="more">
            <button type="button" className="store-stock-more" aria-expanded={open} onClick={() => setOpen(!open)}>
              <Icon name={open ? 'chevron-up' : 'chevron-down'} size={13} />
              {open ? t(lang, 'stores.showLess') : t(lang, 'stores.moreEvents', { n: rest })}
            </button>
          </li>
        )]}
      </Glide>
    </article>
  )
})

/** Stores with events around a place, on the map and as a list. */
export function LocalEvents({ lang, s, set, home, onHome, onOpen, openLink }: {
  lang: Lang
  s: LocalSearch
  set: Dispatch<SetStateAction<LocalSearch>>
  /** The user's home place, '' without one. */
  home: string
  onHome: (place: string) => void
  onOpen: (ev: MyEvent) => void
  openLink: (url: string) => void
}) {
  const { spot, found, trouble } = s
  const page = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  /** The store under the pointer, on the map or in the list. */
  const [at, setAt] = useState<string | null>(null)

  /** Looks for stores around a place (an empty field means home) or in all of Germany. */
  async function go({ query = s.query.trim() || home, km = s.km, germany = s.germany }: { query?: string; km?: number; germany?: boolean } = {}) {
    if (!query && !germany) return page.current?.querySelector('input')?.focus()
    const run = ++newest
    const put = (what: Partial<LocalSearch>) => { if (run === newest) set((now) => ({ ...now, ...what })) }
    // Around the same place the stores stay until the new ones are there.
    const old = same(query, spot?.query ?? '') && found?.all ? found.hits : null
    put({ km, germany, busy: true, trouble: null, ...(!old && { found: null }) })
    if (!old) list.current?.scrollTo(0, 0)
    try {
      let to = query && spot && same(query, spot.query) ? spot : null
      if (query && !to) {
        // All of Germany can do without a place, then there are just no distances.
        const hit = await geocodeQuery(query).catch((e) => { if (germany) return undefined; throw e })
        if (hit === null) return put({ busy: false, trouble: { why: 'place', query, error: '' } })
        to = hit ? { ...hit, query } : null
      }
      // The map is on its way there while the stores are looked up.
      if (to !== spot) put({ spot: to })
      // Stores that are known already keep their events until every event is in.
      const known = new Set(old?.map((h) => h.id))
      let told = 0
      const some = (hits: StoreHit[]) => {
        if (performance.now() - told < 250) return
        told = performance.now()
        put({ found: { km, germany, truncated: false, all: !!old, hits: old ? [...old, ...hits.filter((h) => !known.has(h.id))].sort(nearestFirst) : hits } })
      }
      const { hits, truncated, full } = germany ? await searchStoresInGermany(to, some) : await searchStoresNear(to!, km, some)
      const all = { km, germany, truncated, all: true }
      put({ busy: false, found: { ...all, hits } })
      put({ found: { ...all, hits: await full } })
    } catch (e) {
      put({ busy: false, trouble: { why: e instanceof EventSearchError ? 'riot' : 'map', query, error: e instanceof Error ? e.message : String(e) } })
    }
  }
  const latest = useRef(go)
  latest.current = go

  // Opens at home. What failed before is tried again, a place nobody knows is not.
  useEffect(() => {
    if (s.busy || found) return
    if (trouble && trouble.why !== 'place') void go({ query: trouble.query })
    else if (!trouble && home) {
      set((now) => ({ ...now, query: home }))
      void go({ query: home })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the view opens
  }, [])

  // Without a connection it goes on by itself as soon as there is one.
  useEffect(() => {
    if (!trouble || trouble.why === 'place') return
    const again = () => void latest.current({ query: trouble.query })
    window.addEventListener('online', again)
    return () => window.removeEventListener('online', again)
  }, [trouble])

  // A bigger radius needs another search, once the slider rests. A smaller one only hides what is farther away, unless
  // events were missing.
  const wider = !!spot && !!found?.all && !s.germany && !found.germany && (s.km > found.km || (found.truncated && s.km < found.km))
  useEffect(() => {
    if (!wider) return
    const timer = window.setTimeout(() => void latest.current({ query: spot!.query }), 600)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the place does not change while the slider moves
  }, [wider, s.km])

  const shown = useMemo(() => {
    const now = new Date()
    const far = (h: StoreHit) => !s.germany && !!found && (found.germany || s.km < found.km) && h.distanceKm != null && h.distanceKm > s.km + 0.05
    if (s.when === 'all' && s.kind === 'all') return (found?.hits ?? []).filter((h) => !far(h))
    return (found?.hits ?? []).flatMap((h) => {
      const events = far(h) ? [] : h.events.filter((ev) => inEventWindow(ev.startsAt, s.when, now) && eventKindMatches(ev.type, s.kind))
      return events.length ? [{ ...h, events }] : []
    }).sort(nearestFirst)
  }, [found, s.germany, s.km, s.when, s.kind])

  const [many, setMany] = useState(CARDS)
  useEffect(() => setMany(CARDS), [spot, s.germany, s.when, s.kind])
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!end.current) return
    const near = new IntersectionObserver(([e]) => { if (e.isIntersecting) setMany((n) => n + CARDS) }, { root: list.current, rootMargin: '900px' })
    near.observe(end.current)
    return () => near.disconnect()
  }, [many, shown.length])
  /** A pin was clicked: its card comes into view, also one that has not joined the list yet. */
  function pick(id: string) {
    const i = shown.findIndex((h) => h.id === id)
    if (i >= many) flushSync(() => setMany(i + CARDS))
    document.getElementById(`store-${id}`)?.scrollIntoView({ block: 'nearest', behavior: canFly() ? 'smooth' : 'auto' })
  }

  const open = useCallback((h: StoreHit, ev: StoreEvent) => {
    onOpen({ id: ev.id, name: ev.name || kindName(ev.type), store: h.name, city: h.city, address: h.address, startsAt: ev.startsAt, registered: ev.registered, capacity: ev.capacity, waitlist: null, checkedIn: false })
  }, [onOpen])
  /** A pin's tooltip: the store's next events. */
  const linesOf = useCallback((h: StoreHit) => {
    const locale = localeOf(lang)
    const first = few(h.events, 4)
    const lines = first.map((ev) => {
      const when = ev.startsAt ? new Date(ev.startsAt) : null
      return `${when ? `${when.toLocaleDateString(locale, { weekday: 'short' })} ${when.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' })} ${when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}` : '–'} · ${ev.name || kindName(ev.type)}`
    })
    if (h.events.length > first.length) lines.push(t(lang, 'stores.moreEvents', { n: h.events.length - first.length }))
    return lines
  }, [lang])

  const again = () => void go({ query: trouble!.query })
  /** What went wrong, and what helps. */
  const problem = trouble && (trouble.why === 'place' ? { icon: 'map-pin' as const, title: t(lang, 'stores.noPlace', { place: trouble.query }), hint: t(lang, 'stores.noPlaceHint') }
    : !navigator.onLine ? { icon: 'alert' as const, title: t(lang, 'stores.offline'), hint: t(lang, 'stores.offlineHint') }
    : trouble.why === 'map' ? { icon: 'alert' as const, title: t(lang, 'stores.mapDown'), hint: '' }
    : { icon: 'alert' as const, title: t(lang, 'stores.riotDown'), hint: t(lang, 'stores.riotDownHint') })
  const empty = (icon: IconName, title: string, hint?: string, button?: ReactNode) => [
    <div key={title} className="empty stores-none">
      <Icon name={icon} size={28} />
      <b>{title}</b>
      {hint && <p>{hint}</p>}
      {button}
    </div>,
  ]
  const nobody = () => {
    if (s.when !== 'all' || s.kind !== 'all') {
      return empty('calendar', t(lang, 'stores.emptyWhen'), '', <button type="button" className="btn" onClick={() => set((now) => ({ ...now, when: 'all', kind: 'all' }))}>{t(lang, 'filter.reset')}</button>)
    }
    const step = s.germany ? undefined : STEPS.find((x) => x > s.km)
    return empty('calendar', s.germany ? t(lang, 'stores.emptyGermany') : t(lang, 'stores.empty', { km: s.km }), '', step && (
      <button type="button" className="btn" onClick={() => void go({ query: spot!.query, km: step })}>{t(lang, 'stores.widen', { km: step })}</button>
    ))
  }

  const events = shown.reduce((n, h) => n + h.events.length, 0)
  const counted = (word: (lang: Lang, n: number) => string) => (n: number) => `${Math.round(n).toLocaleString(localeOf(lang))} ${word(lang, Math.round(n))}`
  return (
    <div ref={page} className="stores-page sub-view">
      <div className="stores-search">
        <div className="stores-search-row">
          <SearchInput
            className="field stores-query"
            wrapClassName="stores-query-wrap"
            lang={lang}
            value={s.query}
            autoFocus={!home && !found}
            onChange={(query) => set((now) => ({ ...now, query }))}
            onKeyDown={(e) => { if (e.key === 'Enter') void go() }}
            placeholder={home || t(lang, 'stores.queryPh')}
            aria-label={t(lang, 'stores.query')}
          />
          <div className="stores-radius-row" title={t(lang, 'stores.radius')}>
            <input
              type="range"
              className="stores-km-slider"
              min={STORE_RADIUS_KM_MIN}
              max={STORE_RADIUS_KM_MAX}
              value={s.km}
              disabled={s.germany}
              onChange={(e) => set((now) => ({ ...now, km: clampStoreRadiusKm(Number(e.target.value)) }))}
              aria-label={t(lang, 'stores.radius')}
            />
            <input
              type="number"
              className="field stores-km-input"
              min={STORE_RADIUS_KM_MIN}
              max={STORE_RADIUS_KM_MAX}
              value={s.km}
              disabled={s.germany}
              onChange={(e) => { if (e.target.value) set((now) => ({ ...now, km: clampStoreRadiusKm(Number(e.target.value)) })) }}
              onKeyDown={(e) => { if (e.key === 'Enter') void go() }}
              aria-label={t(lang, 'stores.radius')}
            />
            <span className="sub">km</span>
          </div>
          <button
            type="button"
            className={`btn${s.germany ? ' on' : ''}`}
            aria-pressed={s.germany}
            onClick={() => {
              if (!s.germany || s.query.trim() || home) void go({ germany: !s.germany })
              // All of Germany was all there was to look for.
              else set((now) => ({ ...newSearch(''), km: now.km, when: now.when, kind: now.kind }))
            }}
          ><Icon name="globe" />{t(lang, 'stores.allGermany')}</button>
          <button type="button" className="btn primary stores-search-go" onClick={() => void go()}><Icon name="search" />{t(lang, 'stores.search')}</button>
        </div>
        <div className="stores-search-row stores-filter-row">
          <Seg<EventWhen>
            label={t(lang, 'stores.when')}
            value={s.when}
            of={[['all', t(lang, 'stores.whenAll')], ['today', t(lang, 'stores.today')], ['tomorrow', t(lang, 'stores.tomorrow')], ['week', t(lang, 'stores.week')]]}
            onPick={(when) => set((now) => ({ ...now, when }))}
          />
          <Seg<EventKind>
            label={t(lang, 'stores.kind')}
            value={s.kind}
            of={[['all', t(lang, 'stores.kindAll')], ['nexus', 'Nexus Night'], ['skirmish', 'Summoner Skirmish'], ['other', t(lang, 'stores.kindOther'), t(lang, 'stores.kindOtherHint')]]}
            onPick={(kind) => set((now) => ({ ...now, kind }))}
          />
          <button type="button" className="btn ghost stores-official" onClick={() => openLink(STORE_LOCATOR_URL)}><Icon name="external-link" />{t(lang, 'stores.openOfficial')}</button>
        </div>
      </div>

      <div className="stores-line" role="status">
        {s.busy && <span className="ev-spin" />}
        {problem && found?.all ? (
          <>
            <Icon name="alert" size={15} />
            <b title={trouble!.error}>{problem.title}</b>
            <button type="button" className="link-btn" onClick={again}>{t(lang, 'ev.retry')}</button>
          </>
        ) : shown.length > 0 || found?.all ? (
          <>
            <b><RollingSum value={shown.length} format={counted(storeWord)} /></b>
            <span><RollingSum value={events} format={counted(eventWord)} /></span>
          </>
        ) : s.busy && <span>{t(lang, 'stores.searching')}</span>}
        {!problem && (s.germany ? <span>{t(lang, 'stores.allGermany')}</span> : spot && found && <span title={spot.label}>{t(lang, 'stores.near', { place: shortPlace(spot.label) })}</span>)}
        {found?.truncated && <span className="warn">{t(lang, 'stores.truncated')}</span>}
        {spot && !problem && (same(spot.query, home)
          ? <span className="stores-home"><Icon name="map-pin" size={14} />{t(lang, 'stores.home')}</span>
          : <button type="button" className="link-btn stores-home" title={t(lang, 'stores.homeHint')} onClick={() => onHome(spot.query)}><Icon name="map-pin" size={14} />{t(lang, 'stores.homeSave')}</button>)}
      </div>

      <div className="stores-body">
        <section className="panel stores-map-panel">
          <StoresMap
            label={t(lang, 'stores.maps')}
            center={s.germany ? null : spot}
            radiusKm={s.km}
            hits={shown}
            busy={s.busy}
            litId={at}
            linesOf={linesOf}
            onPoint={setAt}
            onPick={pick}
          />
        </section>
        <section className="panel stores-list-panel">
          <div ref={list} className={`stores-results${s.busy && !found?.all ? ' waits' : ''}`} aria-busy={s.busy}>
            <Glide className="store-cards">
              {found?.all ? (shown.length ? shown.slice(0, many).map((h) => <StoreCard key={h.id} lang={lang} h={h} lit={at === h.id} onPoint={setAt} onOpen={open} openLink={openLink} />) : nobody())
                : problem ? empty(problem.icon, problem.title, problem.hint, trouble!.why !== 'place' && <button type="button" className="btn" title={trouble!.error} onClick={again}><Icon name="refresh" />{t(lang, 'ev.retry')}</button>)
                : s.busy ? [0, 1, 2, 3].map((n) => <div key={`blank-${n}`} className="store-card blank" aria-hidden="true"><i /><i /><i /><i /></div>)
                : empty('map-pin', t(lang, 'stores.start'))}
            </Glide>
            {found?.all && shown.length > many && <div ref={end} />}
          </div>
        </section>
      </div>
    </div>
  )
}
