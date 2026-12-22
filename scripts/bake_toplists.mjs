// Bakes public/toplists.json from Riot's tournament articles ("Utrecht's Top Decks", ...), found through the
// site's own sitemap (robots.txt allows everything). Runs in the "Bake matchups" workflow. The file is only
// rewritten when the lists changed. The app loads it live from main like prices.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { buildToplists, parseTopDecks } from './toplists_parse.mjs'

const SITEMAP = 'https://riftbound.leagueoflegends.com/en-us/sitemap_loc.xml'
const SOURCE = 'https://playriftbound.com/en-us/news/organizedplay/'
const OUT = new URL('../public/toplists.json', import.meta.url)
/** Fewer lists than this means the articles changed or did not load: keep the old file. */
const MIN_LISTS = 200

async function get(url) {
  const r = await fetch(url, { headers: { 'User-Agent': 'riftbound-tracker-bake' }, signal: AbortSignal.timeout(30000) })
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
  return r.text()
}

const urls = [...(await get(SITEMAP)).matchAll(/<loc>([^<]+top-decks\/?)<\/loc>/g)].map((m) => m[1])
const articles = await Promise.all(urls.map(async (url) => {
  const html = await get(url)
  const date = /"publishDate":"(\d{4}-\d{2}-\d{2})/.exec(html)?.[1]
  const decks = date ? parseTopDecks(html) : []
  console.log(`${date ?? 'no date'}  ${decks.length} decks  ${url}`)
  return { date: date ?? '', decks }
}))

const catalog = JSON.parse(readFileSync(new URL('../public/cards.json', import.meta.url), 'utf8'))
const body = buildToplists(articles, catalog.cards)
if (body.lists < MIN_LISTS) throw new Error(`only ${body.lists} lists`)

try {
  const { updatedAt: _u, source: _s, ...old } = JSON.parse(readFileSync(OUT, 'utf8'))
  if (JSON.stringify(old) === JSON.stringify(body)) {
    console.log('toplists unchanged')
    process.exit(0)
  }
} catch { /* first bake */ }
writeFileSync(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), source: SOURCE, ...body }) + '\n')
console.log(`toplists.json: ${body.lists} lists, ${Object.keys(body.legends).length} legends`)
