// Riot API bake: matching by code, Power on every print, images only where ours is not Riot's.
import fs from 'fs'
import { applyRiot, codeKey } from './bake_riot.mjs'

const assert = (ok, msg) => { if (!ok) throw new Error(msg) }

assert(codeKey('OGN-303*/298') === 'ogn-303*' && codeKey('RAD-R01') === 'rad-r01', 'codes match without the set size')

const riot = 'https://cmsassets.rgpub.io/x.png'
const ours = (o) => ({ name: 'Zap', subtitle: null, types: ['Spell'], rarity: 'Rare', domains: ['Fury'], energy: 3, image: riot, ...o })
const theirs = (id, o = {}) => ({ id, name: 'Zap', subtitle: '', rarityId: 'rare', stats: { energy: 3, power: 'CC' }, media: [{ name: 'illustration', url: 'media/en/a.png' }, { name: 'card_image_mockup', url: `media/en/${codeKey(id)}.png` }], ...o })
const cards = [
  ours({ code: 'OGN-001/298' }),
  ours({ code: 'OGN-001a/298', image: 'https://static.dotgg.gg/x.webp' }),
  ours({ code: 'P-1', set: 'PROMO', image: 'https://static.dotgg.gg/p.webp' }),
  ours({ code: 'OGN-002/298', name: 'Wind', energy: 3 }),
  ours({ code: 'OGN-003/298', name: 'Fury Rune', types: ['Rune'], energy: 0, might: 0 }),
  ours({ code: 'OGN-004*/298', name: 'Other' }),
]
const data = {
  version: '1.2.3',
  sets: [{ cards: [
    theirs('OGN-001/298'),
    theirs('OGN-001a/298'),
    theirs('OGN-002/298', { name: 'Wind', stats: { energy: 4, power: 'C ' } }),
    theirs('OGN-003/298', { name: 'Fury Rune', stats: { cost: '', power: '' } }),
    theirs('OGN-004*/298', { name: 'Other', rarityId: 'epic', stats: { energy: 3, power: '' } }),
    theirs('OGN-009/298', { name: 'New' }),
  ] }],
}
const ch = applyRiot(cards, data, new Set(['ogn-004*']))
assert(cards.map((c) => c.power).join() === '2,2,2,1,,0', 'Power from the API, also for the promo print; a rune has none')
assert(cards[3].energy === 4 && cards[4].energy === null && cards[4].might === null, 'Energy follows the API, no cost is empty, not 0')
assert(ch.image.map((x) => x.card.code).join() === 'OGN-001a/298,OGN-004*/298', 'images: not from Riot yet, or asked for')
assert(ch.image[0].image === 'https://map.rgpub.io/public/riftbound/1.2.3/media/en/ogn-001a.png', 'full card image at the content version')
assert(ch.missing.join() === 'OGN-009/298 New' && ch.review.length === 1, 'new cards and a different rarity are reported')

// The baked file: every card with an Energy cost from a released set knows its Power.
const all = JSON.parse(fs.readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8')).cards
const main = all.filter((c) => ['OGN', 'OGS', 'SFD', 'UNL', 'VEN', 'RAD'].includes(c.set) && c.energy != null && !c.types.includes('Token'))
const without = main.filter((c) => c.power == null)
assert(main.length > 1000 && !without.length, `Power missing: ${without.map((c) => c.code).join(' ')}`)
assert(all.every((c) => c.power == null || (Number.isInteger(c.power) && c.power >= 0 && c.power <= 4)), 'Power is 0 to 4')

console.log('check_riot ok')
