import type { Card, Deck, DeckCard, DeckSection } from './types'
import { listed, loadLang, t } from './i18n.ts'

export const SECTION_ORDER: DeckSection[] = [
  'legend',
  'champion',
  'main',
  'battlefield',
  'rune',
  'sideboard',
]

const NAME_COPY_SECTIONS: DeckSection[] = ['champion', 'main', 'sideboard']
const NAME_COPY_LIMIT = 3
const BATTLEFIELD_NAME_COPY_LIMIT = 1

export const SECTION_CAPS: Record<DeckSection, number> = {
  legend: 1,
  champion: 1,
  main: 39,
  battlefield: 3,
  sideboard: 10,
  rune: 12,
}

export const SECTION_LABEL: Record<DeckSection, string> = {
  legend: 'Legend',
  champion: 'Champion',
  main: 'Main Deck',
  battlefield: 'Battlefields',
  sideboard: 'Sideboard',
  rune: 'Runes',
}

/** Where work on an opened deck goes on: what the rest waits for first, else the Main Deck. */
export function startSection(cards: DeckCard[]): DeckSection {
  return (['legend', 'champion'] as const).find((s) => sectionCount(cards, s) < SECTION_CAPS[s]) ?? 'main'
}

export function displayCardName(c: Card) {
  return c.subtitle ? `${c.name}, ${c.subtitle}` : c.name
}

export function inferSection(c: Card): DeckSection {
  const types = c.types || []
  const supers = c.superTypes || []
  if (types.includes('Legend')) return 'legend'
  if (types.includes('Battlefield')) return 'battlefield'
  if (types.includes('Rune')) return 'rune'
  if (supers.includes('Champion') && !types.includes('Legend')) return 'champion'
  return 'main'
}

export function cardFitsSection(c: Card, section: DeckSection): boolean {
  const types = c.types || []
  const supers = c.superTypes || []
  const isLegend = types.includes('Legend')
  const isBf = types.includes('Battlefield')
  const isRune = types.includes('Rune')
  const isToken = types.includes('Token') || supers.includes('Token')
  // Champion Unit = Unit + superType Champion (not Legend). Chosen Champion slot
  // is separate; additional Champion Unit copies are legal in Main Deck / Sideboard.
  const isChamp = supers.includes('Champion') && !isLegend

  if (section === 'legend') return isLegend
  if (section === 'champion') return isChamp
  if (section === 'battlefield') return isBf
  if (section === 'rune') return isRune
  // main / sideboard: Units (incl. Champion Units), Spells, Gear — not Legend/BF/Rune/Token
  if (isLegend || isBf || isRune || isToken) return false
  return types.some((t) => t === 'Unit' || t === 'Spell' || t === 'Gear') || types.length > 0
}

export function sectionOf(dc: DeckCard): DeckSection {
  return dc.section || 'main'
}

/** One card for deck ownership: every print with the same name, title and type (alt art, overnumbered,
 *  signed, reprints such as Kai'Sa from Origins in a later set) counts as the same card. */
export function cardKey(c: Card) {
  return `${c.name}|${c.subtitle || ''}|${(c.types || []).join('/')}`.toLowerCase()
}

/** Deck lines in deck order, but every print of a card right after its first one, so an alt art added
 *  later sits next to the base card instead of at the end. */
export function groupPrints<T extends { id: string }>(lines: T[], byId: Map<string, Card>): T[] {
  const keyOf = (l: T) => { const c = byId.get(l.id); return c ? cardKey(c) : l.id }
  const order = new Map<string, number>()
  lines.forEach((l, i) => { if (!order.has(keyOf(l))) order.set(keyOf(l), i) })
  return lines.map((l, i) => ({ l, i })).sort((a, b) => order.get(keyOf(a.l))! - order.get(keyOf(b.l))! || a.i - b.i).map((x) => x.l)
}

/** Runs of neighbouring lines that are prints of one card (at least two), as [first, last] indexes. The
 *  share image shows every print with its own count and frames each run. Expects `groupPrints` order. */
export function printRuns(lines: { id: string }[], byId: Map<string, Card>): [number, number][] {
  const keyOf = (id: string) => { const c = byId.get(id); return c ? cardKey(c) : id }
  const out: [number, number][] = []
  for (let i = 0; i < lines.length; ) {
    let j = i
    while (j + 1 < lines.length && keyOf(lines[j + 1].id) === keyOf(lines[i].id)) j++
    if (j > i) out.push([i, j])
    i = j + 1
  }
  return out
}

