/** The player's official matches (playriftbound.com, before that the UVS platform) from eloshowdown.com's
 *  public API: Riot has no public match history, eloshowdown collects the results once a day. Picked by
 *  name once (`rb.player.v1`), then loaded at every start. No Legends and no game score, only who won. */
import { EloLimited, TIERS, eloApi, type EloTier } from './elo.ts'

export type OfficialPlayer = { id: number; name: string; community: string | null; country: string | null }

/** One match: `won` : `lost` is 1:0, 0:1 or 0:0 for a draw, so the helpers in games.ts work on it. */
export type OfficialMatch = { id: number; at: string; opp: string; won: number; lost: number; elo: number; change: number }

/** Place in the own community this season; null in the file when the player has none. */
export type OfficialRank = { tier: EloTier; rank: number; ranked: number }

/** The last loaded history (`rb.official.v1`, a cache: left out of backups). */
export type OfficialFile = { player: number; at: number; matches: OfficialMatch[]; rank: OfficialRank | null }

/** Shortest name the search accepts. */
export const MIN_NAME = 3

const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
const int = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null)

/** What to search for: the name without the Riot tag ("Name#EUW"), which eloshowdown does not know. */
export function searchName(raw: string) {
  return raw.split('#')[0].trim().slice(0, 80)
}

export function playersFrom(data: unknown): OfficialPlayer[] {
  return (Array.isArray(data) ? data : []).flatMap((p) => {
    const id = int(p?.id)
    const name = str(p?.display_name)
    return id == null || !name ? [] : [{ id, name, community: str(p.primary_community), country: str(p.country) }]
  })
}

const SCORE: Record<string, [number, number]> = { win: [1, 0], loss: [0, 1], draw: [0, 0] }

/** Newest first; the matches of one event share its start time and are in the order they were played. */
export function matchesFrom(data: unknown): OfficialMatch[] {
  const points = (data as { points?: unknown } | null)?.points
  return (Array.isArray(points) ? points : []).flatMap((p) => {
    const id = int(p?.match_id)
    const score = SCORE[p?.result]
    if (id == null || !score || typeof p.date !== 'string' || Number.isNaN(Date.parse(p.date))) return []
    return [{ id, at: p.date, opp: str(p.opponent_name) ?? '', won: score[0], lost: score[1], elo: int(p.elo_after) ?? 0, change: int(p.elo_change) ?? 0 }]
  }).sort((a, b) => Date.parse(b.at) - Date.parse(a.at) || b.id - a.id)
}

export function rankFrom(data: unknown): OfficialRank | null {
  const d = data as Record<string, unknown> | null
  const rank = int(d?.rank_in_community)
  const ranked = int(d?.total_ranked)
  const tier = d?.is_placement === true ? 'placement' : TIERS.find((t) => t === d?.tier)
  return rank && ranked && tier ? { tier, rank, ranked } : null
}

/** One entry per event, in the order of the list. */
export function byEvent(matches: OfficialMatch[]) {
  const m = new Map<string, OfficialMatch[]>()
  for (const x of matches) m.set(x.at, [...(m.get(x.at) || []), x])
  return [...m].map(([at, list]) => ({ at, list, change: list.reduce((s, x) => s + x.change, 0) }))
}

/** Players whose name contains the text. */
export async function searchPlayers(name: string): Promise<OfficialPlayer[]> {
  const res = await eloApi({ op: 'search', q: searchName(name) })
  if (!res.ok) throw new Error(res.error || 'eloshowdown not reachable')
  return playersFrom(res.data)
}

/** The whole history plus this season's place. Throws when eloshowdown is not reachable or its hourly limit is used up. */
export async function loadOfficial(player: number): Promise<OfficialFile> {
  const history = await eloApi({ op: 'history', player })
  if (!history.ok) throw new Error(history.error || 'eloshowdown not reachable')
  // The place is a bonus: without it (no match this season) the history still counts.
  const rank = await eloApi({ op: 'rank', player }).catch(() => null)
  return { player, at: Date.now(), matches: matchesFrom(history.data), rank: rank?.ok ? rankFrom(rank.data) : null }
}

export const isLimited = (e: unknown) => e instanceof EloLimited
