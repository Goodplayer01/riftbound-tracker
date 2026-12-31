import { useMemo, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import { gameRecord, recordText } from './games'
import { t, type Lang } from './i18n'
import type { OfficialEvent } from './official'
import { localDay } from './soldLog'

/** More columns than this would be too thin to hit. */
const MOST = 75
/** Room for the blocks above and below the line together, and how tall one may get. */
const HEIGHT = 140
const TALLEST = 16

/** Every event as a column, oldest first, one block per match: wins stand on the line, losses hang from it, draws lie
 *  on it. A click hands over the event. */
export function FormChart({ lang, events, onPick }: { lang: Lang; events: OfficialEvent[]; onPick: (id: string) => void }) {
  const [tip, setTip] = useState<{ i: number; x: number; y: number } | null>(null)
  const plot = useRef<HTMLDivElement>(null)
  const locale = lang === 'de' ? 'de-DE' : 'en-GB'

  const cols = useMemo(() => events.slice(0, MOST).reverse().map((e, i) => ({ e, i, r: gameRecord(e.matches), month: localDay(new Date(e.at)).slice(0, 7) })), [events])
  const months = useMemo(() => {
    const out: { key: string; list: typeof cols }[] = []
    for (const c of cols) {
      if (out.at(-1)?.key !== c.month) out.push({ key: c.month, list: [] })
      out.at(-1)!.list.push(c)
    }
    return out
  }, [cols])

  const up = Math.max(1, ...cols.map((c) => c.r.wins))
  const down = Math.max(1, ...cols.map((c) => c.r.losses))
  const cell = Math.max(6, Math.min(TALLEST, Math.floor(HEIGHT / (up + down))))
  const place = (e: OfficialEvent) => (e.rank != null && e.of ? t(lang, 'official.rank', { rank: e.rank, of: e.of }) : '')
  const day = (e: OfficialEvent) => new Date(e.at).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long' })
  /** "Dez", with the year where a new one begins. */
  const monthName = (key: string) => {
    const name = new Date(`${key}-15T12:00:00`).toLocaleDateString(locale, { month: 'short' }).replace('.', '')
    return key.endsWith('-01') ? `${name} ${key.slice(0, 4)}` : name
  }

  function show(i: number, el: HTMLElement) {
    const box = plot.current!.getBoundingClientRect()
    const at = el.getBoundingClientRect()
    setTip({ i, x: at.left + at.width / 2 - box.left, y: (up - cols[i].r.wins) * cell })
  }

  /** One stop for the Tab key, the arrows move on from there. */
  function onKey(ev: KeyboardEvent) {
    const step = ev.key === 'ArrowLeft' ? -1 : ev.key === 'ArrowRight' ? 1 : 0
    const all = [...plot.current!.querySelectorAll<HTMLElement>('.fc-col')]
    const next = step && all[all.indexOf(document.activeElement as HTMLElement) + step]
    if (!next) return
    ev.preventDefault()
    next.focus()
  }

  const over = tip && cols[tip.i]
  return (
    <section className="panel fc" style={{ '--up': up, '--down': down, '--cell': `${cell}px` } as CSSProperties}>
      <header>
        <h2>{t(lang, 'official.chart')}{events.length > MOST && <small>{t(lang, 'official.chartLast', { n: MOST })}</small>}</h2>
        <span className="rec-key">
          {(['win', 'loss', 'draw'] as const).map((k) => (k !== 'draw' || cols.some((c) => c.r.draws > 0)) && <span key={k}><i className={`rec-${k}`} />{t(lang, `games.${k}`)}</span>)}
        </span>
      </header>
      <div className="fc-plot" ref={plot} onPointerLeave={() => setTip(null)} onKeyDown={onKey}>
        {months.map((m) => (
          <div key={m.key} className="fc-month" style={{ '--n': m.list.length } as CSSProperties}>
            <div className="fc-cols">
              {m.list.map(({ e, i, r }) => (
                <button
                  key={e.id}
                  type="button"
                  className={`fc-col${tip?.i === i ? ' on' : ''}`}
                  style={{ '--at': i / cols.length } as CSSProperties}
                  tabIndex={i === cols.length - 1 ? 0 : -1}
                  aria-label={[e.name || t(lang, 'official.oldEvent'), day(e), recordText(r), place(e)].filter(Boolean).join(', ')}
                  onPointerEnter={(ev) => show(i, ev.currentTarget)}
                  onFocus={(ev) => { if (ev.currentTarget.matches(':focus-visible')) show(i, ev.currentTarget) }}
                  onBlur={() => setTip(null)}
                  onClick={() => onPick(e.id)}
                >
                  <span className="fc-up">{Array.from({ length: r.wins }, (_, n) => <i key={n} className="rec-win" />)}</span>
                  <span className="fc-mid">{Array.from({ length: r.draws }, (_, n) => <i key={n} className="rec-draw" />)}</span>
                  <span className="fc-down">{Array.from({ length: r.losses }, (_, n) => <i key={n} className="rec-loss" />)}</span>
                </button>
              ))}
            </div>
            <small>{monthName(m.key)}<span>{recordText(gameRecord(m.list.flatMap((c) => c.e.matches)))}</span></small>
          </div>
        ))}
        {over && (
          <div className="fc-tip" style={{ '--x': `${tip.x}px`, '--y': `${tip.y}px` } as CSSProperties} aria-hidden>
            <b>{over.e.name || t(lang, 'official.oldEvent')}</b>
            <small>{[day(over.e), over.e.store].filter(Boolean).join(' · ')}</small>
            <span><b>{recordText(over.r)}</b>{place(over.e)}</span>
          </div>
        )}
      </div>
    </section>
  )
}