/** Grid places [col, row] for the share image: the prints of one card never break across rows (only a run
 *  wider than a whole row still wraps). */
export function printSlots(lines: { id: string }[], byId: Map<string, Card>, cols: number) {
  const runEnd = new Map(printRuns(lines, byId))
  const slots: [number, number][] = []
  let col = 0
  let row = 0
  for (let i = 0; i < lines.length; ) {
    const len = (runEnd.get(i) ?? i) - i + 1
    if (col > 0 && col + len > cols) { col = 0; row++ }
    for (let k = 0; k < len; k++) {
      if (col === cols) { col = 0; row++ }
      slots.push([col++, row])
    }
    i += len
  }
  return { slots, rows: lines.length ? row + 1 : 0 }
}

export function migrateDeck(d: Deck, byId: Map<string, Card>): Deck {
  let changed = false
  const cards = d.cards.map((dc) => {
    if (dc.section) return dc
    changed = true
    const c = byId.get(dc.id)
    return { ...dc, section: c ? inferSection(c) : ('main' as DeckSection) }
  })
  return changed ? { ...d, cards } : d
}

export function printScore(c: Card): number {
  let s = 0
  const code = c.code.toLowerCase()
  const set = c.set.toLowerCase()
  // Imports should resolve to the ordinary numbered print, not promos or
  // special-set rows that happen to share the same display name.
  if (set.endsWith('-nn')) s -= 30
  // A code with a third part is a promo: OGN-001-P, OGN-246-RELEASE, SFD-051-TOP8.
  if (code.split('-').length > 2) s -= 30
  if (c.signed) s -= 20
  if (c.overnumbered) s -= 10
  if (c.altArt) s -= 5
  if ((c.types || []).includes('Token') || (c.superTypes || []).includes('Token')) s -= 8
  return s
}

function norm(s: string) {
  return s.toLowerCase().replace(/\s+/g, ' ').trim()
}

/** Name for the copy limit: the full name with title, so "Evelynn, in Control" and "Evelynn, Entrancing"
 *  are different cards (3 of each), while alt arts and reprints of one card share their 3 copies. */
export function copyName(c: Card) {
  return norm(displayCardName(c))
}

/** Sections whose cards count toward the copy limit and show where else a card sits. */
export const SPLIT_SECTIONS = ['champion', 'main', 'sideboard'] as const
export type SplitSection = (typeof SPLIT_SECTIONS)[number]

/** Copies of each card per section (champion, main deck, sideboard), keyed by `copyName` so every print
 *  counts, like the copy limit. A deck row uses it to name the copies in the other sections. */
export function copiesBySection(cards: DeckCard[], byId: Map<string, Card>) {
  const out = new Map<string, Partial<Record<SplitSection, number>>>()
  for (const dc of cards) {
    const sec = sectionOf(dc)
    const c = byId.get(dc.id)
    if (!c || !(SPLIT_SECTIONS as readonly DeckSection[]).includes(sec) || dc.qty <= 0) continue
    const e = out.get(copyName(c)) || {}
    e[sec as SplitSection] = (e[sec as SplitSection] || 0) + dc.qty
    out.set(copyName(c), e)
  }
  return out
}

export function sectionCount(cards: DeckCard[], section: DeckSection) {
  return cards.filter((c) => sectionOf(c) === section).reduce((s, c) => s + c.qty, 0)
}

/** True when every section is at its cap (1/1, 1/1, 39/39, 3/3, 12/12, 10/10). */
export function isDeckComplete(cards: DeckCard[]) {
  return SECTION_ORDER.every((sec) => sectionCount(cards, sec) >= SECTION_CAPS[sec])
}

/** Sections that require exactly one Legend before building (Battlefields exempt). */
export const SECTIONS_NEED_LEGEND: DeckSection[] = ['champion', 'main', 'sideboard', 'rune']

export function sectionNeedsLegend(section: DeckSection): boolean {
  return SECTIONS_NEED_LEGEND.includes(section)
}

/** True if card has no real domain / only Colorless (Battlefields etc.). */
export function isColorlessCard(c: Card): boolean {
  const domains = c.domains || []
  if (domains.length === 0) return true
  return domains.every((d) => d === 'Colorless')
}

/** Non-Colorless domains that must be covered by Legend identity (103.1.b). */
export function cardDomainIdentity(c: Card): string[] {
  return (c.domains || []).filter((d) => d && d !== 'Colorless')
}

