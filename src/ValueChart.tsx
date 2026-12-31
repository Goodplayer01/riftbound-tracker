import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { dayMarks, dayNumber, dayOf, valueMarks } from './axis'
import { fmtSignedEur } from './CopyEditor'
import { fmtEur, t, type Lang } from './i18n'
import { calm } from './motion'

export type ValuePoint = { at: string; eur: number }

const HEIGHT = 286
/** On top there is room for the name of the highest point, below for the days. */
const TOP = 30
const BOTTOM = 30
const RIGHT = 14
/** The line blends into another range over this many places. */
const PLACES = 180

type Dot = ValuePoint & { x: number; y: number }

const path = (pts: { x: number; y: number }[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

/** How high the line is at PLACES even places, so that two ranges with different days can be compared. */
function heights(pts: Dot[]): number[] {
  const first = pts[0].x
  const wide = pts[pts.length - 1].x - first
  let i = 1
  return Array.from({ length: PLACES + 1 }, (_, n) => {
    const x = first + (n / PLACES) * wide
    while (i < pts.length - 1 && pts[i].x < x) i++
    const [a, b] = [pts[i - 1], pts[i]]
    return a.y + (b.y - a.y) * Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x || 1)))
  })
}

/** What the collection was worth, one point per price update. The pointer (or the arrow keys) reads a day off; another
 *  range blends in instead of jumping. */
