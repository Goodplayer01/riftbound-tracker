import type { BorrowedCard, BorrowedGroup, Card, Owned } from './types'
import { subtractOwnedCopies } from './collection.ts'
import { displayCardName } from './deckHelpers.ts'

/** First line of an exported lent list; importing it into an empty entry marks that entry as borrowed from someone. */
export const LENT_HEADER = '# Deakrix: lent cards'
/** The same line from versions up to 2.4.6. */
const OLD_LENT_HEADER = '# Deakrix Riftbound Tracker: lent cards'
export const isLentList = (text: string) => [LENT_HEADER, OLD_LENT_HEADER].some((h) => text.trim().startsWith(h))

/** One line per card, `qty code name`, so reading it (cardList.ts) gives the exact print back. */
export function formatBorrowList(cards: BorrowedCard[], byId: Map<string, Card>, name: string, lent: boolean): string {
  const lines = [lent ? LENT_HEADER : '# Deakrix: borrowed cards', `# ${name}`]
  for (const bc of cards) {
    const c = byId.get(bc.id)
    lines.push(c ? `${bc.qty} ${c.code} ${displayCardName(c)}` : `${bc.qty} ${bc.id}`)
  }
  return lines.join('\n')
}

/**
 * The cards `ids` of entry `groupId` changed hands for good (traded, sold, kept): borrowed-from copies join
 * the collection as normal copies, lent copies leave it (normal first, then foil, like a sale). Either way they
 * leave the entry. Returns new groups and collection, the inputs stay untouched.
 */
export function settleBorrowed(groups: BorrowedGroup[], groupId: string, ids: string[], collection: Record<string, Owned>) {
  const g = groups.find((x) => x.id === groupId)
  if (!g) return { groups, collection, copies: 0 }
  const pick = new Set(ids)
  const out = { ...collection }
  let copies = 0
  for (const bc of g.cards) {
    if (!pick.has(bc.id) || bc.qty <= 0) continue
    const cur = out[bc.id] || { qty: 0, foil: 0 }
    const next = g.direction === 'from' ? { ...cur, qty: (cur.qty || 0) + bc.qty } : (({ qty, foil }) => ({ ...cur, qty, foil }))(subtractOwnedCopies(cur, bc.qty))
    copies += bc.qty
    if (next.qty + next.foil > 0) out[bc.id] = next
    else delete out[bc.id]
  }
  const left = { ...g, cards: g.cards.filter((c) => !pick.has(c.id)), updatedAt: new Date().toISOString() }
  return { groups: groups.map((x) => (x.id === groupId ? left : x)), collection: out, copies }
}
