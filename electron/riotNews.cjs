// Riot's rules FAQ articles on playriftbound.com for the renderer (src/rulings.ts): the site's own sitemap and
// single news articles, nothing else. robots.txt allows everything.
async function fetchRiotNews(_req, _version) {
  return { ok: false, error: 'not implemented' }
}

module.exports = { fetchRiotNews }
