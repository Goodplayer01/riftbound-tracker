/** Sideboard planner of the Matchup view: what tournament lists of the opposing Legend run (public/toplists.json, baked by
 *  scripts/bake_toplists.mjs from the lists Riot published since the newest ban list, loaded live from main), which of the
 *  deck's cards that makes better or worse, and the player's own swap plan. */

import { banStatus } from './banlist.ts'
import { SECTION_CAPS, cardFitsSection, cardMatchesLegendDomains, displayCardName } from './deckHelpers.ts'
import { live } from './liveJson.ts'
import type { Card, SidePlan } from './types'

/** [lists that run it, copies over all lists] */
export type ListCount = [number, number]
/** `n` lists of a Legend from the days `from` to `to`; `rank` is the best place one of them took, if the article says. */
export type TopLegend = { n: number; from: string; to: string; rank?: number; main: Record<string, ListCount>; side: Record<string, ListCount>; bf: Record<string, ListCount> }
/** `since`: the day of the ban list, nothing in the file is older. */
export type ToplistsFile = { updatedAt: string; source: string; since: string; articles: { date: string; title: string; url: string }[]; lists: number; legends: Record<string, TopLegend> }

/** A file without `since` is from before version 3.0.11 and holds lists of decks that are banned by now. */
function isToplistsFile(x: unknown): x is ToplistsFile {
  const f = x as ToplistsFile
  return !!f && typeof f.since === 'string' && Array.isArray(f.articles) && !!f.legends && typeof f.legends === 'object'
}

export const toplistsFile = live('toplists.json', isToplistsFile)

/** A card in the lists of a Legend: how many copies those with it run, and how many of the lists have it. */
export type ListedCard = { name: string; copies: number; share: number }