export function ValueChart({ lang, series }: { lang: Lang; series: ValuePoint[] }) {
  const box = useRef<HTMLDivElement>(null)
  const line = useRef<SVGPathElement>(null)
  const area = useRef<SVGPathElement>(null)
  const drawn = useRef<{ width: number; ys: number[] } | null>(null)
  const [width, setWidth] = useState(0)
  const [over, setOver] = useState<number | null>(null)
  const locale = lang === 'de' ? 'de-DE' : 'en-GB'

  useLayoutEffect(() => {
    const el = box.current!
    const measure = () => setWidth(el.clientWidth)
    measure()
    const seen = new ResizeObserver(measure)
    seen.observe(el)
    return () => seen.disconnect()
  }, [])

  const chart = useMemo(() => {
    if (!width) return null
    const eur = series.map((s) => s.eur)
    const lo = Math.min(...eur)
    const hi = Math.max(...eur)
    // A little air below the lowest point, its name stands there.
    const marks = valueMarks(Math.max(0, lo - (hi - lo) * 0.12), hi)
    const cents = marks.every(Number.isInteger) ? 0 : 2
    const money = new Intl.NumberFormat(lang === 'de' ? 'de-DE' : 'en-IE', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents, maximumFractionDigits: cents })
    const names = marks.map((v) => money.format(v))
    const left = Math.max(...names.map((n) => n.length)) * 7.2 + 12
    const right = width - RIGHT
    const floor = HEIGHT - BOTTOM
    const from = dayNumber(series[0].at)
    const to = Math.max(from + 1, dayNumber(series[series.length - 1].at))
    const x = (day: number) => left + ((day - from) / (to - from)) * (right - left)
    const y = (v: number) => floor - ((v - marks[0]) / (marks[marks.length - 1] - marks[0])) * (floor - TOP)
    const pts: Dot[] = series.map((s) => ({ ...s, x: x(dayNumber(s.at)), y: y(s.eur) }))
    const flat = hi - lo < 0.01 || pts.length < 3
    return {
      pts, left, right, floor,
      line: path(pts),
      grid: marks.map((v, i) => ({ y: y(v), name: names[i] })),
      days: dayMarks(from, to, Math.max(2, Math.floor((right - left) / 104))).map((m) => ({ ...m, x: x(m.day) })),
      peaks: flat ? [] : [{ ...pts[eur.lastIndexOf(hi)], up: true }, { ...pts[eur.lastIndexOf(lo)], up: false }],
    }
  }, [series, width, lang])

  const close = (c: { left: number; right: number; floor: number }) => ` L${c.right.toFixed(1)},${c.floor} L${c.left.toFixed(1)},${c.floor} Z`

  // React holds the finished line; only the frames in between differ.
  useLayoutEffect(() => {
    if (!chart) return
    const to = heights(chart.pts)
    const from = drawn.current
    if (!from || from.width !== width || calm()) { drawn.current = { width, ys: to }; return }
    const draw = (d: string) => {
      line.current?.setAttribute('d', d)
      area.current?.setAttribute('d', d + close(chart))
    }
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / 460))
      const ys = p === 1 ? to : to.map((y, i) => from.ys[i] + (y - from.ys[i]) * (1 - (1 - p) ** 3))
      drawn.current = { width, ys }
      draw(p === 1 ? chart.line : path(ys.map((y, i) => ({ x: chart.left + (i / PLACES) * (chart.right - chart.left), y }))))
      if (p < 1) frame = requestAnimationFrame(step)
    }
    step(start)
    return () => cancelAnimationFrame(frame)
  }, [chart, width])

  // Another range has other days.
  useLayoutEffect(() => setOver(null), [series])

  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (!chart) return
    const x = e.clientX - e.currentTarget.getBoundingClientRect().left
    let best = 0
    chart.pts.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(chart.pts[best].x - x)) best = i })
    setOver(best)
  }
  function onKey(e: KeyboardEvent) {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0
    if (!step) return
    e.preventDefault()
    setOver((i) => Math.min(series.length - 1, Math.max(0, (i ?? series.length - (step < 0 ? 1 : 2)) + step)))
  }

  const long = (at: string) => new Date(at).toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })
  const short = (at: string) => new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short' })
  const dayName = (m: { day: number; unit: 'day' | 'month' }) => {
    const d = dayOf(m.day)
    if (m.unit === 'day') return d.toLocaleDateString(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' })
    const name = d.toLocaleDateString(locale, { month: 'short', timeZone: 'UTC' }).replace('.', '')
    return d.getUTCMonth() ? name : `${name} ${d.getUTCFullYear()}`
  }

  const last = series[series.length - 1]
  const at = chart && over != null ? chart.pts[over] : null
  const before = over ? series[over - 1] : null
  const end = chart?.pts[chart.pts.length - 1]
  const range = `${series[0].at}-${last.at}`
  return (
    <div
      ref={box}
      className={`vc${at ? ' on' : ''}`}
      style={{ height: HEIGHT }}
      role="img"
      tabIndex={0}
      aria-label={`${t(lang, 'value.title')}: ${[at ?? last].map((p) => `${fmtEur(lang, p.eur)}, ${long(p.at)}`)}`}
      onPointerMove={onMove}
      onPointerLeave={() => setOver(null)}
      onBlur={() => setOver(null)}
      onKeyDown={onKey}
    >
      {chart && end && (
        <>
          <svg width={width} height={HEIGHT} aria-hidden>
            <g key={chart.grid.map((g) => g.name).join()} className="vc-axis">
              {chart.grid.map((g) => (
                <g key={g.name}>
                  <line x1={chart.left} x2={width} y1={g.y} y2={g.y} />
                  <text x={chart.left - 12} y={g.y + 4} textAnchor="end">{g.name}</text>
                </g>
              ))}
            </g>
            <g key={range} className="vc-axis">
              {chart.days.map((m) => {
                // The first and the last name stay inside the chart.
                const edge = m.x < chart.left + 24 ? 'start' : m.x > width - 24 ? 'end' : 'middle'
                return <text key={m.day} x={edge === 'end' ? width : edge === 'start' ? chart.left : m.x} y={HEIGHT - 6} textAnchor={edge}>{dayName(m)}</text>
              })}
            </g>
          </svg>
          <svg className="vc-line" width={width} height={HEIGHT} aria-hidden>
            <defs>
              <linearGradient id="vc-fade" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="rgb(var(--primary-rgb))" stopOpacity=".3" />
                <stop offset="1" stopColor="rgb(var(--primary-rgb))" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path ref={area} d={chart.line + close(chart)} fill="url(#vc-fade)" />
            <path ref={line} d={chart.line} className="value-line" />
            <g key={range} className="vc-peaks">
              {chart.peaks.map((p) => (
                <g key={String(p.up)}>
                  <circle cx={p.x} cy={p.y} r={3.5} />
                  <text x={Math.min(Math.max(p.x, chart.left + 26), chart.right - 22)} y={p.up ? p.y - 11 : p.y + 21} textAnchor="middle">{fmtEur(lang, p.eur)}</text>
                </g>
              ))}
            </g>
            {!at && <circle className="vc-now" cx={end.x} cy={end.y} r={4.5} />}
            {at && (
              <>
                <line className="vc-cursor" x1={at.x} x2={at.x} y1={TOP - 12} y2={chart.floor} />
                <circle className="vc-now" cx={at.x} cy={at.y} r={5} />
              </>
            )}
          </svg>
          {at && (
            <div className="fc-tip" style={{ '--x': `${at.x}px`, '--y': `${at.y - 4}px` } as CSSProperties} aria-hidden>
              <b>{fmtEur(lang, at.eur)}</b>
              <small>{long(at.at)}</small>
              {before && <span><b className={at.eur < before.eur ? 'value-down' : at.eur > before.eur ? 'value-up' : ''}>{fmtSignedEur(lang, at.eur - before.eur)}</b>{t(lang, 'home.since', { date: short(before.at) })}</span>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
