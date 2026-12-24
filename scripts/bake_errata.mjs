// Bakes official card errata into public/card-errata.json from the playriftbound.com
// errata articles. Keyed by lower case card name ("name" or "name, subtitle"), so every printing
// of a card gets its errata. Add new errata articles to PAGES and run:
//   node scripts/bake_errata.mjs
import { readFileSync, writeFileSync } from 'node:fs'

const BASE = 'https://playriftbound.com/en-us/news/'
// Oldest first: a later article overrides an earlier errata of the same card.
const PAGES = [
  'rules-and-releases/riftbound-origins-card-errata',
  'rules-and-releases/riftbound-spiritforged-errata',
  'rules-and-releases/unleashed-errata-updates',
  'announcements/vendetta-errata-updates',
  'announcements/radiance-errata-updates',
]

/** Text lines of a block; `<br>` starts a new one. */
const lines = (s) =>
  s
    .split(/<br\s*\/?>/)
    .map((x) =>
      x
        .replace(/<[^>]+>/g, '')
        .replace(/&nbsp;/g, ' ')
        .replace(/&#x27;|&#39;|&rsquo;|’/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&gt;/g, '>')
        .replace(/&lt;/g, '<')
        .replace(/&amp;/g, '&')
        .replace(/▲/g, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)

/** Article body HTML: the longest string in __NEXT_DATA__ that holds the errata markers. */
function articleHtml(page) {
  const json = page.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]
  if (!json) throw new Error('no __NEXT_DATA__')
  let best = ''
  const walk = (v) => {
    if (typeof v === 'string') {
      if (v.includes('[NEW TEXT]') && v.length > best.length) best = v
    } else if (v && typeof v === 'object') Object.values(v).forEach(walk)
  }
  walk(JSON.parse(json))
  if (!best) throw new Error('no errata in article')
  return best
}

/**
 * Card name, [NEW TEXT], lines, ▲, [OLD TEXT], lines. The articles differ in heading
 * levels, so the card name is whatever line comes right before [NEW TEXT].
 */
export function parseErrata(html) {
  const rows = [...html.matchAll(/<(h\d|p)\b[^>]*>([\s\S]*?)<\/\1>/g)].flatMap(([, tag, inner]) => lines(inner).map((text) => ({ tag, text })))
  const out = {}
  let card = null
  let mode = null
  rows.forEach(({ tag, text }, i) => {
    if (rows[i + 1]?.text.startsWith('[NEW TEXT]')) {
      card = out[text] = { newText: [], oldText: [] }
      mode = null
    } else if (text.startsWith('[NEW TEXT]')) mode = 'newText'
    else if (text.startsWith('[OLD TEXT]')) mode = 'oldText'
    else if (tag !== 'p') mode = null // section heading like "Origins Cards"
    else if (card && mode) card[mode].push(text)
  })
  for (const [name, e] of Object.entries(out)) {
    if (!e.newText.length) delete out[name]
    else out[name] = { newText: e.newText.join('\n'), oldText: e.oldText.join('\n') }
  }
  return out
}

/** Riot's shorthand in articles as the app's symbols: [M] Might, [E] exhaust, [C] one power of the card's own
 *  domain. A card of two domains prints the any domain symbol there. */
export function appSymbols(text, domains) {
  const own = domains.length === 1 ? `[${domains[0] === 'Chaos' ? 'C' : domains[0]}]` : '[A]'
  return text.replace(/\[([MEC])\]/g, (_, s) => (s === 'M' ? '[S]' : s === 'E' ? '[T]' : own))
}

/** The catalogue card an article means and the key the app looks it up by. Units are "Champion, Title", other
 *  cards just their name; Legends often stand there with the title alone ("Unforgiven", "Dark Child, Starter"). */
export function errataCard(name, cards) {
  const n = name.toLowerCase()
  const full = (c) => (c.subtitle ? `${c.name}, ${c.subtitle}` : c.name).toLowerCase()
  const card = cards.find((c) => full(c) === n) ?? cards.find((c) => c.name.toLowerCase() === n)
  if (card) return { card, key: n }
  const legend = cards.find((c) => c.types.includes('Legend') && c.subtitle?.toLowerCase() === n.replace(/, starter$/, ''))
  return legend ? { card: legend, key: full(legend) } : null
}

if (process.argv[1]?.endsWith('bake_errata.mjs')) {
  const { cards } = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8'))
  const byName = {}
  for (const slug of PAGES) {
    const res = await fetch(`${BASE}${slug}/`, { headers: { 'User-Agent': 'Mozilla/5.0' } })
    if (!res.ok) throw new Error(`${slug}: HTTP ${res.status}`)
    const found = parseErrata(articleHtml(await res.text()))
    console.log(`${slug}: ${Object.keys(found).length} cards`)
    for (const [name, e] of Object.entries(found)) {
      const hit = errataCard(name, cards)
      if (!hit) throw new Error(`${slug}: no card "${name}" in the catalogue`)
      const text = (s) => appSymbols(s, hit.card.domains)
      byName[hit.key] = { newText: text(e.newText), oldText: text(e.oldText), source: `${BASE}${slug}/` }
    }
  }
  writeFileSync(new URL('../public/card-errata.json', import.meta.url), JSON.stringify({ byName }, null, 1) + '\n')
  console.log(`total: ${Object.keys(byName).length} cards`)
}