/**
 * Official Domain Identity (103.1.b.3–4): every non-Colorless domain on the card
 * must be included in the Legend's domains. Colorless cards always match.
 */
export function cardMatchesLegendDomains(c: Card, legendDomains: string[]): boolean {
  if (isColorlessCard(c)) return true
  const cardDoms = cardDomainIdentity(c)
  if (cardDoms.length === 0) return true
  return cardDoms.every((d) => legendDomains.includes(d))
}

/** Domains of the deck's Legend (first legend entry), or null if none. */
export function getLegendDomains(deckCards: DeckCard[], byId: Map<string, Card>): string[] | null {
  const legendEntry = deckCards.find((dc) => sectionOf(dc) === 'legend')
  if (!legendEntry) return null
  const c = byId.get(legendEntry.id)
  if (!c) return null
  return cardDomainIdentity(c)
}

export function hasLegend(deckCards: DeckCard[]): boolean {
  return sectionCount(deckCards, 'legend') >= 1
}

/** Sections with hard cap 1 (qty steppers → trash; hide Add when full). */
export function isSingleSlotSection(section: DeckSection): boolean {
  return SECTION_CAPS[section] === 1
}

/**
 * Non-Colorless domains already present in Champion/Main/Sideboard/Runes.
 * A replacement Legend must cover all of these. Empty → any Legend OK
 * (Colorless-only leftovers, Battlefields-only, or empty gated sections).
 */
export function requiredDomainsFromDeck(deckCards: DeckCard[], byId: Map<string, Card>): string[] {
  const set = new Set<string>()
  for (const dc of deckCards) {
    const sec = sectionOf(dc)
    if (!sectionNeedsLegend(sec)) continue
    const c = byId.get(dc.id)
    if (!c) continue
    for (const d of cardDomainIdentity(c)) set.add(d)
  }
  return [...set].sort((a, b) => a.localeCompare(b))
}

/** Legend card domains include every required deck domain. */
export function legendCoversRequiredDomains(legend: Card, required: string[]): boolean {
  if (required.length === 0) return true
  const legendDoms = cardDomainIdentity(legend)
  return required.every((d) => legendDoms.includes(d))
}

export type AddBlockReason = 'type' | 'legend' | 'domain' | 'cap' | 'copies'

export type CanAddResult = { ok: true } | { ok: false; reason: AddBlockReason; message: string }

/** Hard gate: type fit, Legend-first (except Battlefields), domain identity, section cap. */
export function canAddToSection(
  deckCards: DeckCard[],
  card: Card,
  section: DeckSection,
  byId: Map<string, Card>,
  qtyToAdd = 1,
): CanAddResult {
  const lang = loadLang()
  if (!cardFitsSection(card, section)) {
    return { ok: false, reason: 'type', message: t(lang, 'deck.typeMismatch') }
  }
  const needsLeg = sectionNeedsLegend(section)
  if (needsLeg && !hasLegend(deckCards)) {
    return { ok: false, reason: 'legend', message: t(lang, 'decks.legendLocked') }
  }
  if (needsLeg) {
    const legendDomains = getLegendDomains(deckCards, byId)
    if (legendDomains && !cardMatchesLegendDomains(card, legendDomains)) {
      return { ok: false, reason: 'domain', message: t(lang, 'deck.domainMismatch') }
    }
  }
  // Replacement Legend must cover domains already used in gated sections
  if (section === 'legend') {
    const required = requiredDomainsFromDeck(deckCards, byId)
    if (!legendCoversRequiredDomains(card, required)) {
      return { ok: false, reason: 'domain', message: t(lang, 'deck.legendSwapDomains', { domains: listed(lang, required) }) }
    }
  }
  const count = sectionCount(deckCards, section)
  const cap = SECTION_CAPS[section]
  if (count + qtyToAdd > cap) {
    return { ok: false, reason: 'cap', message: t(lang, 'deck.capReached', { cap, section: SECTION_LABEL[section] }) }
  }

  // The three-copy pool is shared by Champion, Main Deck and Sideboard.
  // Runes are intentionally excluded: they have their own 12-card cap.
  if (NAME_COPY_SECTIONS.includes(section)) {
    const name = copyName(card)
    const currentNameQty = deckCards.reduce((sum, dc) => {
      const dcSection = sectionOf(dc)
      if (!NAME_COPY_SECTIONS.includes(dcSection)) return sum
      const c = byId.get(dc.id)
      return c && copyName(c) === name ? sum + dc.qty : sum
    }, 0)
    if (currentNameQty + qtyToAdd > NAME_COPY_LIMIT) {
      return { ok: false, reason: 'copies', message: t(lang, 'deck.copyLimit', { name: displayCardName(card) }) }
    }
  }

  // Battlefields have a section cap of three, but only one copy of each
  // battlefield name is allowed.
  if (section === 'battlefield') {
    const name = copyName(card)
    const currentNameQty = deckCards.reduce((sum, dc) => {
      if (sectionOf(dc) !== 'battlefield') return sum
      const c = byId.get(dc.id)
      return c && copyName(c) === name ? sum + dc.qty : sum
    }, 0)
    if (currentNameQty + qtyToAdd > BATTLEFIELD_NAME_COPY_LIMIT) {
      return { ok: false, reason: 'copies', message: t(lang, 'deck.battlefieldCopyLimit') }
    }
  }

  return { ok: true }
}

