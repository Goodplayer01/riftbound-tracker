/** Every deck's earlier lists, kept by themselves while it is edited (`rb.deckVersions.v1`). */
import { cardKey, sectionOf, SECTION_ORDER } from './deckHelpers.ts'
import { gameRecord, type GameEntry, type GameRecord } from './games.ts'
import { localDay } from './soldLog.ts'
import type { Card, Deck, DeckCard, DeckSection } from './types'

/** One list of a deck. The newest version is always the deck as it is now. */
export type DeckVersion = {
  /** When it came to be. No two versions of a deck share it, so it also names the version. */
  from: string
  /** The last change within the same editing session. */
  at: string
  /** The cards in deck order (`packList`). */
  cards: string
  label?: string
  /** Done changing (it was played, or a later version followed): the next change starts a new one. */
  closed?: true
  /** Matches logged while this was the deck's list. */
  games?: string[]
  /** Set when the version after it was dropped (`MAX_VERSIONS`): from then on the deck had another list. */
  until?: string
}
/** By deck id, oldest first. */
export type DeckVersions = Record<string, DeckVersion[]>

export const MAX_VERSIONS = 40
export const MAX_LABEL = 60
/** A pause this long ends an editing session. */
const SESSION_MS = 30 * 60000
/** The most copies one click takes out (a whole line). More means the list was replaced (an import, a cleared
 *  section), and then the one before stays even within a session. */
const CLICK = 3

/** A list as one short string: copies, first letter of the section, print ("1lunl-183-219 3mogn-001-298"). As plain
 *  JSON, 20 decks with 40 lists each would fill a third of localStorage. */
export function packList(cards: DeckCard[]) {
  const lines = new Map<string, number>()
  for (const c of cards) {
    const line = sectionOf(c)[0] + c.id
    if (c.qty > 0) lines.set(line, (lines.get(line) ?? 0) + c.qty)
  }
  return [...lines].map(([line, n]) => n + line).join(' ')
}

export function unpackList(list: string): (DeckCard & { section: DeckSection })[] {
  return list.split(' ').flatMap((line) => {
    const [, n, letter, id] = /^(\d+)([a-z])(\S+)$/.exec(line) ?? []
    const section = SECTION_ORDER.find((s) => s[0] === letter)
    return section ? [{ id, qty: Number(n), section }] : []
  })
}

/** A deck's versions. Ids can come from an edited backup file: "constructor" is no deck of the book. */
const listOf = (book: DeckVersions, id: string) => (Object.hasOwn(book, id) ? book[id] : [])

const sorted = (list: string) => list.split(' ').sort().join(' ')
/** The same cards in the same sections; the order of the lines does not count. */
export const sameList = (a: string, b: string) => a === b || sorted(a) === sorted(b)

/** Copies of `a` that `b` does not have. */
function lost(a: string, b: string) {
  const left = new Map(unpackList(b).map((c) => [c.section + c.id, c.qty]))
  return unpackList(a).reduce((n, c) => n + Math.max(0, c.qty - (left.get(c.section + c.id) ?? 0)), 0)
}

const heldBy = (list: DeckVersion[], cards: string) => list.some((v) => sameList(v.cards, cards))

/** Keeps `MAX_VERSIONS`: the oldest unnamed one goes, a named one only when there is no other. The first list, the
 *  current one and the one just left always stay. */
function capped(list: DeckVersion[]): DeckVersion[] {
  if (list.length <= MAX_VERSIONS) return list
  const gone = Math.max(1, list.findIndex((v, i) => i > 0 && i < list.length - 2 && !v.label))
  const before = list[gone - 1]
  return capped([...list.slice(0, gone - 1), { ...before, until: before.until ?? list[gone].from }, ...list.slice(gone + 1)])
}

