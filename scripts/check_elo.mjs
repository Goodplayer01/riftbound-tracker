// Checks for src/elo.ts: eloshowdown tiers and response parsing.
import { boardFrom, eloTier, lookupFrom, playerElo } from '../src/elo.ts'

function eq(a, b, what) {
  if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${what}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`)
}

// Tiers by rank in the community (eloshowdown FAQ), Placement under 10 matches.
eq(eloTier(1, 200, 30), 'challenger', 'challenger')
eq(eloTier(4, 200, 30), 'grandmaster', 'grandmaster')
eq(eloTier(8, 200, 30), 'master', 'master')
eq(eloTier(20, 200, 30), 'diamond', 'diamond 10%')
eq(eloTier(45, 200, 30), 'emerald', 'emerald 22.5%')
eq(eloTier(80, 200, 30), 'platinum', 'platinum 40%')
eq(eloTier(106, 202, 30), 'gold', 'gold (LeViper on eloshowdown: gold)')
eq(eloTier(170, 200, 30), 'silver', 'silver 85%')
eq(eloTier(190, 200, 30), 'bronze', 'bronze 95%')
eq(eloTier(200, 200, 30), 'iron', 'iron')
eq(eloTier(1, 200, 9), 'placement', 'placement')

// Lookup: anonymous or broken answers count as "not on eloshowdown".
const look = lookupFrom({ id: 154538, display_name: 'LeViper', is_anonymous: false, primary_community: 'Cologne', primary_community_slug: 'cologne', lifetime_wins: 10, lifetime_losses: 13, lifetime_draws: 1 })
eq(look, { playerId: 154538, community: 'Cologne', communitySlug: 'cologne', wins: 10, losses: 13, draws: 1 }, 'lookup')
eq(lookupFrom({ id: 1, is_anonymous: true }), null, 'anonymous')
eq(lookupFrom({ detail: 'No player' }), null, 'not found')

// Leaderboard rows by player id; a player off the board keeps W-L-D but no Elo.
const board = boardFrom([
  { rank: 1, player_id: 42111, current_elo: 1319, total_matches: 51 },
  { rank: 2, player_id: 154538, current_elo: 1254, total_matches: 33 },
  { rank: 3, player_id: 7, current_elo: 'x' },
])
eq(board.ranked, 2, 'ranked')
eq(playerElo(look, board), { elo: 1254, rank: 2, ranked: 2, tier: 'grandmaster', community: 'Cologne', wins: 10, losses: 13, draws: 1 }, 'on board')
eq(playerElo({ ...look, playerId: 99 }, board).elo, null, 'off board')
eq(playerElo(look, undefined).tier, null, 'no board')
eq(boardFrom(null).rows.size, 0, 'empty board')

console.log('check_elo ok')