export type SanitizeResult = {
  cards: DeckCard[]
  trimmed: number
  copyRemoved: number
  battlefieldRemoved: number
  domainRemoved: number
  notice: string | null
}

/**
 * Trim excess beyond section caps and strip Champion/Main/Sideboard/Runes
 * that violate Legend domain identity. Battlefields are never domain-filtered.
 */
export function sanitizeDeckCards(deckCards: DeckCard[], byId: Map<string, Card>): SanitizeResult {
  let trimmed = 0
  let copyRemoved = 0
  let battlefieldRemoved = 0
  let domainRemoved = 0

  // 1) Cap trim per section (preserve order)
  const bySec = new Map<DeckSection, DeckCard[]>()
  for (const sec of SECTION_ORDER) bySec.set(sec, [])
  for (const dc of deckCards) {
    const sec = sectionOf(dc)
    const list = bySec.get(sec) || []
    list.push({ ...dc, section: sec })
    bySec.set(sec, list)
  }

  const capped: DeckCard[] = []
  for (const sec of SECTION_ORDER) {
    const list = bySec.get(sec) || []
    let remaining = SECTION_CAPS[sec]
    for (const dc of list) {
      if (remaining <= 0) {
        trimmed += dc.qty
        continue
      }
      if (dc.qty <= remaining) {
        capped.push(dc)
        remaining -= dc.qty
      } else {
        trimmed += dc.qty - remaining
        capped.push({ ...dc, qty: remaining })
        remaining = 0
      }
    }
  }

  // 2) Trim duplicate names across the shared card pool. Keep the existing
  // order so imported/legacy decks are repaired deterministically.
  const copyNameQty = new Map<string, number>()
  const battlefieldNameQty = new Map<string, number>()
  const nameCapped: DeckCard[] = []
  for (const dc of capped) {
    const sec = sectionOf(dc)
    const limit = NAME_COPY_SECTIONS.includes(sec)
      ? NAME_COPY_LIMIT
      : sec === 'battlefield' ? BATTLEFIELD_NAME_COPY_LIMIT : null
    if (limit == null) {
      nameCapped.push(dc)
      continue
    }
    const c = byId.get(dc.id)
    if (!c) {
      nameCapped.push(dc)
      continue
    }
    const key = copyName(c)
    const counts = sec === 'battlefield' ? battlefieldNameQty : copyNameQty
    const used = counts.get(key) || 0
    const keep = Math.max(0, Math.min(dc.qty, limit - used))
    const removed = dc.qty - keep
    if (removed > 0) {
      if (sec === 'battlefield') battlefieldRemoved += removed
      else copyRemoved += removed
    }
    if (keep > 0) {
      nameCapped.push(keep === dc.qty ? dc : { ...dc, qty: keep })
      counts.set(key, used + keep)
    }
  }

  // 3) Domain strip for gated sections when a Legend is present
  const legendDomains = getLegendDomains(nameCapped, byId)
  let afterDomain = nameCapped
  if (legendDomains && hasLegend(capped)) {
    afterDomain = []
    for (const dc of nameCapped) {
      const sec = sectionOf(dc)
      if (!sectionNeedsLegend(sec)) {
        afterDomain.push(dc)
        continue
      }
      const c = byId.get(dc.id)
      if (!c || cardMatchesLegendDomains(c, legendDomains)) {
        afterDomain.push(dc)
      } else {
        domainRemoved += dc.qty
      }
    }
  }

  const lang = loadLang()
  const notice = ([['deck.sanitizedCap', trimmed], ['deck.sanitizedCopies', copyRemoved], ['deck.sanitizedBattlefield', battlefieldRemoved], ['deck.sanitizedDomain', domainRemoved]] as const)
    .flatMap(([key, n]) => (n > 0 ? [t(lang, key, { n })] : [])).join(' · ') || null
  return { cards: afterDomain, trimmed, copyRemoved, battlefieldRemoved, domainRemoved, notice }
}


