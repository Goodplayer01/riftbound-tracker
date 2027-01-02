// Turns Riot's articles with tournament lists (playriftbound.com: "Utrecht's Top Decks", "Best-Ofs for the North American
// Championship", ...) into public/toplists.json: per Legend what its lists run in the Main Deck, the sideboard and as
// Battlefields.
import { banStatus } from '../src/banlist.ts'
import { displayCardName } from '../src/deckHelpers.ts'

/** Newest lists kept per Legend. */
export const LISTS_PER_LEGEND = 12

const loose = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const ENTITIES = { amp: '&', nbsp: ' ', quot: '"', rsquo: "'", '#39': "'", '#x27': "'" }
const words = (html) => html.replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? m).replace(/’/g, "'")

const SECTIONS = { legend: 'legend', champion: 'champion', maindeck: 'main', battlefields: 'bf', runepool: 'rune', sideboard: 'side' }

const textOf = (html) => words(html
  .replace(/<script[\s\S]*?<\/script>/g, '')
  .replace(/<\/(p|li|h\d|div|td|tr)>|<br\s*\/?>/g, '\n')
  .replace(/<[^>]+>/g, ''))

/** An article's title and the day it came out. */
export const articleHead = (html) => ({
  title: words(/<meta property="og:title" content="([^"]*)"/.exec(html)?.[1] ?? '').trim(),
  date: /"publishDate":"(\d{4}-\d{2}-\d{2})/.exec(html)?.[1] ?? '',
})

/** Every deck in an article, as raw names: `{ legend, rank, champion, main, bf, side }` with [copies, name] lines. `rank` is
 *  its place in the tournament, 0 where the article does not say. */
export function parseTopDecks(html) {
  const decks = []
  let deck = null
  let section = ''
  let rank = 0
  for (const raw of textOf(html).split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const place = /^Overall Rank(?:ing)?\s*:\s*#?(\d+)/i.exec(line)
    if (place) rank = Number(place[1])
    const head = /^([A-Za-z ]+?)\s*:$/.exec(line)
    if (head) {
      section = SECTIONS[loose(head[1])] ?? ''
      if (section === 'legend') {
        decks.push((deck = { legend: '', rank, champion: [], main: [], bf: [], side: [] }))
        rank = 0
      }
      continue
    }
    if (!deck || !section) continue
    if (section === 'legend') {
      deck.legend = line.replace(/^\d+\s+/, '')
      section = ''
      continue
    }
    const m = /^(\d+)x?\s+(.+)$/.exec(line)
    if (m && deck[section]) deck[section].push([Number(m[1]), m[2]])
    else if (!m) section = ''
  }
  // A heading nothing could be read under says that the articles look different now.
  if (!decks.length && /(^|\n)\s*Main Deck\s*:/i.test(textOf(html))) throw new Error('deck lists that cannot be read')
  return decks
}

const total = (lines) => lines.reduce((s, [n]) => s + n, 0)

/** The catalogue's name for a card as the articles write it. */
function namesOf(cards) {
  const names = new Map()
  const legends = new Map()
  for (const c of cards) {
    const m = c.types.includes('Legend') ? legends : names
    if (!m.has(loose(displayCardName(c)))) m.set(loose(displayCardName(c)), displayCardName(c))
  }
  // Riot's lists name a Signature card as printed ("Stormbringer"), the catalogue adds the champion to some.
  for (const c of cards) if (c.superTypes?.includes('Signature') && !names.has(loose(c.name))) names.set(loose(c.name), displayCardName(c))
  return { names, legends }
}

/** Lists of one tournament with a card that is banned today: it was played before the ban, whenever the article came. */
export function playedBanned(decks, cards) {
  const banned = new Set(cards.filter((c) => banStatus(c) === 'banned').map((c) => loose(displayCardName(c))))
  return decks.some((d) => [...d.champion, ...d.main, ...d.side, ...d.bf].some(([, name]) => banned.has(loose(name))))
}

/**
 * Builds the file body from `[{ date, decks }]` with the catalogue's names. Lines the catalogue does not know are dropped
 * (typos in the article); a deck that is then clearly incomplete is left out, and the same list printed twice counts once.
 *   legends: { [full name]: { n, from, to, rank?, main, side, bf } }, cards as { [name]: [lists, copies] }
 */
export function buildToplists(articles, cards) {
  const { names, legends: legendNames } = namesOf(cards)
  const known = (lines) => lines.flatMap(([n, name]) => (names.has(loose(name)) ? [[n, names.get(loose(name))]] : []))

  const legends = {}
  const had = new Set()
  let lists = 0
  for (const { date, decks } of [...articles].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const d of decks) {
      const legend = legendNames.get(loose(d.legend))
      // Some lists already have the champion among their 40 cards.
      const inside = total(d.main) >= 40 && d.champion.every(([, name]) => d.main.some(([, n]) => loose(n) === loose(name)))
      const main = known(inside ? d.main : [...d.champion, ...d.main])
      const side = known(d.side)
      if (!legend || total(main) < 36 || total(main) > 40 || !side.length || total(side) > 10) continue
      const bf = known(d.bf)
      const same = JSON.stringify([legend, ...[main, side, bf].map((lines) => lines.map((l) => l.join(' ')).sort())])
      if (had.has(same)) continue
      had.add(same)
      const l = (legends[legend] ??= { n: 0, from: date, to: date, main: {}, side: {}, bf: {} })
      if (l.n >= LISTS_PER_LEGEND) continue
      l.n++
      l.from = date
      if (d.rank) l.rank = Math.min(l.rank ?? Infinity, d.rank)
      lists++
      for (const [key, lines] of [['main', main], ['side', side], ['bf', bf]]) {
        const seen = new Set()
        for (const [n, name] of lines) {
          const e = (l[key][name] ??= [0, 0])
          if (!seen.has(name)) e[0]++
          seen.add(name)
          e[1] += n
        }
      }
    }
  }
  return { lists, legends }
}
