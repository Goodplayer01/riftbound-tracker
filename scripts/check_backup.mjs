import { backupGroup, sameGroup, isBackupKey, isEmptyBackup, makeBackup, parseBackup, restoreBackup, summarizeBackup } from '../src/backup.ts'
import { loadLang } from '../src/i18n.ts'
import { loadCollection, loadDecks } from '../src/storage.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

/** localStorage stand-in. */
function store(init) {
  const m = new Map(Object.entries(init))
  return {
    get length() { return m.size },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    map: m,
  }
}

const user = {
  'rb.collection.v1': JSON.stringify({ a: { qty: 2, foil: 1 }, b: { qty: 0, foil: 0 }, rune: { qty: 12, foil: 0 } }),
  'rb.copies.v1': JSON.stringify({ a: [{ n: 1, lang: 'de', buy: 1.5 }] }),
  'rb.decks.v1': JSON.stringify([{ id: 'd1', cards: [] }, { id: 'd2', cards: [] }]),
  'rb.wishlist.v1': JSON.stringify({ c: { qty: 1, foil: 0 } }),
  'rb.sales.v1': JSON.stringify({ a: 1 }),
  'rb.borrowed.v1': JSON.stringify([{ id: 'g', name: 'Tim', cards: {} }]),
  'rb.storeHome.v1': 'Köln',
  'rb.banner.v1': '"ogn-303-star-298"',
  'riftbound-lang': 'de',
  'riftbound-hide-nexus-night': '1',
  // Never in a backup: caches, the personal token, the app's own snapshots.
  'rb.prices.remote.v1': '{"big":1}',
  'rb.cardtrader.token.v1': 'secret',
  'rb.cardtrader.blueprints.v1': '{}',
  'rb.official.v1': '{}',
  'rb.backup.v1': '{}',
  'rb.backup.csvReplace.v1': '{}',
  'other-app': 'x',
}

// Export: every user key, nothing else.
const b = makeBackup(store(user), '0.9.35', new Date('2026-10-25T20:00:00Z'))
for (const k of ['rb.collection.v1', 'rb.copies.v1', 'rb.decks.v1', 'rb.sales.v1', 'rb.borrowed.v1', 'rb.wishlist.v1', 'rb.storeHome.v1', 'riftbound-lang']) {
  assert(b.data[k] === user[k], `${k} is in the backup unchanged`)
}
for (const k of ['rb.prices.remote.v1', 'rb.cardtrader.token.v1', 'rb.cardtrader.blueprints.v1', 'rb.official.v1', 'rb.backup.v1', 'rb.backup.csvReplace.v1', 'other-app']) {
  assert(!(k in b.data), `${k} stays out`)
}
assert(isBackupKey('rb.someFutureKey.v1'), 'new rb.* keys are included automatically')
assert(!isBackupKey('rb.hand.v1') && isBackupKey('rb.handler.v1'), 'the hand of the start is worked out anew')

// Round trip through the file text.
const text = JSON.stringify(b)
const parsed = parseBackup(text)
assert(typeof parsed === 'object' && parsed.version === '0.9.35', 'own file parses')
const s = summarizeBackup(parsed, (id) => id === 'rune')
assert(s.cards === 1 && s.copies === 3 && s.decks === 2 && s.wish === 1 && s.sales === 1 && s.borrowed === 1, 'summary counts, untracked cards left out')

// A fresh install (only the language set) is empty, so no automatic backup pushes the real one down.
assert(isEmptyBackup(makeBackup(store({ 'riftbound-lang': 'de', 'rb.collection.v1': '{}' }), '1')), 'fresh install is empty')
assert(!isEmptyBackup(parsed), 'real data is not empty')
assert(!isEmptyBackup(makeBackup(store({ 'rb.games.v1': '[{}]' }), '1')), 'the old match log counts, although the app no longer shows it')
assert(!isBackupKey('rb.official.v2') && isBackupKey('rb.player.v2') && isBackupKey('rb.banner.v1'), 'official matches come back by themselves, the Riot ID and the banner do not')

