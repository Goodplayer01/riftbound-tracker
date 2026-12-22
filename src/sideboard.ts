/** Sideboard planner of the Matchup view: what tournament lists of the opposing Legend run
 *  (public/toplists.json, baked by scripts/bake_toplists.mjs from Riot's tournament articles, loaded live
 *  from main), which of the deck's cards that makes better or worse, and the player's own swap plan. */

import { displayCardName } from './deckHelpers.ts'
import { loadLiveJson } from './liveJson.ts'
import type { Card, SidePlan } from './types'

/** [lists that run it, copies over all lists] */
export type ListCount = [number, number]
export type TopLegend = { n: number; from: string; to: string; main: Record<string, ListCount>; side: Record<string, ListCount>; bf: Record<string, ListCount> }
export type ToplistsFile = { updatedAt: string; source: string; lists: number; legends: Record<string, TopLegend> }

function isToplistsFile(x: unknown): x is ToplistsFile {
  const f = x as ToplistsFile
  return !!f && !!f.legends && typeof f.legends === 'object'
}

let cached: Promise<ToplistsFile | null> | null = null

/** Live copy from main (once per app start), the bundled file when offline. */
export function loadToplists(): Promise<ToplistsFile | null> {
  cached ??= loadLiveJson('toplists.json', isToplistsFile)
  cached.then((f) => { if (!f) cached = null })
  return cached
}

export type PlayedCard = { name: string; share: number }

/** Cards by the share of the lists that run them, most common first. */
export function mostPlayed(counts: Record<string, ListCount>, lists: number, limit = 12): PlayedCard[] {
  return Object.entries(counts)
    .map(([name, [n]]) => ({ name, share: n / lists }))
    .sort((a, b) => b.share - a.share || a.name.localeCompare(b.name))
    .slice(0, limit)
}

/** How a card can catch you out: face down for 0 later, any time (also in your turn), or their turn and showdowns. */
export type TrickKind = 'hidden' | 'reaction' | 'action'

/** Keywords at line start only, so a card that merely mentions [Reaction] in its prose is no trick. */
export function trickKind(text: string): TrickKind | null {
  if (/(^|\n)\[Hidden\]/.test(text)) return 'hidden'
  if (/(^|\n)\[(Reaction|Quick-Draw|Ambush)\]/.test(text)) return 'reaction'
  if (/(^|\n)\[Action\]/.test(text)) return 'action'
  return null
}

export type Trick = PlayedCard & { kind: TrickKind }

/** Tricks in at least `minShare` of the lists' Main Decks, most common first. */
export function typicalTricks(top: TopLegend, textOf: (name: string) => string, minShare = 0.25, limit = 8): Trick[] {
  return mostPlayed(top.main, top.n, Infinity).flatMap((p) => {
    const kind = p.share >= minShare ? trickKind(textOf(p.name)) : null
    return kind ? [{ ...p, kind }] : []
  }).slice(0, limit)
}

/** Rules text without the reminders in parentheses, which name things the card does not do. */
const plain = (text: string) => text.replace(/ ?\([^()]*\)/g, '')

/** What an answer card needs the opponent to play. */
export type Target = 'gear' | 'spells' | 'trash' | 'small' | 'big'

const isUnit = (c: Card) => c.types.includes('Unit')
const COUNTS: Record<Target, (c: Card, text: string) => boolean> = {
  gear: (c) => c.types.includes('Gear'),
  spells: (c) => c.types.includes('Spell'),
  trash: (_c, text) => /\byour trash\b|\[Flow\]/i.test(text),
  small: (c, text) => (isUnit(c) && (c.might ?? 9) <= 3) || /\bunit tokens?\b/i.test(text),
  big: (c) => isUnit(c) && (c.might ?? 0) >= 5,
}

/** Average copies in the Main Deck: at most `low` makes an answer weak, at least `high` makes it strong. Taken
 *  from the spread over all Legends (Dec 2026: about the lowest and the highest quarter). Hard removal is
 *  never called weak, it also hits small units. */
export const LIMITS: Record<Target, { low: number; high: number }> = {
  gear: { low: 2, high: 6 },
  spells: { low: 10, high: 20 },
  trash: { low: 1, high: 4 },
  small: { low: 8, high: 15 },
  big: { low: -1, high: 6 },
}

export type Profile = Record<Target, number>

