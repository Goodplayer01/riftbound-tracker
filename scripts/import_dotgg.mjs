// node scripts/import_dotgg.mjs . [--write]: add every dotgg Riftbound print the app lacks (tokens left out).
// Gameplay fields come from the print's base card already in cards.json; image + Cardmarket id from dotgg.
import { readFileSync, writeFileSync } from 'node:fs'
const repo = process.argv[2]
const write = process.argv.includes('--write')
// Live sources: dotgg's card list (images, Cardmarket ids) and Cardmarket's public product list.
const getJson = async (url) => (await fetch(url, { headers: { 'User-Agent': 'DeakrixRiftboundTracker (card import)' } })).json()
const d = await getJson('https://api.dotgg.gg/cgfw/getcards?game=riftbound&mode=indexed')
const rows = d.data.map((r) => Object.fromEntries(d.names.map((n, i) => [n, r[i]])))
const cardsDoc = JSON.parse(readFileSync(repo + '/public/cards.json', 'utf8'))
const cards = cardsDoc.cards
const pricesDoc = JSON.parse(readFileSync(repo + '/public/prices.json', 'utf8'))
const book = pricesDoc.cards
const cmProducts = (await getJson('https://downloads.s3.cardmarket.com/productCatalog/productList/products_singles_22.json')).products
const cmById = new Map(cmProducts.map((p) => [String(p.idProduct), p]))

const up = (s) => String(s || '').toUpperCase()
const full = (c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name)
const loose = (s) => String(s || '').toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ').trim()

// What the app already has, by every key a dotgg row could match.
const haveKey = new Set()
const haveImg = new Set()
const haveCm = new Set(Object.values(book).map((e) => String(e.cmId || '')).filter(Boolean))
for (const c of cards) {
  haveKey.add(up(c.id))
  haveKey.add(up(c.id).replace(/-\d+$/, ''))
  haveKey.add(up(c.code).replace(/\/\d+$/, ''))
  haveImg.add(String(c.image || '').split('?')[0])
}
const ids = new Set(cards.map((c) => c.id))
const byName = new Map()
for (const c of cards) {
  const k = loose(full(c))
  // Prefer the plain print (not alt / promo) as the source of gameplay fields.
  const cur = byName.get(k)
  const plain = (x) => !x.altArt && !x.signed && !x.overnumbered && !(x.tags || []).includes('promo')
  if (!cur || (plain(c) && !plain(cur))) byName.set(k, c)
}

function baseName(r) {
  // "Akali - Rogue Assassin (Gift of the Rift Promo)" -> "Akali, Rogue Assassin"; "Annie - Dark Child - Starter (…)" -> "Annie, Dark Child"
  const n = String(r.name).replace(/\s*\([^)]*\)\s*$/, '').trim()
  const parts = n.split(' - ')
  return { label: (String(r.name).match(/\(([^)]*)\)\s*$/) || [])[1] || '', parts }
}
function findBase(r) {
  const { parts } = baseName(r)
  for (let k = parts.length; k >= 1; k--) {
    const name = parts.slice(0, k).join(', ')
    const hit = byName.get(loose(name))
    if (hit) return hit
  }
  // Runes and other cards whose name has no subtitle, e.g. "Body Rune".
  return byName.get(loose(parts[0])) || null
}
const slug = (s) => loose(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const added = []
const skipped = { token: 0, have: 0, noBase: [] }
for (const r of rows) {
  if (r.supertype === 'Token' || / \/\/ /.test(r.name)) { skipped.token++; continue }
  const key = up(r.id)
  const img = String(r.image || '').split('?')[0]
  if (haveKey.has(key) || haveKey.has(key.replace(/-P$/, '')) || haveImg.has(img) || (r.cmid && haveCm.has(String(r.cmid)))) { skipped.have++; continue }
  if (!r.image || /oversized/i.test(r.name)) continue
  const base = findBase(r)
  if (!base) { skipped.noBase.push(r.id + ' ' + r.name); continue }
  const { label } = baseName(r)
  const prefix = key.split('-')[0]
  const nnSet = `${prefix}-NN`
  // Signed overnumbered booster prints ("RAD-179-STAR") belong to their set like the app's other star cards.
  const star = /-STAR$/.test(key) && cardsDoc.sets[prefix]
  // A plain booster print (no promo flag, no label, e.g. the Radiance Fury Rune) goes to its set as it is.
  const plainPrint = !star && !label && !/-P\d*$/.test(key) && cardsDoc.sets[prefix]
  const set = star || plainPrint ? prefix : /nexus night/i.test(label) && cardsDoc.sets[nnSet] ? nnSet : 'PROMO'
  let id = r.id.toLowerCase().replace(/\//g, '-')
  while (ids.has(id)) id += '-x'
  ids.add(id)
  const cn = Number((r.id.match(/-(\d+)/) || [])[1]) || base.cn
  const tags = star ? ['signed', 'overnumbered', 'showcase'] : plainPrint ? [] : ['promo', ...(label ? [slug(label)] : [])]
  const card = {
    id,
    name: base.name,
    subtitle: base.subtitle,
    code: star ? key.replace(/-STAR$/, '*') : key,
    cn,
    set,
    setName: set === 'PROMO' ? 'Promos' : cardsDoc.sets[set],
    types: base.types,
    superTypes: base.superTypes,
    // A promo rune is a collectible print, not a plain rune (those are Common and untracked).
    rarity: !plainPrint && (base.types || []).includes('Rune') && (r.rarity || 'Common') === 'Common' ? 'Showcase' : r.rarity || base.rarity,
    domains: base.domains,
    energy: base.energy,
    might: base.might,
    image: r.image,
    signed: !!star || /signature|signed/i.test(label),
    overnumbered: !!star,
    altArt: false,
    tags,
    rulesText: base.rulesText,
  }
  added.push({ card, cmid: r.cmid ? String(r.cmid) : null, cmurl: r.cmurl || null })
}

console.log('dotgg rows', rows.length, '| tokens skipped', skipped.token, '| already in app', skipped.have, '| to add', added.length)
if (skipped.noBase.length) console.log('no base card in app (skipped):', skipped.noBase.join(' ; '))
const bySet = {}
for (const a of added) bySet[a.card.set] = (bySet[a.card.set] || 0) + 1
console.log('by set', JSON.stringify(bySet), '| with cmId', added.filter((a) => a.cmid).length)
for (const a of added.slice(0, 400)) console.log(' ', a.card.id, '|', full(a.card), '|', a.card.set, a.card.rarity, '|', a.card.tags.join(','), '| cm', a.cmid, cmById.has(a.cmid || '') ? '' : '(not in CM list)')

if (write) {
  if (!cardsDoc.sets.PROMO) cardsDoc.sets.PROMO = 'Promos'
  cardsDoc.cards.push(...added.map((a) => a.card))
  for (const a of added) {
    if (!a.cmid || !cmById.has(a.cmid)) continue
    const url = a.cmurl ? a.cmurl.replace(/^https:\/\/www\.cardmarket\.com\/[a-z]{2}\//, 'https://www.cardmarket.com/en/').split('?')[0] + '?language=1' : null
    book[a.card.id] = { cmId: a.cmid, ...(url ? { cmUrl: url } : {}), languageId: 1 }
  }
  // Same layout as the files in the repo (2 spaces, trailing newline, CRLF in this checkout).
  const dump = (doc) => (JSON.stringify(doc, null, 2) + '\n').replace(/\n/g, '\r\n')
  writeFileSync(repo + '/public/cards.json', dump(cardsDoc))
  writeFileSync(repo + '/public/prices.json', dump(pricesDoc))
  console.log('written')
}
