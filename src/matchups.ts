/** public/matchups.json: Legend win rates from RiftLite's community match data, baked daily by
 *  scripts/bake_matchups.mjs (workflow "Bake matchups"). Loaded live from main like the prices, so new
 *  numbers reach every app without a release; the bundled copy covers offline. The file also carries card
 *  numbers (vs, pair, by) that only versions up to 2.0 read: those reject a live file without them. */

import { loadLiveJson } from './liveJson.ts'

export type MatchupsFile = {
  updatedAt: string
  source: string
  matches: number
  /** [wins, losses] over every non-mirror match */
  legends: Record<string, [number, number]>
  /** legend → opponent → [wins, losses, draws] */
  matrix: Record<string, Record<string, [number, number, number]>>
}

function isMatchupsFile(x: unknown): x is MatchupsFile {
  const f = x as MatchupsFile
  return !!f && ['legends', 'matrix'].every((k) => !!f[k as keyof MatchupsFile] && typeof f[k as keyof MatchupsFile] === 'object')
}

let cached: Promise<MatchupsFile | null> | null = null

/** Live copy from main (once per app start), the bundled file when offline. */
export function loadMatchups(): Promise<MatchupsFile | null> {
  cached ??= loadLiveJson('matchups.json', isMatchupsFile)
  cached.then((f) => { if (!f) cached = null })
  return cached
}

/** RiftLite names a Legend by its champion ("Rengar"); champions with several Legends by the full name
 *  ("Master Yi, Wuju Bladesman"). `full` is the catalogue's "name, subtitle". */
export function legendKey(file: MatchupsFile, name: string, full: string): string | null {
  if (file.legends[full] || file.matrix[full]) return full
  if (file.legends[name] || file.matrix[name]) return name
  return null
}

export type MatchupRow = { opp: string; wins: number; losses: number; draws: number; games: number; wr: number | null }

/** Every opponent the Legend has games against, best win rate first (ties: more games first). */
export function matchupRows(file: MatchupsFile, legend: string): MatchupRow[] {
  const rows: MatchupRow[] = []
  for (const [opp, [wins, losses, draws]] of Object.entries(file.matrix[legend] || {})) {
    if (opp === legend) continue
    const decisive = wins + losses
    rows.push({ opp, wins, losses, draws, games: decisive + draws, wr: decisive ? wins / decisive : null })
  }
  return rows.sort((a, b) => (b.wr ?? -1) - (a.wr ?? -1) || b.games - a.games || a.opp.localeCompare(b.opp))
}
