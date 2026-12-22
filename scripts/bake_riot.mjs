// Fills public/cards.json from Riot's official Riftbound API (riftbound-content-v1):
// - `energy`, `power` (the Power part of the cost) and `might`, also for promo prints the API does not list (from another
//   print of the card). No cost or no Might stays empty, not 0.
// - `image`, for cards whose image is not from Riot yet. Riot images we already have stay: the API serves the same files
//   for most cards, and some worse ones (Spiritforged Battlefields turned upright, gold signatures on Unleashed Legends).
//
// Usage: RIOT_API_KEY=... node scripts/bake_riot.mjs [--write] [--images OGN-304*,OGN-303*]
//   Without --write it only reports. --images takes these cards' images from the API even though ours is Riot's already.
// The key is a GitHub secret (workflow "Bake card data"), never in the repo or the app.
import fs from 'fs'
import { pathToFileURL } from 'url'
import { cardKey } from '../src/deckHelpers.ts'

const API = 'https://europe.api.riotgames.com/riftbound/content/v1/contents?locale=en'
/** Host of the relative media urls. Riot's docs do not name it (RiotGames/developer-relations#1093). */
const MEDIA = 'https://map.rgpub.io/public/riftbound'

export const codeKey = (code) => (code || '').split('/')[0].trim().toLowerCase()
const isRiot = (url) => { try { return new URL(url).hostname.endsWith('.rgpub.io') } catch { return false } }

/** Applies the API's sets to the app's cards (changed in place). `forced` = codeKeys whose image is taken anyway. */
export function applyRiot(cards, data, forced = new Set()) {
  const api = new Map(data.sets.flatMap((s) => s.cards).map((c) => [codeKey(c.id), c]))
  const statsByCard = new Map()
  const changes = { image: [], stats: [], power: 0, review: [] }
  for (const c of cards) {
    const a = api.get(codeKey(c.code))
    if (!a) continue
    api.delete(codeKey(c.code))
    const { energy = null, might = null, power = '' } = a.stats
    // "CC" = two Power of the card's own domains (Core Rules 135.2.e.6).
    statsByCard.set(cardKey(c), { energy, might, power: energy == null ? null : power.trim().length })
    const url = a.media.find((m) => m.name === 'card_image_mockup')?.url
    if (url && (!isRiot(c.image) || forced.has(codeKey(c.code)))) {
      const image = `${MEDIA}/${data.version}/${url}`
      if (c.image !== image) changes.image.push({ card: c, image })
    }
    // Names and rarities are checked by hand: the API has mistakes of its own there.
    const name = [a.name, a.subtitle].map((x) => (x || '').trim()).filter(Boolean).join(', ').replace(/’/g, "'")
    const ours = [c.name, c.subtitle].filter(Boolean).join(', ')
    if (!c.types.includes('Legend') && name.toLowerCase() !== ours.toLowerCase()) changes.review.push(`${c.code} name: ${ours} / API ${name}`)
    if (a.rarityId && a.rarityId !== (c.rarity || '').toLowerCase()) changes.review.push(`${c.code} ${c.name} rarity: ${c.rarity} / API ${a.rarityId}`)
  }
  for (const c of cards) {
    const s = statsByCard.get(cardKey(c))
    if (!s) continue
    for (const k of ['energy', 'might']) if ((c[k] ?? null) !== s[k]) changes.stats.push(`${c.code} ${c.name} ${k} ${c[k]} -> ${s[k]}`)
    if ((c.power ?? null) !== s.power) changes.power++
    Object.assign(c, s)
  }
  changes.missing = [...api.values()].map((a) => `${a.id} ${a.name}`)
  return changes
}

/** Width and height from the first bytes of a PNG. */
async function pngSize(url) {
  const res = await fetch(url, { headers: { Range: 'bytes=0-31' } })
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`)
  const b = Buffer.from(await res.arrayBuffer())
  if (b.toString('latin1', 1, 4) !== 'PNG') throw new Error(`no PNG: ${url}`)
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }
}

async function main() {
  const args = process.argv.slice(2)
  const key = process.env.RIOT_API_KEY
  if (!key) throw new Error('RIOT_API_KEY is not set')
  const at = args.indexOf('--images')
  const forced = new Set(at < 0 ? [] : args[at + 1].split(',').map(codeKey))
  const res = await fetch(API, { headers: { 'X-Riot-Token': key } })
  if (!res.ok) throw new Error(`Riot API: HTTP ${res.status}`)
  const { data } = await res.json()
  if (!data?.sets?.length) throw new Error('Riot API: no sets in the answer')

  const file = new URL('../public/cards.json', import.meta.url)
  const doc = JSON.parse(fs.readFileSync(file, 'utf8'))
  const ch = applyRiot(doc.cards, data, forced)
  const images = []
  for (const { card, image } of ch.image) {
    const { w, h } = await pngSize(image)
    // The app shows Battlefields lying down; the API turns some of them upright.
    if (card.types.includes('Battlefield') && h > w) { ch.review.push(`${card.code} ${card.name} image is upright, kept ours`); continue }
    card.image = image
    images.push(card.code)
  }
  console.log(`Riot content ${data.version} (${data.lastUpdated})`)
  console.log(`Power changed on ${ch.power} cards`)
  console.log(`images from the API (${images.length}): ${images.join(' ')}`)
  console.log(`Energy / Might changed (${ch.stats.length}): ${ch.stats.join('; ') || 'none'}`)
  console.log(`in the API, not in the app: ${ch.missing.join('; ') || 'none'}`)
  console.log(`check by hand:\n  ${ch.review.join('\n  ') || 'nothing'}`)
  if (!args.includes('--write')) return console.log('Dry run, cards.json unchanged')
  fs.writeFileSync(file, JSON.stringify(doc, null, 2) + '\n')
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
