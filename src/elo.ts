/** Community Elo of event players from eloshowdown.com's public API (free for any use, attribution
 *  requested; anonymous callers get 60 requests an hour per IP). A Riot event player id is the
 *  "riftbound_id" there: one lookup per player gives the eloshowdown player and community, one
 *  leaderboard per community (current season, top 200) gives Elo and rank. Both are cached for the
 *  session, so a second event of the same area costs almost nothing. */

export const ELO_SITE = 'https://eloshowdown.com/riftbound/rankings/'

/** eloshowdown's tiers: Challenger to Iron by rank in the community, Placement under 10 matches. */
export type EloTier =
  | 'challenger' | 'grandmaster' | 'master' | 'diamond' | 'emerald' | 'platinum' | 'gold' | 'silver' | 'bronze' | 'iron' | 'placement'

export const TIERS: EloTier[] = ['challenger', 'grandmaster', 'master', 'diamond', 'emerald', 'platinum', 'gold', 'silver', 'bronze', 'iron', 'placement']

export type PlayerElo = {
  /** Season Elo, null when the player is not on their community's leaderboard (yet, or past the top 200). */
  elo: number | null
  rank: number | null
  ranked: number | null
  tier: EloTier | null
  community: string | null
  wins: number
  losses: number
  draws: number
}

type Lookup = { playerId: number; community: string | null; communitySlug: string | null; wins: number; losses: number; draws: number }
type BoardRow = { rank: number; elo: number; matches: number }
type Board = { rows: Map<number, BoardRow>; ranked: number }

/** Tier from the rank in the community, as eloshowdown's FAQ lists them ("Top 10%" = rank / ranked). */
export function eloTier(rank: number, ranked: number, matches: number): EloTier {
  if (matches < 10) return 'placement'
  if (rank === 1) return 'challenger'
  if (rank <= 4) return 'grandmaster'
  if (rank <= 8) return 'master'
  const top = (rank / Math.max(ranked, 1)) * 100
  if (top <= 10) return 'diamond'
  if (top <= 22.5) return 'emerald'
  if (top <= 40) return 'platinum'
  if (top <= 65) return 'gold'
  if (top <= 85) return 'silver'
  if (top <= 95) return 'bronze'
  return 'iron'
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export function lookupFrom(data: unknown): Lookup | null {
  const d = data as Record<string, unknown> | null
  if (!d || typeof d.id !== 'number' || d.is_anonymous === true) return null
  return {
    playerId: d.id,
    community: str(d.primary_community),
    communitySlug: str(d.primary_community_slug),
    wins: num(d.lifetime_wins),
    losses: num(d.lifetime_losses),
    draws: num(d.lifetime_draws),
  }
}

export function boardFrom(data: unknown): Board {
  const rows = new Map<number, BoardRow>()
  for (const r of Array.isArray(data) ? data : []) {
    if (typeof r?.player_id === 'number' && typeof r.current_elo === 'number' && typeof r.rank === 'number') {
      rows.set(r.player_id, { rank: r.rank, elo: r.current_elo, matches: num(r.total_matches) })
    }
  }
  // shortcut: the API returns at most 200 rows and no total, so a bigger community counts as 200
  // ranked (tiers near the bottom may be one off); upgrade with /communities/{slug} if that matters.
  return { rows, ranked: rows.size }
}

export function playerElo(look: Lookup, board: Board | undefined): PlayerElo {
  const row = board?.rows.get(look.playerId)
  return {
    elo: row?.elo ?? null,
    rank: row?.rank ?? null,
    ranked: row ? board!.ranked : null,
    tier: row ? eloTier(row.rank, board!.ranked, row.matches) : null,
    community: look.community,
    wins: look.wins,
    losses: look.losses,
    draws: look.draws,
  }
}

export type EloReq =
  | { op: 'meta' } | { op: 'lookup'; id: string } | { op: 'leaderboard'; season: string; community: string }
  // The player's own official matches (official.ts).
  | { op: 'search'; q: string } | { op: 'history'; player: number } | { op: 'rank'; player: number }
type EloRes = { ok: boolean; data?: unknown; status?: number; error?: string }

/** The quota is used up (HTTP 429): stop asking until the next call. */
export class EloLimited extends Error {}

export async function eloApi(req: EloReq): Promise<EloRes> {
  const api = typeof window !== 'undefined' ? window.riftbound?.elo : undefined
  if (!api) return { ok: false, error: 'needs the desktop app' }
  const res = await api(req)
  if (res.status === 429) throw new EloLimited()
  return res
}

// shortcut: session caches only (no localStorage), so an app restart asks again; fine at 60 requests an hour.
let season: string | null = null
const lookups = new Map<string, Lookup | null>()
const boards = new Map<string, Board>()

/** Elo of the given Riot player ids (null = not on eloshowdown). `limited`: the hourly quota ran out,
 *  some players are missing. Throws when eloshowdown is not reachable at all. */
export async function loadElo(ids: string[]): Promise<{ elo: Map<string, PlayerElo | null>; limited: boolean }> {
  let limited = false
  try {
    if (!season) {
      const meta = await eloApi({ op: 'meta' })
      season = str((meta.data as { current_season_slug?: unknown } | undefined)?.current_season_slug)
      if (!meta.ok || !season) throw new Error(meta.error || 'eloshowdown not reachable')
    }
    for (const id of ids) {
      if (lookups.has(id)) continue
      const res = await eloApi({ op: 'lookup', id })
      if (res.ok) lookups.set(id, lookupFrom(res.data))
      else if (res.status === 404) lookups.set(id, null)
    }
    const slugs = new Set(ids.map((id) => lookups.get(id)?.communitySlug).filter((s): s is string => !!s))
    for (const slug of slugs) {
      if (boards.has(slug)) continue
      const res = await eloApi({ op: 'leaderboard', season, community: slug })
      if (res.ok) boards.set(slug, boardFrom(res.data))
    }
  } catch (e) {
    if (!(e instanceof EloLimited)) throw e
    limited = true
  }
  const elo = new Map<string, PlayerElo | null>()
  for (const id of ids) {
    if (!lookups.has(id)) continue
    const look = lookups.get(id)!
    elo.set(id, look ? playerElo(look, look.communitySlug ? boards.get(look.communitySlug) : undefined) : null)
  }
  return { elo, limited }
}
