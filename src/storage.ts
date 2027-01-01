import { cleanCopyBook, type CopyBook } from './copies.ts'
import { cleanSoldLog, type SoldEntry } from './soldLog.ts'
import { RIOT_START, cleanOfficial, oldEvents, type OfficialFile, type OfficialPlayer } from './official.ts'
import { cleanRecords, type RecordsFile } from './playerRecords.ts'
import { cleanDeckVersions, type DeckVersions } from './deckHistory.ts'
import { cleanDeckGroups, type DeckGroup } from './deckGroups.ts'
import { cleanMyEvents, type MyEventsFile } from './myEvents.ts'
import { cleanRulings, type RulingsFile } from './rulings.ts'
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

/** For caches and extras: nothing to keep clears the key (so a backup from before the feature still counts as
 *  the same), and a full storage loses this write instead of stopping the app. */
function writeExtra(key: string, value: object | null) {
  try {
    if (!value || !Object.keys(value).length) localStorage.removeItem(key)
    else writeJson(key, value)
  } catch {
    // Storage full: the app goes on with what is in memory.
  }
}

export function loadCollection(): Collection {
  return readJson(COLLECTION_KEY, {})
}

export function saveCollection(c: Collection) {
  writeJson(COLLECTION_KEY, c)
}

export function loadDecks(): Deck[] {
  return readJson<Deck[]>(DECKS_KEY, []).filter((d) => d && Array.isArray(d.cards))
    .map((d) => ({ ...d, name: typeof d.name === 'string' ? d.name : '', cards: d.cards.filter((c) => c && typeof c.id === 'string') }))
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

/** Categories of the deck list in their order (`src/deckGroups.ts`), in the "decks" backup group. */
const DECK_GROUPS_KEY = 'rb.deckGroups.v1'

export function loadDeckGroups(): DeckGroup[] {
  return cleanDeckGroups(readJson<object[]>(DECK_GROUPS_KEY, []))
}

export function saveDeckGroups(g: DeckGroup[]) {
  writeExtra(DECK_GROUPS_KEY, g)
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

/** The user's Riot ID and the official matches found so far (`src/official.ts`).
 *  The v1 keys held the same from eloshowdown.com (version 2.2) and are only read once, by `loadOldEvents`. */
const PLAYER_KEY = 'rb.player.v2'
const OFFICIAL_KEY = 'rb.official.v2'

export function loadPlayer(): OfficialPlayer | null {
  const p = readJson<Partial<OfficialPlayer>>(PLAYER_KEY, {})
  return typeof p.name === 'string' && typeof p.tag === 'string' ? { name: p.name, tag: p.tag } : null
}

/** Player name picked in version 2.2, to fill in the form. */
export function oldPlayerName() {
  const p = readJson<{ name?: unknown }>('rb.player.v1', {})
  return typeof p.name === 'string' ? p.name : ''
}

export function loadOldEvents(name: string) {
  return oldEvents(readJson('rb.player.v1', {}), readJson('rb.official.v1', {}), name)
}

export function savePlayer(p: OfficialPlayer | null) {
  if (p) writeJson(PLAYER_KEY, p)
  else localStorage.removeItem(PLAYER_KEY)
}

export function loadOfficialFile(): OfficialFile | null {
  return cleanOfficial(readJson<object>(OFFICIAL_KEY, {}))
}

export function saveOfficialFile(f: OfficialFile | null) {
  if (f) writeJson(OFFICIAL_KEY, f)
  else localStorage.removeItem(OFFICIAL_KEY)
}

/** Earlier lists of every deck (`src/deckHistory.ts`), in the "decks" backup group. */
const DECK_VERSIONS_KEY = 'rb.deckVersions.v1'

export function loadDeckVersions(): DeckVersions {
  return cleanDeckVersions(readJson<object>(DECK_VERSIONS_KEY, {}))
}

export function saveDeckVersions(v: DeckVersions) {
  writeExtra(DECK_VERSIONS_KEY, v)
}

/** Everybody's record at official events (`src/playerRecords.ts`): a cache under `rb.official.`, so no backup holds it. */
const RECORDS_KEY = 'rb.official.records.v1'

export function loadRecordsFile(): RecordsFile {
  return cleanRecords(readJson<object>(RECORDS_KEY, {})) ?? { from: RIOT_START, done: [], players: {} }
}

export function saveRecordsFile(f: RecordsFile) {
  try {
    writeJson(RECORDS_KEY, f)
  } catch {
    // shortcut: storage full, so no records from now on (else every start would read all events again); move them to
    // IndexedDB when that happens to somebody.
    writeExtra(RECORDS_KEY, { from: '9999-01-01T00:00:00.000Z', done: [], players: {} })
  }
}

/** Events the user is signed up for (`src/myEvents.ts`): a cache under `rb.official.`, so no backup holds it. */
const MY_EVENTS_KEY = 'rb.official.upcoming.v1'

export function loadMyEventsFile(): MyEventsFile | null {
  return cleanMyEvents(readJson<object>(MY_EVENTS_KEY, {}))
}

export function saveMyEventsFile(f: MyEventsFile | null) {
  writeExtra(MY_EVENTS_KEY, f)
}

/** Riot's FAQ articles as last loaded (`src/rulings.ts`): a cache, never in a backup. */
const RULINGS_KEY = 'rb.rulings.v1'

export function loadRulingsFile(): RulingsFile | null {
  return cleanRulings(readJson<object>(RULINGS_KEY, {}))
}

export function saveRulingsFile(f: RulingsFile | null) {
  writeExtra(RULINGS_KEY, f)
}

/** Small things this PC remembers, not in a backup (it is shared with friends, and `name` is the player's real one):
 *  `name` for the deck registration sheet, `setup` once the welcome screen was answered or skipped. */
const NOTED_KEY = 'rb.noted.v1'
export type Noted = { name?: string; setup?: true }

export function loadNoted(): Noted {
  const n = readJson<Record<string, unknown>>(NOTED_KEY, {})
  return { ...(typeof n.name === 'string' && { name: n.name }), ...(n.setup === true && { setup: true }) }
}

export function saveNoted(n: Noted) {
  writeExtra(NOTED_KEY, n)
}

/** The print the banner of the home page wears, null for the Legend played last. */
const BANNER_KEY = 'rb.banner.v1'

export function loadBanner(): string | null {
  try {
    const id: unknown = JSON.parse(localStorage.getItem(BANNER_KEY) ?? 'null')
    return typeof id === 'string' && id ? id : null
  } catch {
    return null
  }
}

export function saveBanner(id: string | null) {
  // As JSON: a backup holding a plain string under this key would be turned down as unreadable.
  if (id) localStorage.setItem(BANNER_KEY, JSON.stringify(id))
  else localStorage.removeItem(BANNER_KEY)
}

/** Pictures of the most valuable cards for the start (`src/Intro.tsx`), which shows before the catalogue is in. Worked
 *  out anew at every start, so no backup holds them. */
const HAND_KEY = 'rb.hand.v1'

export function loadHand(): string[] {
  return readJson<unknown[]>(HAND_KEY, []).filter((url) => typeof url === 'string')
}

export function saveHand(pictures: string[]) {
  writeExtra(HAND_KEY, pictures)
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
