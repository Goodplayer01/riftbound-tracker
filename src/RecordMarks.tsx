import type { ReactNode } from 'react'
import { gameResult, type GameRecord, type GameResult } from './games'
import { t, type Lang } from './i18n'
import { RollingSum } from './motion'

/** A record drawn: ring, bar and one mark per match. The colours never stand alone: in a row of matches a win sits up,
 *  a loss down and a draw in the middle, and ring and bar always have their numbers next to them. */

/** The ring is SIZE px wide, its line 10 px. */
const SIZE = 128
const RADIUS = 58
const AROUND = 2 * Math.PI * RADIUS

/** Shares of a whole as a ring, clockwise from the top, with whatever belongs into its middle. */
export function Ring({ parts, total, children }: { parts: [kind: string, n: number][]; total: number; children?: ReactNode }) {
  const shown = parts.filter(([, n]) => n > 0)
  const gap = shown.length > 1 ? 3 : 0
  let at = 0
  return (
    <div className="rec-ring">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
        {shown.map(([kind, n]) => {
          const length = (n / total) * AROUND
          const from = at
          at += length
          return <circle key={kind} className={`rec-${kind}`} cx={SIZE / 2} cy={SIZE / 2} r={RADIUS} style={{ strokeDasharray: `${Math.max(1, length - gap)} ${AROUND}`, strokeDashoffset: -(from + gap / 2) }} />
        })}
      </svg>
      <div className="rec-ring-in">{children}</div>
    </div>
  )
}

/** The win rate inside the ring of its matches. */
export function WinRing({ lang, r }: { lang: Lang; r: GameRecord }) {
  return (
    <Ring parts={[['win', r.wins], ['draw', r.draws], ['loss', r.losses]]} total={r.n}>
      <b>{r.wr == null ? '—' : <RollingSum value={r.wr * 100} format={(n) => `${Math.round(n)} %`} />}</b>
      <small>{t(lang, 'games.winRate')}</small>
    </Ring>
  )
}

/** "24 wins, 29 losses, 6 draws", each with its colour: the key to the ring and to everything below it. */
export function RecordKey({ lang, r }: { lang: Lang; r: GameRecord }) {
  return (
    <p className="rec-key rec-counts">
      <span><i className="rec-win" />{t(lang, r.wins === 1 ? 'games.wins.1' : 'games.wins', { n: r.wins })}</span>
      <span><i className="rec-loss" />{t(lang, r.losses === 1 ? 'games.losses.1' : 'games.losses', { n: r.losses })}</span>
      {r.draws > 0 && <span><i className="rec-draw" />{t(lang, r.draws === 1 ? 'games.draws.1' : 'games.draws', { n: r.draws })}</span>}
    </p>
  )
}

/** A day as a leaf of a calendar: the weekday over it where the month stands over the list, else the month. */
export function DayLeaf({ lang, at, month }: { lang: Lang; at: Date; month?: boolean }) {
  return <span className="rec-day"><small>{at.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', month ? { month: 'short' } : { weekday: 'short' })}</small><b>{at.getDate()}</b></span>
}

/** One number of a `.rec-figures` row over what it says. */
export function Figure({ label, more, title, children }: { label: string; more?: string; title?: string; children: ReactNode }) {
  return <div title={title}><dt>{label}</dt><dd><b>{children}</b>{more && <small>{more}</small>}</dd></div>
}

/** The current run: "3×" over "Wins in a row", a single match as "Win" over "Last match". */
export function RunFigure({ lang, run }: { lang: Lang; run: { result: GameResult; n: number } | null }) {
  if (!run) return null
  return <Figure label={t(lang, run.n > 1 ? `games.run.${run.result}` : 'games.run.1')}>{run.n > 1 ? `${run.n}×` : t(lang, `games.${run.result}`)}</Figure>
}

/** The same as a thin bar for lists. */
export function RecordBar({ r }: { r: GameRecord }) {
  return (
    <span className="rec-bar" aria-hidden>
      {([['win', r.wins], ['draw', r.draws], ['loss', r.losses]] as const).map(([kind, n]) => n > 0 && <i key={kind} className={`rec-${kind}`} style={{ flexGrow: n }} />)}
    </span>
  )
}

/** The matches of one event in the order they were played. */
export function RecordPips({ matches }: { matches: { id: string; won: number; lost: number }[] }) {
  return <span className="rec-pips" aria-hidden>{matches.map((m) => <i key={m.id} className={`rec-${gameResult(m)}`} />)}</span>
}
