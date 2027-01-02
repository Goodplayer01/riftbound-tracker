// Bakes public/toplists.json from the tournament lists in Riot's news ("Utrecht's Top Decks", "Best-Ofs for the North
// American Championship", ...), found through the site's own sitemap (robots.txt allows everything). Only lists of the format
// public/meta.json is about, so this runs after bake_meta.mjs in the "Bake meta" workflow. The file is only rewritten when
// the lists changed. The app loads it live from main like prices.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { BANS } from '../src/banlist.ts'
import { getText } from './fetch_retry.mjs'
import { articleHead, buildToplists, parseTopDecks, playedBanned } from './toplists_parse.mjs'

const SITEMAP = 'https://riftbound.leagueoflegends.com/en-us/sitemap_loc.xml'
const SOURCE = 'https://playriftbound.com/en-us/news/organizedplay/'
const OUT = new URL('../public/toplists.json', import.meta.url)
const read = (file) => { try { return JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')) } catch { return null } }

const since = read('../public/meta.json')?.from ?? BANS.from
const { cards } = read('../public/cards.json')

const pages = [...(await getText(SITEMAP)).matchAll(/<url>([\s\S]*?)<\/url>/g)]
  .map(([, entry]) => ({ url: /<loc>([^<]+)</.exec(entry)?.[1] ?? '', changed: /<lastmod>([^<]+)</.exec(entry)?.[1] ?? '' }))
  .filter(({ url, changed }) => url.includes('/news/') && (!changed || changed >= since))
if (!pages.length) throw new Error('no news since the format began: the sitemap looks different')

const articles = []
// One after another: the site answers many at once with nothing at all.
for (const { url } of pages) {
  const html = await getText(url, { limit: 60000 })
  const head = articleHead(html)
  const decks = head.date >= since ? parseTopDecks(html) : []
  const old = playedBanned(decks, cards)
  if (decks.length && !old) articles.push({ ...head, url, decks })
  console.log(`${head.date || 'no date'}  ${decks.length} decks${old ? ' from before the ban' : ''}  ${url}`)
}

const body = {
  since,
  articles: articles.map(({ date, title, url }) => ({ date, title, url })).sort((a, b) => b.date.localeCompare(a.date)),
  ...buildToplists(articles, cards),
}
const before = read('../public/toplists.json')
if (before?.since === since && body.lists < before.lists) throw new Error(`${body.lists} lists, there were ${before.lists}`)
if (before) {
  const { updatedAt: _u, source: _s, ...old } = before
  if (JSON.stringify(old) === JSON.stringify(body)) {
    console.log('toplists unchanged')
    process.exit(0)
  }
}
writeFileSync(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), source: SOURCE, ...body }) + '\n')
console.log(`toplists.json: ${body.lists} lists since ${since}, ${Object.keys(body.legends).length} legends`)
