/** Full backup of everything the app keeps in localStorage, as one JSON file. */

export const BACKUP_APP = 'deakrix-riftbound-tracker'
export const BACKUP_FORMAT = 1

/** Caches reload by themselves, the CardTrader token (removed feature) and the real name in rb.noted are personal, rb.backup.* are the app's own snapshots. */
const SKIP = /^rb\.(prices\.|cardtrader\.|backup\.|official\.|rulings\.|noted\.|hand\.)/
/** Keys that hold a plain string instead of JSON. */
const PLAIN = new Set(['riftbound-lang', 'riftbound-hide-nexus-night', 'rb.storeHome.v1', 'rb.poolHidden'])

export function isBackupKey(key: string) {
  return (key.startsWith('rb.') || key.startsWith('riftbound-')) && !SKIP.test(key)
}

/** Values are the raw stored strings, so a restore writes back exactly what was there. */
export type BackupFile = { app: string; format: number; at: string; version: string; data: Record<string, string> }

type Store = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>

function backupKeys(store: Store) {
  const keys: string[] = []
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i)
    if (k && isBackupKey(k)) keys.push(k)
  }
  return keys
}

export function makeBackup(store: Store, version: string, at = new Date()): BackupFile {
  const data: Record<string, string> = {}
  for (const k of backupKeys(store)) data[k] = store.getItem(k) ?? ''
  return { app: BACKUP_APP, format: BACKUP_FORMAT, at: at.toISOString(), version, data }
}

export type BackupError = 'invalid' | 'newer'

/** Checks a file before anything gets overwritten: our app, a known format, only our keys, readable values. */
export function parseBackup(text: string): BackupFile | BackupError {
  let b: unknown
  try {
    b = JSON.parse(text)
  } catch {
    return 'invalid'
  }
  if (!b || typeof b !== 'object') return 'invalid'
  const f = b as Partial<BackupFile>
  if (f.app !== BACKUP_APP || typeof f.format !== 'number' || !f.data || typeof f.data !== 'object' || Array.isArray(f.data)) return 'invalid'
  if (f.format > BACKUP_FORMAT) return 'newer'
  // An older version does not know the newer caches and saves them too (after going back to it): leave them out.
  const entries = Object.entries(f.data).filter(([k]) => !SKIP.test(k))
  if (!entries.length) return 'invalid'
  for (const [k, v] of entries) {
    if (!isBackupKey(k) || typeof v !== 'string') return 'invalid'
    if (!PLAIN.has(k)) {
      try {
        // Collection, decks, sales and so on are lists or maps: a file holding null there would empty them.
        const parsed: unknown = JSON.parse(v)
        if (backupGroup(k) !== 'other' && (!parsed || typeof parsed !== 'object')) return 'invalid'
      } catch {
        return 'invalid'
      }
    }
  }
  return { app: BACKUP_APP, format: f.format, at: String(f.at ?? ''), version: String(f.version ?? ''), data: Object.fromEntries(entries) as Record<string, string> }
}

export type BackupSummary = { cards: number; copies: number; decks: number; wish: number; sales: number; borrowed: number }

function json(data: Record<string, string>, key: string): unknown {
  try {
    return JSON.parse(data[key] ?? 'null')
  } catch {
    return null
  }
}

const size = (v: unknown) => (Array.isArray(v) ? v.length : v && typeof v === 'object' ? Object.keys(v).length : 0)

/** `skip` leaves out cards the app does not track (plain runes), so the numbers match the sidebar. */
export function summarizeBackup(b: BackupFile, skip: (id: string) => boolean = () => false): BackupSummary {
  let cards = 0
  let copies = 0
  const col = json(b.data, 'rb.collection.v1')
  if (col && typeof col === 'object') {
    for (const [id, o] of Object.entries(col as Record<string, { qty?: number; foil?: number }>)) {
      const n = (Number(o?.qty) || 0) + (Number(o?.foil) || 0)
      if (n > 0 && !skip(id)) {
        cards++
        copies += n
      }
    }
  }
  return {
    cards,
    copies,
    decks: size(json(b.data, 'rb.decks.v1')),
    wish: size(json(b.data, 'rb.wishlist.v1')),
    sales: size(json(b.data, 'rb.sales.v1')),
    borrowed: size(json(b.data, 'rb.borrowed.v1')),
  }
}

/** Nothing the user entered: no cards, decks, wishlist, sales or borrowed lists, and nothing left of the old match log. */
export function isEmptyBackup(b: BackupFile) {
  return Object.values(summarizeBackup(b)).every((n) => n === 0) && !size(json(b.data, 'rb.games.v1'))
}

/** Parts of a backup that can be restored on their own (two people sharing a collection keep their own wishlist).
 *  Copy details describe the collection's cards and price alerts the wishlist, so they travel with them.
 *  "games" is the Riot ID and the match log of versions up to 2.5.1, "other" everything else: store home, language, what removed features left behind and keys added later. */
export const BACKUP_GROUPS = ['collection', 'decks', 'wish', 'sales', 'borrowed', 'games', 'other'] as const
export type BackupGroup = (typeof BACKUP_GROUPS)[number]
const GROUP_KEYS: [BackupGroup, string[]][] = [
  ['collection', ['rb.collection.v1', 'rb.copies.v1']],
  ['decks', ['rb.decks.v1', 'rb.deckGifts.v1', 'rb.deckVersions.v1', 'rb.deckGroups.v1']],
  ['wish', ['rb.wishlist.v1', 'rb.wishTargets.v1', 'rb.wishAlertsSeen.v1']],
  ['sales', ['rb.sales.v1', 'rb.saleAsks.v1', 'rb.soldLog.v1']],
  ['borrowed', ['rb.borrowed.v1']],
  ['games', ['rb.games.v1', 'rb.player.v1', 'rb.player.v2']],
]

export function backupGroup(key: string): BackupGroup {
  return GROUP_KEYS.find(([, keys]) => keys.includes(key))?.[0] ?? 'other'
}

/** A file from before 2.3.5 knows no deck history, one from before 3.0.1 no categories: the app's own stay, and its decks
 *  still count as the same. */
const keeps = (k: string, b: BackupFile) => (k === 'rb.deckVersions.v1' || k === 'rb.deckGroups.v1') && !(k in b.data)

/** True when this part holds exactly the same data in the app and in the file, so restoring it changes nothing. */
export function sameGroup(store: Store, b: BackupFile, group: BackupGroup) {
  const keys = new Set([...backupKeys(store), ...Object.keys(b.data)].filter((k) => backupGroup(k) === group && !keeps(k, b)))
  return [...keys].every((k) => (store.getItem(k) ?? null) === (b.data[k] ?? null))
}

/** Replaces the chosen parts (all by default): their keys missing from the file are removed, the rest is
 *  written as stored. Keys of parts not chosen stay exactly as they are. */
export function restoreBackup(store: Store, b: BackupFile, groups: ReadonlySet<BackupGroup> = new Set(BACKUP_GROUPS)) {
  const chosen = (k: string) => groups.has(backupGroup(k))
  for (const k of backupKeys(store)) if (chosen(k) && !(k in b.data) && !keeps(k, b)) store.removeItem(k)
  for (const [k, v] of Object.entries(b.data)) if (chosen(k)) store.setItem(k, v)
}
