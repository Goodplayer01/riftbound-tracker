/** The player's own game log (`rb.games.v1`): what was played with which deck against which Legend. */

/** One match, Bo1 or Bo3: `won` / `lost` are games (2:1), so the higher one took the match and equal is a draw. */
export type GameEntry = {
  id: string
  at: string
  /** The deck it was played with; `deck` keeps its name for decks deleted later. */
  deckId?: string
  deck: string
  /** Own and opposing Legend by full name ("Rengar, Pridestalker"); empty when unknown. */
  legend: string
  opp: string
  won: number
  lost: number
  /** Went first in (the first game of) the match; missing when not noted. */
  first?: boolean
  event?: string
  note?: string
}

export type GameRecord = { wins: number; losses: number; draws: number; n: number; wr: number | null }

export type GameResult = 'win' | 'loss' | 'draw'

export function gameResult(g: Pick<GameEntry, 'won' | 'lost'>): GameResult {
  return g.won > g.lost ? 'win' : g.won < g.lost ? 'loss' : 'draw'
}

/** Matches won, lost and drawn; draws stay out of the win rate, like in the Matchup view. */
export function gameRecord(log: Pick<GameEntry, 'won' | 'lost'>[]): GameRecord {
  const r = { wins: 0, losses: 0, draws: 0 }
  for (const g of log) r[({ win: 'wins', loss: 'losses', draw: 'draws' } as const)[gameResult(g)]] += 1
  const decisive = r.wins + r.losses
  return { ...r, n: log.length, wr: decisive ? r.wins / decisive : null }
}

/** One record per key, most played first. Entries whose key is empty are left out. */
export function recordsBy<T extends Pick<GameEntry, 'won' | 'lost'>>(log: T[], keyOf: (g: T) => string) {
  const m = new Map<string, T[]>()
  for (const g of log) {
    const k = keyOf(g)
    if (k) m.set(k, [...(m.get(k) || []), g])
  }
  return [...m].map(([key, games]) => ({ key, ...gameRecord(games) })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
}

/** Newest first; matches of one day in the order they were logged (the log keeps the newest at the front). */
export function newestFirst<T extends Pick<GameEntry, 'at'>>(log: T[]) {
  return log.map((g, i) => ({ g, i })).sort((a, b) => b.g.at.localeCompare(a.g.at) || a.i - b.i).map((x) => x.g)
}

/** The current run of equal results: 3 wins in a row = { result: 'win', n: 3 }. */
export function streak(log: Pick<GameEntry, 'at' | 'won' | 'lost'>[]): { result: GameResult; n: number } | null {
  const list = newestFirst(log)
  if (!list.length) return null
  const result = gameResult(list[0])
  const end = list.findIndex((g) => gameResult(g) !== result)
  return { result, n: end < 0 ? list.length : end }
}

const text = (x: unknown, max: number) => (typeof x === 'string' ? x.trim().slice(0, max) : '')
const count = (x: unknown) => { const n = Number(x); return Number.isInteger(n) && n >= 0 && n <= 9 ? n : null }

/** Drops anything malformed from a stored log (hand edits, foreign files). */
export function cleanGames(raw: unknown): GameEntry[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((g: Partial<GameEntry> | null) => {
    const won = count(g?.won)
    const lost = count(g?.lost)
    if (!g || won == null || lost == null || typeof g.at !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(g.at)) return []
    const event = text(g.event, 80)
    const note = text(g.note, 500)
    return [{
      id: typeof g.id === 'string' && g.id ? g.id : crypto.randomUUID(),
      at: g.at,
      ...(typeof g.deckId === 'string' && g.deckId ? { deckId: g.deckId } : {}),
      deck: text(g.deck, 200),
      legend: text(g.legend, 120),
      opp: text(g.opp, 120),
      won,
      lost,
      ...(typeof g.first === 'boolean' ? { first: g.first } : {}),
      ...(event ? { event } : {}),
      ...(note ? { note } : {}),
    }]
  })
}
