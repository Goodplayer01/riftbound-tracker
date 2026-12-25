// Riot's rules FAQ articles on playriftbound.com for the renderer (src/rulings.ts): the site's own site map and
// single news articles, nothing else. robots.txt allows everything.
const HOST = 'https://playriftbound.com'
const ARTICLE = /^\/en-us\/news\/[a-z0-9-]+\/[a-z0-9-]+\/$/
// An article has about 0.4 MB, the site map 0.1 MB.
const MAX_BYTES = 2 * 1024 * 1024

async function fetchRiotNews(req, version) {
  let path
  if (req && req.op === 'sitemap') path = '/en-us/sitemap_loc.xml'
  else if (req && req.op === 'article' && typeof req.path === 'string' && ARTICLE.test(req.path)) path = req.path
  else return { ok: false, error: 'invalid request' }
  try {
    const res = await fetch(HOST + path, {
      headers: { 'User-Agent': 'DeakrixRiftboundTracker/' + version + ' (rules FAQ)' },
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) return { ok: false, error: 'HTTP ' + res.status }
    if (new URL(res.url).origin !== HOST) return { ok: false, error: 'redirected to another site' }
    const parts = []
    let size = 0
    for await (const part of res.body) {
      size += part.length
      if (size > MAX_BYTES) return { ok: false, error: 'too large' }
      parts.push(part)
    }
    return { ok: true, text: Buffer.concat(parts).toString('utf8') }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
}

module.exports = { fetchRiotNews }
