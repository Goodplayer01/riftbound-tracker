// Turns Riot's "<city>'s Top Decks" articles (playriftbound.com) into public/toplists.json: per Legend what
// its newest tournament lists run in the Main Deck, the sideboard and as Battlefields.

/** Newest lists kept per Legend: old ones show a meta that is gone. */
export const LISTS_PER_LEGEND = 12

const loose = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const ENTITIES = { amp: '&', nbsp: ' ', quot: '"', rsquo: "'", '#39': "'", '#x27': "'" }

const SECTIONS = { legend: 'legend', champion: 'champion', maindeck: 'main', battlefields: 'bf', runepool: 'rune', sideboard: 'side' }

/** Every deck in an article, as raw names: `{ legend, champion, main, bf, side }` with [copies, name] lines. */
export function parseTopDecks(html) {
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<\/(p|li|h\d|div|td|tr)>|<br\s*\/?>/g, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#?\w+);/g, (m, e) => ENTITIES[e] ?? m)
    .replace(/’/g, "'")
  const decks = []
  let deck = null
  let section = ''
  for (const raw of text.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const head = /^([A-Za-z ]+?)\s*:$/.exec(line)
    if (head) {
      section = SECTIONS[loose(head[1])] ?? ''
      if (section === 'legend') decks.push((deck = { legend: '', champion: [], main: [], bf: [], side: [] }))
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
  return decks
}

/**
 * Builds the file body from `[{ date, decks }]` with the catalogue's names. Lines the catalogue does not know
 * are dropped (typos in the article); a deck that is then clearly incomplete is left out.
 *   legends: { [full name]: { n, from, to, main, side, bf } }, cards as { [name]: [lists, copies] }
 */
export function buildToplists(articles, cards) {
  const display = (c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name)
  const names = new Map()
  const legendNames = new Map()
  for (const c of cards) {
    const m = c.types.includes('Legend') ? legendNames : names
    if (!m.has(loose(display(c)))) m.set(loose(display(c)), display(c))
  }
  // Riot's lists name a Signature card as printed ("Stormbringer"), the catalogue adds the champion to some.
  for (const c of cards) if (c.superTypes?.includes('Signature') && !names.has(loose(c.name))) names.set(loose(c.name), display(c))
  const known = (lines) => lines.flatMap(([n, name]) => (names.has(loose(name)) ? [[n, names.get(loose(name))]] : []))
  const total = (lines) => lines.reduce((s, [n]) => s + n, 0)

  const legends = {}
  let lists = 0
  for (const { date, decks } of [...articles].sort((a, b) => b.date.localeCompare(a.date))) {
    for (const d of decks) {
      const legend = legendNames.get(loose(d.legend))
      const main = known([...d.champion, ...d.main])
      const side = known(d.side)
      if (!legend || total(main) < 36 || total(main) > 40 || !side.length || total(side) > 10) continue
      const l = (legends[legend] ??= { n: 0, from: date, to: date, main: {}, side: {}, bf: {} })
      if (l.n >= LISTS_PER_LEGEND) continue
      l.n++
      l.from = date
      lists++
      for (const [key, lines] of [['main', main], ['side', side], ['bf', known(d.bf)]]) {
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