/** One deck's history with its present list. The same array when the list did not change. */
function track(list: DeckVersion[], deck: Deck, now: Date): DeckVersion[] {
  const cards = packList(deck.cards)
  const last = list.at(-1)
  if (last ? sameList(last.cards, cards) : !cards) return list
  const at = now.toISOString()
  if (!last) {
    // A deck from before its history has had this list since its last change, and keeps it whatever comes next.
    const since = Date.parse(deck.updatedAt)
    const from = since < now.getTime() ? new Date(since).toISOString() : at
    // `label` first, like `cleanDeckVersions` writes it: a backup compares the stored text.
    return [{ from, at: from, cards, label: undefined, closed: Math.abs(now.getTime() - since) < 60000 ? undefined : true }]
  }
  const before = list.slice(0, -1)
  // An emptied deck is a version only as long as it stays empty.
  if (!last.cards) return track(before, deck, now)
  const running = !last.closed && !last.label && Math.abs(now.getTime() - Date.parse(last.at)) < SESSION_MS
  if (!running || (lost(last.cards, cards) > CLICK && !heldBy(before, last.cards))) return capped([...before, { ...last, closed: true }, { from: at, at, cards, label: undefined }])
  // Back where the session began, or the deck's first cards are gone again: nothing to note.
  if (before.length ? sameList(before.at(-1)!.cards, cards) : !cards) return before
  return [...before, { ...last, at, cards }]
}

/** Notes what changed since the last call; decks that are gone take their history along. The same object when
 *  nothing changed: this runs after every change of the decks, also while a name is typed. */
export function recordVersions(book: DeckVersions, decks: Deck[], now = new Date()): DeckVersions {
  const next: DeckVersions = {}
  for (const d of decks) {
    const old = listOf(book, d.id)
    // Lines without a section are from an old version of the app, which sorts them in right after the start.
    const list = d.cards.every((c) => c.section) ? track(old, d, now) : old
    if (list.length) next[d.id] = list
  }
  const ids = Object.keys(next)
  return ids.length === Object.keys(book).length && ids.every((id) => next[id] === book[id]) ? book : next
}

/** Before a deck goes back to an earlier list: the one it has now stays, unless an earlier version holds it anyway
 *  (so switching to and fro to compare does not pile up versions). */
export function keepCurrent(book: DeckVersions, deckId: string): DeckVersions {
  const list = listOf(book, deckId)
  const last = list.at(-1)
  if (!last || last.closed || heldBy(list.slice(0, -1), last.cards)) return book
  return { ...book, [deckId]: [...list.slice(0, -1), { ...last, closed: true }] }
}

/** The matches of the present list, by their day: it stays as it is and remembers them, so another change on the same
 *  day does not take them along. The same object when all of them are noted already. */
export function notePlayed(book: DeckVersions, games: GameEntry[]): DeckVersions {
  let next = book
  for (const g of games) {
    const list = listOf(next, g.deckId ?? '')
    const last = list.at(-1)
    if (!last?.cards || localDay(new Date(last.from)) > g.at || list.some((v) => v.games?.includes(g.id))) continue
    next = { ...next, [g.deckId!]: [...list.slice(0, -1), { ...last, closed: true, games: [...(last.games ?? []), g.id] }] }
  }
  return next
}

/** Names a version, an empty name takes it away again. */
export function labelVersion(book: DeckVersions, deckId: string, from: string, label: string): DeckVersions {
  const text = label.trimStart().slice(0, MAX_LABEL) || undefined
  return { ...book, [deckId]: listOf(book, deckId).map((v) => (v.from === from ? { ...v, label: text } : v)) }
}

/** The deck's own matches per version (by `from`). The log only knows days: a match belongs to the last version that
 *  began on or before its day. On a day the list changed, the version it was logged with wins. */
export function versionRecords(list: DeckVersion[], games: GameEntry[]): Map<string, GameRecord> {
  const days = list.map((v) => localDay(new Date(v.from)))
  const played = new Map<string, GameEntry[]>()
  for (const g of games) {
    const byDay = days.reduce((last, day, i) => (day <= g.at ? i : last), -1)
    const logged = list.findIndex((v, i) => v.games?.includes(g.id) && days[i] <= g.at && (i === list.length - 1 || g.at <= days[i + 1]))
    const v = list[logged < 0 ? byDay : logged]
    // Played before the history began, or with a version that was dropped.
    if (!v || (logged < 0 && v.until && localDay(new Date(v.until)) <= g.at)) continue
    played.set(v.from, [...(played.get(v.from) ?? []), g])
  }
  return new Map([...played].map(([from, log]) => [from, gameRecord(log)]))
}

