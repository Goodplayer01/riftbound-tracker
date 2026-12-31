/** Results of matches: who won, records with their win rate, and the current run. */

/** Games won and lost in one match, Bo1 or Bo3 (2:1): the higher number took the match, equal is a draw. */
export type Score = { won: number; lost: number }

export type GameRecord = { wins: number; losses: number; draws: number; n: number; wr: number | null }

export type GameResult = 'win' | 'loss' | 'draw'

export function gameResult(g: Score): GameResult {
  return g.won > g.lost ? 'win' : g.won < g.lost ? 'loss' : 'draw'
}

/** Matches won, lost and drawn; draws stay out of the win rate, like in the Matchup view. */
export function gameRecord(log: Score[]): GameRecord {
  const r = { wins: 0, losses: 0, draws: 0 }
  for (const g of log) r[({ win: 'wins', loss: 'losses', draw: 'draws' } as const)[gameResult(g)]] += 1
  const decisive = r.wins + r.losses
  return { ...r, n: log.length, wr: decisive ? r.wins / decisive : null }
}

/** "5–2" or "5–2–1" with draws. */
export function recordText(r: GameRecord) {
  return `${r.wins}–${r.losses}${r.draws ? `–${r.draws}` : ''}`
}

/** One record per key, most played first. Entries whose key is empty are left out. */
export function recordsBy<T extends Score>(log: T[], keyOf: (g: T) => string) {
  const m = new Map<string, T[]>()
  for (const g of log) {
    const k = keyOf(g)
    if (k) m.set(k, [...(m.get(k) || []), g])
  }
  return [...m].map(([key, games]) => ({ key, ...gameRecord(games) })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
}

/** The current run of equal results: 3 wins in a row = { result: 'win', n: 3 }. Matches with the same time count in the
 *  order they come in, newest first. */
export function streak(log: (Score & { at: string })[]): { result: GameResult; n: number } | null {
  const list = log.map((g, i) => ({ g, i })).sort((a, b) => b.g.at.localeCompare(a.g.at) || a.i - b.i).map((x) => x.g)
  if (!list.length) return null
  const result = gameResult(list[0])
  const end = list.findIndex((g) => gameResult(g) !== result)
  return { result, n: end < 0 ? list.length : end }
}
