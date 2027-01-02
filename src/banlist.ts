import type { Card } from './types'
import { displayCardName } from './deckHelpers.ts'

export type BanStatus = 'banned' | 'banned2v2' | null

/** The first day of the newest bans below and the newest set that day. Tournament results and deck lists from before it
 *  show a game that is gone (scripts/bake_meta.mjs, bake_toplists.mjs): a new ban list needs a new day here. */
export const BANS = { from: '2026-11-23', set: 'Radiance' }

/** Normalize for ban-list matching (display name form). */
function normKey(s: string) {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Official Standard Constructed bans, which also apply to 2v2 (Rules Hub 2026-09-18, Radiance ban list
 * announced 2026-11-13, effective 2026-11-23).
 * Keys = normalized displayCardName (`name` + optional `, subtitle`).
 * Match all printings/promos of that name — not a single id.
 */
const STANDARD_BANNED = new Set(
  [
    'Called Shot',
    'Ekko, Recurrent',
    'Draven, Vanquisher',
    'Fight or Flight',
    'Scrapheap',
    'Stealthy Pursuer',
    'Stacked Deck',
    "The Arena's Greatest",
    "Aspirant's Climb",
    'The Dreaming Tree',
    // Rules Hub short form
    'Dreaming Tree',
    'Obelisk of Power',
    "Reaver's Row",
    // Radiance ban list (effective 2026-11-23)
    'Riven, Broken Blade',
    "Zhonya's Hourglass",
    'Stellacorn Herder',
    'Nocturne, Horrifying',
    'Rhasa the Sunderer',
    'Brynhir Thundersong',
    'Dazzling Aurora',
    'Baited Hook',
    "Emperor's Dais",
    'Star Spring',
  ].map(normKey),
)

/**
 * Extra 2v2-only bans. Catalog: legend `Master Yi, Wuju Bladesman` (ids ogs-019-024 / ogs-019-p,
 * "Wuju Bladesman, Starter" before legends carried their champion). Also accept Rules Hub aliases.
 */
const BANNED_2V2 = new Set(
  [
    'Wuju Bladesman',
    'Wuju Bladesman, Starter',
    'Master Yi, Wuju Bladesman',
  ].map(normKey),
)

export function banStatus(c: Card): BanStatus {
  const disp = normKey(displayCardName(c))
  const nameOnly = normKey(c.name)
  if (STANDARD_BANNED.has(disp) || STANDARD_BANNED.has(nameOnly)) return 'banned'
  if (BANNED_2V2.has(disp) || BANNED_2V2.has(nameOnly)) return 'banned2v2'
  return null
}