// Bad files change nothing.
assert(parseBackup('not json') === 'invalid', 'not json')
assert(parseBackup('{"cards":[]}') === 'invalid', 'foreign json')
assert(parseBackup(JSON.stringify({ ...b, format: 99 })) === 'newer', 'newer format')
assert(parseBackup(JSON.stringify({ ...b, data: {} })) === 'invalid', 'empty data')
// Lists and maps must be lists and maps: null decks would empty them (and crashed older versions at start).
assert(parseBackup(JSON.stringify({ ...b, data: { ...b.data, 'rb.decks.v1': 'null' } })) === 'invalid', 'null decks')
assert(parseBackup(JSON.stringify({ ...b, data: { ...b.data, 'rb.collection.v1': '7' } })) === 'invalid', 'number as collection')
assert(typeof parseBackup(JSON.stringify({ ...b, data: { ...b.data, 'rb.someFutureKey.v1': '1' } })) === 'object', 'other keys may hold plain values')

// 2.3.4 does not know the caches of 2.3.5 and puts them into its backups: they are left out, the rest is good.
const mixed = parseBackup(JSON.stringify({ ...b, data: { ...b.data, 'rb.rulings.v1': '{"at":1}', 'rb.noted.v1': '{"name":"X"}' } }))
assert(typeof mixed === 'object' && mixed.data['rb.decks.v1'] && !('rb.rulings.v1' in mixed.data) && !('rb.noted.v1' in mixed.data), 'caches in a file are left out')
// A file from before the deck history leaves the app's own alone, a newer one replaces it.
const withHistory = store({ ...user, 'rb.deckVersions.v1': '{"d1":[1]}' })
assert(sameGroup(withHistory, parsed, 'decks'), 'the same decks count as the same without a history in the file')
restoreBackup(withHistory, parsed, new Set(['decks']))
assert(withHistory.getItem('rb.deckVersions.v1') === '{"d1":[1]}', 'an old file does not delete the history')
restoreBackup(withHistory, { ...parsed, data: { ...parsed.data, 'rb.deckVersions.v1': '{"d2":[2]}' } }, new Set(['decks']))
assert(withHistory.getItem('rb.deckVersions.v1') === '{"d2":[2]}', 'a history in the file comes along')
// The same for the categories of the deck list.
const withGroups = store({ ...user, 'rb.deckGroups.v1': '[{"id":"a","name":"Ready"}]' })
assert(backupGroup('rb.deckGroups.v1') === 'decks' && sameGroup(withGroups, parsed, 'decks'), 'categories belong to the decks and are no difference to an old file')
restoreBackup(withGroups, parsed, new Set(['decks']))
assert(withGroups.getItem('rb.deckGroups.v1') === '[{"id":"a","name":"Ready"}]', 'an old file does not delete the categories')
restoreBackup(withGroups, { ...parsed, data: { ...parsed.data, 'rb.deckGroups.v1': '[]' } }, new Set(['decks']))
assert(withGroups.getItem('rb.deckGroups.v1') === '[]', 'categories in the file come along')

// The app reads stored values the same way: a wrong shape gives an empty list or map, never a crash.
const broken = { 'rb.decks.v1': 'null', 'rb.collection.v1': '[1,2]' }
// English for somebody new, also at the second start. Data without a stored language comes from up to 2.5.1, when German was the default.
const langIn = (s) => { globalThis.localStorage = s; return loadLang() }
const fresh = store({})
assert(langIn(fresh) === 'en', 'new users start in English')
fresh.setItem('rb.collection.v1', '{}')
assert(langIn(fresh) === 'en', 'and stay there once the app has saved something')
assert(langIn(store({ 'rb.collection.v1': '{}' })) === 'de', 'who had the app before keeps German')
assert(langIn(store({ 'rb.collection.v1': '{}', 'riftbound-lang': 'en' })) === 'en', 'a picked language stays')
const { 'riftbound-lang': _picked, ...neverPicked } = user
restoreBackup(fresh, parseBackup(JSON.stringify(makeBackup(store(neverPicked), '2.5.1'))))
assert(langIn(fresh) === 'de', 'an old backup without a language brings German back')
globalThis.localStorage = { getItem: (k) => broken[k] ?? null, setItem: () => {} }
assert(Array.isArray(loadDecks()) && loadDecks().length === 0, 'null decks read as no decks')
assert(JSON.stringify(loadCollection()) === '{}', 'a list as collection reads as empty')
broken['rb.decks.v1'] = '[null,{"id":"a","name":"A","cards":[]},{"id":"b"}]'
assert(loadDecks().length === 1 && loadDecks()[0].id === 'a', 'broken deck entries are dropped')
assert(parseBackup(JSON.stringify({ ...b, data: { 'evil.key': '1' } })) === 'invalid', 'foreign key')
assert(parseBackup(JSON.stringify({ ...b, data: { 'rb.decks.v1': '[broken' } })) === 'invalid', 'broken value')
assert(parseBackup(JSON.stringify({ ...b, data: { 'rb.decks.v1': 5 } })) === 'invalid', 'non string value')

