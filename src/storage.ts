import { cleanCopyBook, type CopyBook } from './copies.ts'
import { cleanSoldLog, type SoldEntry } from './soldLog.ts'
import { cleanGames, type GameEntry } from './games.ts'
import type { OfficialFile, OfficialPlayer } from './official'
import type { DeckGift } from './deckHelpers'
import type { BorrowedGroup, Deck, Owned } from './types'

const COLLECTION_KEY = 'rb.collection.v1'
const DECKS_KEY = 'rb.decks.v1'
const BORROWED_KEY = 'rb.borrowed.v1'
const WISH_KEY = 'rb.wishlist.v1'

export type Collection = Record<string, Owned>

/** A stored list or map. Anything else (unreadable, null, a list where a map belongs) gives the fallback:
 *  the app would crash on it at every start, with no window controls to get out. */
function readJson<T extends object>(key: string, fallback: T): T {
  try {
    const v = JSON.parse(localStorage.getItem(key) || 'null')
    return v && typeof v === 'object' && Array.isArray(v) === Array.isArray(fallback) ? (v as T) : fallback
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadCollection(): Collection {
  return readJson(COLLECTION_KEY, {})
}

export function saveCollection(c: Collection) {
  writeJson(COLLECTION_KEY, c)
}

export function loadDecks(): Deck[] {
  return readJson<Deck[]>(DECKS_KEY, []).filter((d) => d && Array.isArray(d.cards))
}

export function saveDecks(d: Deck[]) {
  writeJson(DECKS_KEY, d)
}

export function loadBorrowed(): BorrowedGroup[] {
  return readJson<BorrowedGroup[]>(BORROWED_KEY, []).filter((g) => g && Array.isArray(g.cards))
}

export function saveBorrowed(groups: BorrowedGroup[]) {
  writeJson(BORROWED_KEY, groups)
}

export function loadWish(): Collection {
  return readJson(WISH_KEY, {})
}

export function saveWish(w: Collection) {
  writeJson(WISH_KEY, w)
}

const SALES_KEY = 'rb.sales.v1'

export function loadSales(): Record<string, number> {
  return readJson(SALES_KEY, {})
}

export function saveSales(s: Record<string, number>) {
  writeJson(SALES_KEY, s)
}

/** Copies decks handed to other decks by a deck import (`DeckGift`). */
const DECK_GIFTS_KEY = 'rb.deckGifts.v1'

export function loadDeckGifts(): DeckGift[] {
  return readJson<DeckGift[]>(DECK_GIFTS_KEY, []).filter((g) => g && typeof g.from === 'string' && typeof g.to === 'string' && typeof g.id === 'string' && g.qty > 0)
}

export function saveDeckGifts(g: DeckGift[]) {
  writeJson(DECK_GIFTS_KEY, g)
}

/** What each cart card is listed for on Cardmarket, per copy: `{ [cardId]: eur }`. */
const SALE_ASKS_KEY = 'rb.saleAsks.v1'

export function loadSaleAsks(): Record<string, number> {
  return readJson(SALE_ASKS_KEY, {})
}

export function saveSaleAsks(s: Record<string, number>) {
  writeJson(SALE_ASKS_KEY, s)
}

/** Every sale with what came in and what the copies cost (`src/soldLog.ts`). */
const SOLD_LOG_KEY = 'rb.soldLog.v1'

export function loadSoldLog(): SoldEntry[] {
  return cleanSoldLog(readJson(SOLD_LOG_KEY, []))
}

export function saveSoldLog(s: SoldEntry[]) {
  writeJson(SOLD_LOG_KEY, s)
}

/** The player's own matches (`src/games.ts`), newest first. */
const GAMES_KEY = 'rb.games.v1'

export function loadGames(): GameEntry[] {
  return cleanGames(readJson(GAMES_KEY, []))
}

export function saveGames(g: GameEntry[]) {
  writeJson(GAMES_KEY, g)
}

/** Who the user is on eloshowdown (`src/official.ts`) and the last history loaded for them (a cache). */
const PLAYER_KEY = 'rb.player.v1'
const OFFICIAL_KEY = 'rb.official.v1'

export function loadPlayer(): OfficialPlayer | null {
  const p = readJson<Partial<OfficialPlayer>>(PLAYER_KEY, {})
  return typeof p.id === 'number' && typeof p.name === 'string' ? { id: p.id, name: p.name, community: p.community ?? null, country: p.country ?? null } : null
}

export function savePlayer(p: OfficialPlayer | null) {
  if (p) writeJson(PLAYER_KEY, p)
  else localStorage.removeItem(PLAYER_KEY)
}

export function loadOfficialFile(): OfficialFile | null {
  const f = readJson<Partial<OfficialFile>>(OFFICIAL_KEY, {})
  return typeof f.player === 'number' && typeof f.at === 'number' && Array.isArray(f.matches) ? { player: f.player, at: f.at, matches: f.matches, rank: f.rank ?? null } : null
}

export function saveOfficialFile(f: OfficialFile | null) {
  if (f) writeJson(OFFICIAL_KEY, f)
  else localStorage.removeItem(OFFICIAL_KEY)
}

const COPIES_KEY = 'rb.copies.v1'

/** Language, condition and purchase price per copy. Separate from rb.collection.v1 so older
 *  versions keep reading the collection unchanged. */
export function loadCopies(): CopyBook {
  return cleanCopyBook(readJson<object>(COPIES_KEY, {}))
}

export function saveCopies(c: CopyBook) {
  writeJson(COPIES_KEY, c)
}

const WISH_TARGET_KEY = 'rb.wishTargets.v1'

/** Price alert per wishlist card: alert when the price is at or below this many euros per copy. */
export function loadWishTargets(): Record<string, number> {
  const raw = readJson<Record<string, unknown>>(WISH_TARGET_KEY, {})
  const out: Record<string, number> = {}
  for (const [id, v] of Object.entries(raw || {})) {
    const n = Number(v)
    if (Number.isFinite(n) && n > 0) out[id] = n
  }
  return out
}

export function saveWishTargets(t: Record<string, number>) {
  writeJson(WISH_TARGET_KEY, t)
}

const ALERT_SEEN_KEY = 'rb.wishAlertsSeen.v1'

/** Price per card at the last alert the user saw, so the same hit only notifies once. */
export function loadAlertsSeen(): Record<string, number> {
  return readJson(ALERT_SEEN_KEY, {})
}

export function saveAlertsSeen(s: Record<string, number>) {
  writeJson(ALERT_SEEN_KEY, s)
}

const BACKUP_KEY = 'rb.backup.v1'

/** One time copy of the raw collection and wishlist before the first start with per copy details.
 *  Never overwritten, so a bad update can always be rolled back by hand. */
export function backupOnce() {
  try {
    if (localStorage.getItem(BACKUP_KEY)) return
    localStorage.setItem(BACKUP_KEY, JSON.stringify({
      at: new Date().toISOString(),
      collection: localStorage.getItem(COLLECTION_KEY),
      wishlist: localStorage.getItem(WISH_KEY),
    }))
  } catch {
    // Quota full: skip, nothing gets changed in the collection anyway.
  }
}