/** Copies of each deck card the collection covers, when several prints count as one card.
 *  `lines`: the deck's cards with their print group (`key`), copies needed and own copies of that print;
 *  `pool`: owned copies per group over every print. A print serves its own lines first, then the spare
 *  copies of the group fill the gaps in deck order, so no copy counts twice. */
export function coverDeckLines(
  lines: { id: string; key: string; need: number; own: number }[],
  pool: Map<string, number>,
): Map<string, number> {
  const spare = new Map<string, number>()
  for (const [k, n] of pool) spare.set(k, n)
  for (const l of lines) spare.set(l.key, (spare.get(l.key) ?? 0) - Math.min(l.need, l.own))
  const out = new Map<string, number>()
  for (const l of lines) {
    const own = Math.min(l.need, l.own)
    const extra = Math.max(0, Math.min(l.need - own, spare.get(l.key) ?? 0))
    spare.set(l.key, (spare.get(l.key) ?? 0) - extra)
    out.set(l.id, own + extra)
  }
  return out
}

/** Moves up to `n` copies of one section's line from one print to another (same card, so the copy limit
 *  holds). The new print joins its line in that section when there is one; an emptied line goes away. */
export function swapPrint(cards: DeckCard[], section: DeckSection, fromId: string, toId: string, n: number): DeckCard[] {
  const from = cards.find((x) => x.id === fromId && sectionOf(x) === section)
  const move = Math.min(n, from?.qty ?? 0)
  if (move <= 0 || fromId === toId) return cards
  const hasTo = cards.some((x) => x.id === toId && sectionOf(x) === section)
  const out: DeckCard[] = []
  for (const x of cards) {
    if (sectionOf(x) !== section) out.push(x)
    else if (x.id === fromId) {
      // The new print takes the old line's place in deck order unless it already has its own line.
      if (!hasTo) out.push({ id: toId, qty: move, section })
      if (x.qty > move) out.push({ ...x, qty: x.qty - move })
    } else if (x.id === toId) out.push({ ...x, qty: x.qty + move, section })
    else out.push(x)
  }
  return out
}

/** Copies of a print one deck handed to another by a deck import: both decks keep the card, the copies count
 *  for `to`. */
export type DeckGift = { from: string; to: string; id: string; qty: number }

/** Copies of the imported cards (same print) that other decks hold, at most the imported copies, in list order. */
export function copiesToMove(decks: Deck[], deckId: string, imported: DeckCard[]): DeckGift[] {
  const left = deckTotalQtyById(imported)
  const out: DeckGift[] = []
  for (const d of decks) {
    if (d.id === deckId) continue
    for (const [id, qty] of deckTotalQtyById(d.cards)) {
      const take = Math.min(qty, left.get(id) ?? 0)
      if (take <= 0) continue
      left.set(id, (left.get(id) ?? 0) - take)
      out.push({ from: d.id, to: deckId, id, qty: take })
    }
  }
  return out
}

/** Gifts that still hold, clamped to the copies both decks have now (a removed card or deleted deck ends them). */
export function givenCopies(gifts: DeckGift[], decks: Deck[]): DeckGift[] {
  const qty = new Map(decks.map((d) => [d.id, deckTotalQtyById(d.cards)]))
  const left = new Map<string, number>()
  const out: DeckGift[] = []
  for (const g of gifts) {
    const key = `${g.from}|${g.id}`
    const room = left.get(key) ?? qty.get(g.from)?.get(g.id) ?? 0
    const n = Math.min(g.qty, room, qty.get(g.to)?.get(g.id) ?? 0)
    if (n <= 0) continue
    left.set(key, room - n)
    out.push({ ...g, qty: n })
  }
  return out
}

export function deckTotalQtyById(cards: DeckCard[]): Map<string, number> {
  const m = new Map<string, number>()
  for (const dc of cards) {
    m.set(dc.id, (m.get(dc.id) || 0) + dc.qty)
  }
  return m
}
