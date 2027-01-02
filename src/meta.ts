/** public/meta.json: how often each Legend is played at tournaments, how it does and how two of them fare against each other,
 *  counted from the results on Riot's event platform since the newest ban list or set (scripts/bake_meta.mjs, workflow "Bake
 *  meta"). Loaded live from main like the prices. `{"off":true}` in its place takes the numbers out of every app. */

import type { GameRecord } from './games.ts'
import { live } from './liveJson.ts'

export type Area = 'de' | 'eu'
/** Players, won, lost and drawn matches (mirrors left out), events won, places in a Top 4, players in the last two weeks. */
type Row = [legend: number, players: number, won: number, lost: number, drawn: number, firsts: number, top4: number, recent: number]
type AreaSums = { events: number; players: number; matches: number; recent: number; rows: Row[] }
export type MetaFile = {
  updatedAt: string
  source: string
  /** First and last day that counts. */
  from: string
  to: string
  /** The newest set by then, and whether its ban list is what the days start with (else its release). */
  set: string
  ban: boolean
  /** Legends by full name, the rows name them by their place in here. */
  names: string[]
  de: AreaSums
  eu: AreaSums
  /** What two Legends did against each other in all of Europe, as the first one sees it. */
  pairs: [a: number, b: number, won: number, lost: number, drawn: number][]
}

const isArea = (x: unknown) => Array.isArray((x as AreaSums | undefined)?.rows)
export function isMetaFile(x: unknown): x is MetaFile | { off: true } {
  const f = x as MetaFile & { off?: unknown }
  return !!f && (f.off === true || (Array.isArray(f.names) && Array.isArray(f.pairs) && typeof f.from === 'string' && isArea(f.de) && isArea(f.eu)))
}

export const metaFile = live('meta.json', isMetaFile)

/** The numbers, or null while there are none or they are switched off. */
export const metaOf = (x: MetaFile | { off: true } | null) => (x && !('off' in x) ? x : null)

/** One Legend at the tournaments of an area. `trend`: how many points its share went up or down in the last two weeks, 0
 *  unless that is more than chance. */
export type Played = GameRecord & { name: string; players: number; share: number; firsts: number; top4: number; trend: number }

/** Every Legend played in an area, the most played first. */
export function field(meta: MetaFile, area: Area): Played[] {
  const { players: all, recent, rows } = meta[area]
  const before = all - recent
  return rows.filter(([, players]) => players > 0).map(([i, players, wins, losses, draws, firsts, top4, late]) => {
    const share = players / all
    const up = recent && before ? late / recent - (players - late) / before : 0
    const noise = recent && before ? Math.sqrt(share * (1 - share) * (1 / recent + 1 / before)) : 0
    return {
      name: meta.names[i], players, share, wins, losses, draws, n: wins + losses + draws, wr: wins + losses ? wins / (wins + losses) : null,
      firsts, top4, trend: Math.abs(up) >= Math.max(0.01, 2 * noise) ? 100 * up : 0,
    }
  })
}

/** A few results say little. A Legend's own count against so many at 50 %, and two Legends' results against each other
 *  against so many that go the way both do otherwise. Tried out on the tournaments of Nov and Dec 2026: like that the results
 *  of one half of them told those of the other half best. */
const OWN = 20
const DIRECT = 40

const strength = (won: number, lost: number) => (won + OWN / 2) / (won + lost + OWN)

/** The Legend that does best, where many matches say more than a few lucky ones. */
export const strongest = <T extends Played>(all: T[]): T | undefined => all.reduce<T | undefined>((a, b) => (a && strength(a.wins, a.losses) >= strength(b.wins, b.losses) ? a : b), undefined)

/** What two Legends' strengths against everybody else make of a match between them. */
const meet = (a: number, b: number) => (a * (1 - b)) / (a * (1 - b) + b * (1 - a))

/** A Legend against another: how likely it wins, and the matches between the two behind that. */
export type Chance = { p: number; wins: number; losses: number; draws: number; n: number }

/** The Legend against every other one, from all European results: Germany's alone are too few for single pairs. Empty when
 *  the Legend has none. */
export function chances(meta: MetaFile, legend: string): Map<string, Chance> {
  const me = meta.names.indexOf(legend)
  const out = new Map<string, Chance>()
  const power = new Map(meta.eu.rows.map(([i, , won, lost]) => [i, strength(won, lost)]))
  if (me < 0 || !power.has(me)) return out
  const met = new Map<number, [number, number, number]>()
  for (const [a, b, won, lost, drawn] of meta.pairs) {
    if (a === me) met.set(b, [won, lost, drawn])
    else if (b === me) met.set(a, [lost, won, drawn])
  }
  for (const [i, other] of power) {
    if (i === me) continue
    const [wins, losses, draws] = met.get(i) ?? [0, 0, 0]
    out.set(meta.names[i], { p: (wins + DIRECT * meet(power.get(me)!, other)) / (wins + losses + DIRECT), wins, losses, draws, n: wins + losses + draws })
  }
  return out
}

/** How likely the Legend wins a match at a tournament of this area: every opponent as often as it is played there. */
export function againstField(legend: string, against: Map<string, Chance>, others: Played[]) {
  let [sum, share] = [0, 0]
  for (const o of others) {
    const p = o.name === legend ? 0.5 : against.get(o.name)?.p
    if (p == null) continue
    sum += p * o.share
    share += o.share
  }
  return share ? sum / share : null
}