/** What the average list of a Legend plays, in copies per Main Deck. */
export function opponentProfile(top: TopLegend, cardOf: (name: string) => Card | undefined, textOf: (c: Card) => string): Profile {
  const sum: Profile = { gear: 0, spells: 0, trash: 0, small: 0, big: 0 }
  for (const [name, [, copies]] of Object.entries(top.main)) {
    const c = cardOf(name)
    if (!c) continue
    const text = plain(textOf(c))
    for (const k of Object.keys(COUNTS) as Target[]) if (COUNTS[k](c, text)) sum[k] += copies / top.n
  }
  return sum
}

const ANSWERS: [Target, RegExp][] = [
  // "Kill a gear", "move an enemy gear", "Kill all gear", "Give a gear [Temporary]", but not "return a gear from your trash"
  ['gear', /\b(kill|return|banish|move|choose|give) (a|an enemy|all) (unit or (a )?)?gear\b(?! from)|\bor a gear\b|\ball units and gear\b|\bkills one of their gear\b|\bopponent plays a gear\b/i],
  ['spells', /\bcounter (a|an enemy) spell\b|\bprevent all spell\b|\bcan't be chosen by enemy spells\b|\benemy spells cost\b/i],
  ['trash', /\bopponents?'s? trash(es)?\b|\bcards from (a trash|trashes)\b/i],
  ['small', /\bdeal [1-4] to (all|each|up to (two|three))\b|\benemy units -\d|\bunits? (at a battlefield )?with [1-3] \[S\] or less\b/i],
  ['big', /(?<!you )\b(kill|return) (a|an enemy) unit\b(?![^.]*(or less|from your trash))/i],
]

const DOMAIN_HATE = /\b(?:enemy|an?) (Fury|Calm|Mind|Body|Chaos|Order) (?:unit|spell|card|gear)\b/

export type Verdict = 'good' | 'bad'
export type Advice = { verdict: Verdict; target: Target; count: number } | { verdict: Verdict; domain: string }

/**
 * Is this card a good or a bad answer to the opponent? Null when its text is no answer to anything counted
 * here or the count is ordinary: then only the player can tell. Cards against one domain are plain yes or no.
 */
export function adviceFor(card: Pick<Card, 'types'>, text: string, oppDomains: string[], profile: Profile | null): Advice | null {
  const rules = plain(text)
  const domain = DOMAIN_HATE.exec(rules)?.[1]
  if (domain) return { verdict: oppDomains.includes(domain) ? 'good' : 'bad', domain }
  if (!profile) return null
  const hits = ANSWERS.filter(([, re]) => re.test(rules)).map(([target]) => ({ target, count: profile[target] }))
  const good = hits.find((h) => h.count >= LIMITS[h.target].high)
  if (good) return { verdict: 'good', ...good }
  // A card with several uses is only dead when none of them has a target. Units still fight, so they are
  // only called weak when they are played for the gear they kill.
  const dead = (h: { target: Target; count: number }) => h.count <= LIMITS[h.target].low && (!card.types.includes('Unit') || h.target === 'gear')
  if (hits.length && hits.every(dead)) return { verdict: 'bad', ...hits[0] }
  return null
}

export type SwapLine = { name: string; card: Card; qty: number }

/** Copies per card name in one part of the deck; prints of a card are one line. */
export function swapLines(cards: { card: Card; qty: number }[]): SwapLine[] {
  const m = new Map<string, SwapLine>()
  for (const { card, qty } of cards) {
    const name = displayCardName(card)
    const line = m.get(name)
    if (line) line.qty += qty
    else m.set(name, { name, card, qty })
  }
  return [...m.values()]
}

const fitCounts = (raw: unknown, lines: SwapLine[]) => {
  const out: Record<string, number> = {}
  for (const { name, qty } of lines) {
    const n = Math.min(Math.floor(Number((raw as Record<string, unknown> | null | undefined)?.[name]) || 0), qty)
    if (n > 0) out[name] = n
  }
  return out
}

/** A stored plan as far as the deck still holds its cards, so an edited deck never shows swaps it cannot make. */
export function fitPlan(raw: Partial<SidePlan> | undefined, main: SwapLine[], side: SwapLine[], battlefields: string[]): SidePlan {
  const bf = (x: unknown) => (typeof x === 'string' && battlefields.includes(x) ? x : undefined)
  return {
    out: fitCounts(raw?.out, main),
    in: fitCounts(raw?.in, side),
    first: bf(raw?.first),
    second: bf(raw?.second),
    note: typeof raw?.note === 'string' ? raw.note : '',
  }
}

export const swapCount = (counts: Record<string, number>) => Object.values(counts).reduce((s, n) => s + n, 0)

export function isEmptyPlan(p: SidePlan) {
  return !swapCount(p.in) && !swapCount(p.out) && !p.first && !p.second && !p.note.trim()
}