/** The lists of a Legend as one: what at least `minShare` of them run, the most common cards first. */
export function asOneList(counts: Record<string, ListCount>, lists: number, minShare = 0): ListedCard[] {
  return Object.entries(counts)
    .map(([name, [n, copies]]) => ({ name, copies: Math.round(copies / n), share: n / lists }))
    .filter((c) => c.share >= minShare)
    .sort((a, b) => b.share - a.share || b.copies - a.copies || a.name.localeCompare(b.name))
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
 *  from the spread over all Legends (lists since the ban of Nov 2026: about the lowest and the highest quarter). Hard
 *  removal is never called weak, it also hits small units. */
export const LIMITS: Record<Target, { low: number; high: number }> = {
  gear: { low: 2, high: 7 },
  spells: { low: 10, high: 19 },
  trash: { low: 1, high: 4 },
  small: { low: 9, high: 16 },
  big: { low: -1, high: 7 },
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
  // "Kill a gear", "kill up to one gear", "Kill all gear", "Give a gear [Temporary]", but not "return a gear from your trash"
  ['gear', /\b(kill|return|banish|move|choose|give) (a|an enemy|all|up to one) (unit or (a )?)?gear\b(?! from)|\bor a gear\b|\ball units and gear\b|\bkills one of their gear\b|\bopponent plays a gear\b/i],
  ['spells', /\bcounter (a|an enemy) spell\b|\bprevent all spell\b|\bcan't be chosen by enemy spells\b|\benemy spells cost\b/i],
  ['trash', /\bopponents?'s? trash(es)?\b|\bcards from (a trash|trashes)\b/i],
  ['small', /\bdeal [1-4] to (all|each|up to (two|three))\b|\benemy units -\d|\bunits? (at a battlefield )?with [1-3] \[S\] or less\b/i],
  ['big', /(?<!you )\b(kill|return) (a|an enemy) unit\b(?![^.]*(or less|from your trash))|\bkill all units\b|\bdeal ([5-9]|1\d) to (a|an enemy|all|each of up to (two|three)) units?\b/i],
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

/** Whether tournament lists up to a day could already run a card: its set shows up in lists that old. Cards of a
 *  newer set are in no list because they were not out yet, which says nothing about them. */
export function knownCards(file: ToplistsFile, cardOf: (name: string) => Card | undefined): (c: Card, until: string) => boolean {
  const first = new Map<string, string>()
  for (const { to, main, side } of Object.values(file.legends)) {
    for (const name of [...Object.keys(main), ...Object.keys(side)]) {
      const set = cardOf(name)?.set
      if (set && !(first.get(set)! <= to)) first.set(set, to)
    }
  }
  return (c, until) => first.get(c.set)! <= until
}

/** A card the deck lacks, for the Main Deck or the sideboard, and the copies it would replace (fewer than
 *  `qty` when there is room). `runs` of `of` lists play it `where`: in the own Legend's Main Deck or sideboard, or
 *  in the sideboards of all other Legends. */
export type Suggestion = {
  name: string
  card: Card
  to: 'main' | 'side'
  qty: number
  advice: Advice | null
  runs: number
  of: number
  where: 'main' | 'side' | 'others'
  instead: { name: string; qty: number }[]
}

/** An answer the own Legend's lists do not play must be in at least this many sideboards of other Legends. */
const MIN_OTHERS = 3
const COPIES = 3
/** A card only makes room for one that clearly more of the own lists run (share of the lists). */
const CLEARLY = 0.25

/**
 * Cards worth adding to the deck against one Legend, best first. Only cards from tournament lists that the deck
 * may play: what most lists of the own Legend run, and answers to what the opponent plays. Every one takes the
 * place of the deck's cards that fewer of these lists run, never of a good answer or of a card newer than the lists.
 */
export function suggestCards({ legend, champion, main, side, file, cardOf, known, advise, limit = 5 }: {
  legend: Card
  /** full name of the chosen champion, which counts toward the copy limit */
  champion?: string
  main: SwapLine[]
  side: SwapLine[]
  file: ToplistsFile
  cardOf: (name: string) => Card | undefined
  known: ReturnType<typeof knownCards>
  advise: (c: Card) => Advice | null
  limit?: number
}): Suggestion[] {
  const own = file.legends[displayCardName(legend)]
  const held = new Map<string, number>(champion ? [[champion, 1]] : [])
  for (const l of [...main, ...side]) held.set(l.name, (held.get(l.name) || 0) + l.qty)

  const others = new Map<string, ListCount>()
  let otherLists = 0
  for (const top of Object.values(file.legends)) {
    if (top === own) continue
    otherLists += top.n
    for (const [name, [n, copies]] of Object.entries(top.side)) {
      const [a, b] = others.get(name) || [0, 0]
      others.set(name, [a + n, b + copies])
    }
  }

  const found: (Suggestion & { share: number })[] = []
  for (const name of new Set([...Object.keys(own?.main || {}), ...Object.keys(own?.side || {}), ...others.keys()])) {
    const inMain = own?.main[name]
    const inSide = own?.side[name]
    const other = others.get(name)
    if (!inMain && !inSide && (other?.[0] ?? 0) < MIN_OTHERS) continue
    const card = cardOf(name)
    if (!card || !cardFitsSection(card, 'main') || !cardMatchesLegendDomains(card, legend.domains) || banStatus(card) === 'banned') continue
    // Signature cards belong to one champion, which the data does not name: only the own lists prove them legal.
    if (!inMain && !inSide && card.superTypes?.includes('Signature')) continue
    const advice = advise(card)
    if (advice?.verdict === 'bad') continue
    const mainShare = inMain ? inMain[0] / own.n : 0
    const sideShare = inSide ? inSide[0] / own.n : 0
    const to = mainShare >= 0.5 && mainShare >= sideShare ? 'main' : advice || sideShare >= 0.5 ? 'side' : null
    if (!to) continue
    const where = to === 'main' ? 'main' : inSide ? 'side' : other ? 'others' : 'main'
    const [runs, copies] = { main: inMain, side: inSide, others: other }[where]!
    const qty = Math.min(COPIES, Math.max(1, Math.round(copies / runs))) - (held.get(name) || 0)
    if (qty <= 0) continue
    found.push({ name, card, to, qty, advice, runs, of: where === 'others' ? otherLists : own.n, where, instead: [], share: where === 'others' ? 0 : runs / own.n })
  }
  found.sort((a, b) => Number(!!b.advice) - Number(!!a.advice) || b.share - a.share || b.runs - a.runs || a.name.localeCompare(b.name))

  return (['main', 'side'] as const).flatMap((to) => {
    const lines = to === 'main' ? main : side
    let room = SECTION_CAPS[to === 'main' ? 'main' : 'sideboard'] - lines.reduce((s, l) => s + l.qty, 0)
    const weakest = lines
      .filter((l) => own && known(l.card, own.to) && advise(l.card)?.verdict !== 'good')
      .map((l) => ({ name: l.name, left: l.qty, share: (own[to][l.name]?.[0] ?? 0) / own.n }))
      .sort((a, b) => a.share - b.share)
    const out: Suggestion[] = []
    for (const { share, ...s } of found) {
      if (s.to !== to || out.length >= limit) continue
      let need = s.qty - Math.max(0, Math.min(room, s.qty))
      room -= s.qty - need
      for (const w of weakest) {
        const n = Math.min(need, w.left)
        if (n <= 0 || !(w.share + CLEARLY <= share || (s.advice && w.share < 0.5))) continue
        w.left -= n
        need -= n
        s.instead.push({ name: w.name, qty: n })
      }
      // Without lists of the own Legend nobody can say what is weakest: then only the card is named.
      if (own) s.qty -= need
      if (s.qty > 0) out.push(s)
    }
    return out
  })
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
