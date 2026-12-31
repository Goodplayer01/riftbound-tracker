/** Categories of the deck list ("Tournament ready", "Testing"): made, named and sorted by the user. A deck stores the id
 *  of its category (`Deck.group`), an id nobody knows counts as none. */
export type DeckGroup = { id: string; name: string; /** Folded up in the list. */ closed?: boolean }

type Grouped = { id: string; group?: string }
export type GroupSection<T> = { group: DeckGroup | null; decks: T[] }

export const GROUP_NAME_MAX = 40

/** Stored categories, broken entries dropped. */
export function cleanDeckGroups(raw: unknown): DeckGroup[] {
  if (!Array.isArray(raw)) return []
  const seen = new Set<string>()
  return raw.flatMap((g): DeckGroup[] => {
    if (!g || typeof g.id !== 'string' || !g.id || typeof g.name !== 'string' || seen.has(g.id)) return []
    seen.add(g.id)
    return [{ id: g.id, name: g.name, ...(g.closed === true ? { closed: true } : {}) }]
  })
}

/** The deck list as it is shown: every category in the user's order, also an empty one, then the decks without one.
 *  Without categories that is one section with all decks. */
export function groupDecks<T extends Grouped>(decks: T[], groups: DeckGroup[]): GroupSection<T>[] {
  const out: GroupSection<T>[] = groups.map((group) => ({ group, decks: [] }))
  const at = new Map(out.map((s) => [s.group!.id, s.decks]))
  const rest: T[] = []
  for (const d of decks) (at.get(d.group ?? '') ?? rest).push(d)
  if (rest.length || !groups.length) out.push({ group: null, decks: rest })
  return out
}

/** All decks in the order of the list. */
export const inListOrder = <T extends Grouped>(decks: T[], groups: DeckGroup[]) => groupDecks(decks, groups).flatMap((s) => s.decks)

export function withGroup<T extends Grouped>(deck: T, group: string | null): T {
  const { group: _old, ...rest } = deck
  return (group ? { ...rest, group } : rest) as T
}

/** A deck dropped in the list. `to` is how many of the other visible rows lie above it: with categories each section
 *  starts with a row for its heading, and a folded one shows nothing else. The deck joins the section it lies in. */
export function dropDeck<T extends Grouped>(decks: T[], groups: DeckGroup[], id: string, to: number): T[] {
  const deck = decks.find((d) => d.id === id)
  if (!deck) return decks
  const head = groups.length ? 1 : 0
  const sections = groupDecks(decks, groups).map((s) => ({ ...s, decks: s.decks.filter((d) => d.id !== id) }))
  let above = Math.max(head, to)
  for (const [i, s] of sections.entries()) {
    const shown = s.group?.closed ? 0 : s.decks.length
    if (above <= head + shown || i === sections.length - 1) {
      s.decks.splice(Math.min(shown, above - head), 0, withGroup(deck, s.group?.id ?? null))
      break
    }
    above -= head + shown
  }
  return sections.flatMap((s) => s.decks)
}