/** One line of a comparison: `n` copies of a card (`id` is the print to show), `from` only for a moved one. */
export type DiffLine = { id: string; n: number; section: DeckSection; from?: DeckSection }
export type ListDiff = {
  added: DiffLine[]
  removed: DiffLine[]
  moved: DiffLine[]
  /** Copies that only changed their print: the list is the same. */
  prints: { from: string; to: string; n: number }[]
}

/** Splits what changed per place into copies that went from one place to another and the rest. */
function pairUp<K>(change: Map<K, number>) {
  const rest = new Map(change)
  const moves: { from: K; to: K; n: number }[] = []
  for (const to of change.keys()) for (const from of change.keys()) {
    const n = Math.min(rest.get(to)!, -rest.get(from)!)
    if (n <= 0) continue
    moves.push({ from, to, n })
    rest.set(to, rest.get(to)! - n)
    rest.set(from, rest.get(from)! + n)
  }
  return { moves, rest: [...rest].filter(([, n]) => n !== 0) }
}

/** What turned the list `a` into `b`, by card: every print of a card counts as that card. */
export function diffLists(a: string, b: string, byId: Map<string, Card>): ListDiff {
  const keyOf = (id: string) => { const c = byId.get(id); return c ? cardKey(c) : id }
  type Line = { id: string; section: DeckSection; n: number }
  const cards = new Map<string, Line[]>()
  for (const [list, sign] of [[a, -1], [b, 1]] as const) {
    for (const { id, qty, section } of unpackList(list)) {
      const lines = cards.get(keyOf(id)) ?? []
      const line = lines.find((l) => l.id === id && l.section === section)
      if (line) line.n += sign * qty
      else lines.push({ id, section, n: sign * qty })
      cards.set(keyOf(id), lines)
    }
  }
  const out: ListDiff = { added: [], removed: [], moved: [], prints: [] }
  for (const lines of cards.values()) {
    const sum = <K>(of: (l: Line) => K) => {
      const m = new Map<K, number>()
      for (const l of lines) m.set(of(l), (m.get(of(l)) ?? 0) + l.n)
      return m
    }
    /** The print that came into a section (`sign` 1) or left it (-1). */
    const print = (section: DeckSection, sign: number) => lines.filter((l) => l.section === section).sort((x, y) => sign * (y.n - x.n))[0].id
    const { moves, rest } = pairUp(sum((l) => l.section))
    for (const m of moves) out.moved.push({ id: print(m.to, 1), n: m.n, section: m.to, from: m.from })
    for (const [section, n] of rest) (n > 0 ? out.added : out.removed).push({ id: print(section, Math.sign(n)), n: Math.abs(n), section })
    out.prints.push(...pairUp(sum((l) => l.id)).moves)
  }
  for (const list of [out.added, out.removed, out.moved]) {
    list.sort((x, y) => SECTION_ORDER.indexOf(x.section) - SECTION_ORDER.indexOf(y.section) || keyOf(x.id).localeCompare(keyOf(y.id)))
  }
  return out
}

const isStamp = (x: unknown): x is string => typeof x === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(x) && !Number.isNaN(Date.parse(x))

/** Drops anything malformed from the stored history (hand edits, foreign files). */
export function cleanDeckVersions(raw: unknown): DeckVersions {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  return Object.fromEntries(Object.entries(raw).flatMap(([deckId, list]) => {
    const versions = (Array.isArray(list) ? list : []).flatMap((v: Partial<DeckVersion> | null): DeckVersion[] => {
      if (!isStamp(v?.from) || typeof v.cards !== 'string') return []
      const cards = packList(unpackList(v.cards))
      if (v.cards && !cards) return []
      const games = Array.isArray(v.games) ? v.games.filter((g) => typeof g === 'string') : []
      return [{
        from: v.from,
        at: isStamp(v.at) ? v.at : v.from,
        cards,
        label: (typeof v.label === 'string' && v.label.trim().slice(0, MAX_LABEL)) || undefined,
        closed: v.closed === true || undefined,
        games: games.length ? games : undefined,
        until: isStamp(v.until) ? v.until : undefined,
      }]
    }).filter((v, i, all) => all.findIndex((x) => x.from === v.from) === i)
    return versions.length ? [[deckId, versions]] : []
  }))
}