// Restore replaces everything: keys missing in the file go, caches and the token stay.
const target = store({
  'rb.collection.v1': '{"z":{"qty":9,"foil":0}}',
  'rb.dopamin.v1': '{"OGN":{"packs":3}}',
  'rb.cardtrader.token.v1': 'mine',
  'rb.prices.remote.v1': '{}',
})
restoreBackup(target, parsed)
assert(target.getItem('rb.collection.v1') === user['rb.collection.v1'], 'collection replaced')
assert(target.getItem('rb.decks.v1') === user['rb.decks.v1'], 'decks restored')
assert(target.getItem('rb.dopamin.v1') === null, 'keys not in the file are removed')
assert(target.getItem('rb.cardtrader.token.v1') === 'mine' && target.getItem('rb.prices.remote.v1') === '{}', 'token and caches untouched')

// Restoring only some parts: same collection, own wishlist (and price alerts) and own decks stay.
const mine = store({
  'rb.collection.v1': '{"z":{"qty":9,"foil":0}}',
  'rb.copies.v1': '{"z":[]}',
  'rb.wishlist.v1': '{"mine":{"qty":1,"foil":0}}',
  'rb.wishTargets.v1': '{"mine":5}',
  'rb.decks.v1': '[{"id":"my"}]',
  'rb.dopamin.v1': '{"OGN":{"packs":3}}',
})
restoreBackup(mine, parsed, new Set(['collection']))
assert(mine.getItem('rb.collection.v1') === user['rb.collection.v1'] && mine.getItem('rb.copies.v1') === user['rb.copies.v1'], 'collection and its copy details replaced')
assert(mine.getItem('rb.wishlist.v1') === '{"mine":{"qty":1,"foil":0}}' && mine.getItem('rb.wishTargets.v1') === '{"mine":5}', 'wishlist and alerts kept')
assert(mine.getItem('rb.decks.v1') === '[{"id":"my"}]' && mine.getItem('rb.dopamin.v1') === '{"OGN":{"packs":3}}', 'other parts kept')
restoreBackup(mine, parsed, new Set(['other']))
assert(mine.getItem('rb.dopamin.v1') === null && mine.getItem('rb.storeHome.v1') === 'Köln', 'other: settings from the file, keys missing there removed')
assert(mine.getItem('rb.decks.v1') === '[{"id":"my"}]', 'decks still kept')
assert(backupGroup('rb.games.v1') === 'games' && backupGroup('rb.wishAlertsSeen.v1') === 'wish' && backupGroup('rb.saleAsks.v1') === 'sales' && backupGroup('rb.someFutureKey.v1') === 'other', 'groups')

// Same data in app and file: restoring that part changes nothing, so the dialog says so.
const twin = store(user)
assert(sameGroup(twin, parsed, 'collection') && sameGroup(twin, parsed, 'decks'), 'identical parts are the same')
twin.setItem('rb.decks.v1', '[]')
assert(!sameGroup(twin, parsed, 'decks') && sameGroup(twin, parsed, 'collection'), 'a changed part is not')
twin.setItem('rb.someFutureKey.v1', '1')
assert(!sameGroup(twin, parsed, 'other'), 'a key only the app has makes "other" differ')

console.log('check_backup ok')
