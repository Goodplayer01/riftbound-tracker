// Official rulings: reading Riot's FAQ articles, keeping them up to date, finding cards and rule numbers in them.
// Every text, card and article here is made up, only the structure is Riot's.
import { createRequire } from 'node:module'
import { cardNames, cardRulings, cardsIn, cleanRulings, faqArticles, isCurrent, keywordRules, knownRules, loadRulings, parseArticle, readBlocks, ruleRefs } from '../src/rulings.ts'
import { searchRules } from '../src/rules.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}\n  got      ${JSON.stringify(a)}\n  expected ${JSON.stringify(b)}`)

// —— Reading an article ——

const article = (blades, title = 'Test FAQ', publishDate = '2026-05-01T10:00:00Z') =>
  `<html><script>var a = 1</script><script id="__NEXT_DATA__" type="application/json">${JSON.stringify({
    props: { pageProps: { page: { title: 'Page', blades: [{ type: 'articleMasthead', title, publishDate }, ...blades] } } },
  })}</script></html>`
const text = (body) => ({ type: 'articleRichText', richText: { body } })
const read = (...blades) => parseArticle(article(blades)).items

// Bold question, answer, relevant rules in italics; separated by empty paragraphs or lines. The welcome is left out.
same(read(text(`
  <p>Welcome, this is [E] for exhaust.</p><h2>Tricky Things</h2>
  <p><strong>Can Bob pay [C] or [A][2]?</strong></p><p>Yes.<br>Bob&rsquo;s [M] stays &amp; he may <strong>not</strong> [E].</p>
  <ul><li>One<ul><li>Inner</li></ul></li><li><p>Two</p><p>more</p></li></ul>
  <blockquote><p>Example: Bob sits.</p></blockquote>
  <p><em>Relevant rules: 101.1.a, 204 and its subrules, 101.1.a.</em></p><p>&nbsp;</p><hr>
  <p><strong>Second</strong><strong> question?</strong></p><ol><li>First</li><li>Then</li></ol>`)), [
  { topic: 'Tricky Things', q: 'Can Bob pay [Power] or [A][2]?', a: ["Yes.\nBob's [S] stays & he may not [T].", '• One', '◦ Inner', '• Two\nmore', '> Example: Bob sits.'], rules: ['101.1.a', '204'] },
  { topic: 'Tricky Things', q: 'Second question?', a: ['1. First', '2. Then'], rules: [] },
], 'bold questions')

// Accordions, with the blade's heading as the topic.
same(read(
  { type: 'articleRichTextAccordion', header: { title: 'Fighting' }, groups: [{ label: 'Q: Who wins?', content: { body: '<p>The bigger one.</p>' } }, { label: 'Nobody answers?', content: null }] },
), [{ topic: 'Fighting', q: 'Who wins?', a: ['The bigger one.'], rules: [] }], 'accordion')

// Headings, "Q:" in normal weight, tables with a revised card or with rules.
same(read(text(`<h2>Cards</h2><h3>Bob, the Tall</h3><p>Q: Is he tall?</p><p>He is.</p>
  <table><tbody><tr><td><strong>Bob</strong></td></tr><tr><td>Old text</td><td>New<br>text</td></tr></tbody></table>
  <table><tr><td>101.1.</td><td>A rule.</td></tr></table>`)), [
  { topic: 'Bob, the Tall', q: 'Is he tall?', a: ['He is.', '> # Bob', '> Old text | New\ntext', '> 101.1. A rule.'], rules: [] },
], 'questions with a Q and tables')

// A headed section that asks nothing is a ruling under its heading; a question in normal weight after a quote is one too.
same(read(text(`<h2>Changes</h2><h3>Sitting</h3><p>Units may sit.</p><blockquote>Example</blockquote><p>But what about gear?</p><p>No.</p><h2>Empty heading</h2>`)), [
  { topic: 'Changes', q: 'Sitting', a: ['Units may sit.', '> Example'], rules: [] },
  { topic: 'Sitting', q: 'But what about gear?', a: ['No.'], rules: [] },
], 'sections and a plain question')
same(read(text('<h2>Sitting</h2><p>Bob asks himself: why? Nobody knows.</p><p>Is it a question? asks Bob.</p>'))[0].a.length, 2, 'a question mark inside an answer starts nothing')

const page = parseArticle(article([text('<h2>A</h2><p>b</p>')], 'Bob&#39;s <b> &quot;FAQ&quot;'))
same([page.title, page.at], ['Bob\'s <b> "FAQ"', '2026-05-01'], 'title and day')
for (const broken of ['', '<html></html>', '<script id="__NEXT_DATA__">{oops</script>', '<script id="__NEXT_DATA__">{"props":{}}</script>']) {
  let threw = false
  try { parseArticle(broken) } catch { threw = true }
  assert(threw, `no article: ${broken}`)
}
same(readBlocks('<p>Never closed <strong>bold<p>Next <!-- <p>no</p> --><script>alert("<p>no</p>")</script><img alt="a > b">one').map((b) => b.text).filter(Boolean), ['Never closed bold', 'Next one'], 'sloppy markup, comments and scripts')
same(readBlocks('<p>1 &lt; 2 &unknown; &#x41; &#99999999;</p>')[0].text, '1 < 2 &unknown; A', 'entities')

// —— Site map and loading ——

const loc = (path, mod) => `<url><loc>https://playriftbound.com${path}</loc>${mod ? `<lastmod>${mod}</lastmod>` : ''}</url>`
const A = '/en-us/news/rules/alpha-faq/'
const B = '/en-us/news/organizedplay/beta-rules-faq-and-more/'
const map = (a = '1', b = '1') => `<urlset>${loc(A, a)}${loc(B, b)}${loc('/en-us/news/rules/product-drawing-faq/', '1')}${loc('/en-us/news/rules/qualification-faq/', '1')}${loc('/en-us/news/rules/faqs-are-fun/', '1')}${loc('/de-de/news/rules/alpha-faq/', '1')}${loc('/en-us/faq/', '1')}<url><loc>https://example.com${A}</loc></url></urlset>`
same(faqArticles(map()), [{ path: A, mod: '1' }, { path: B, mod: '1' }], 'site map')
same(faqArticles('<html>maintenance</html>'), [], 'no site map')

const site = { map: map(), [A]: article([text('<h2>Old</h2><p>old one</p>')], 'Alpha', '2026-01-01'), [B]: article([text('<h2>New</h2><p>new one</p><h2>More</h2><p>more</p>')], 'Beta', '2026-06-01') }
let asked = []
const ask = async (req) => {
  asked.push(req.path ?? req.op)
  const t = site[req.path ?? 'map']
  if (t instanceof Error) throw t
  return t == null ? { ok: false, error: 'HTTP 404' } : { ok: true, text: t }
}
const load = async (prev) => { asked = []; return loadRulings(prev, ask) }
const stale = (f) => ({ ...f, at: f.at - 2 * 864e5 })

const first = await load(null)
same(first.sources.map((s) => s.title), ['Beta', 'Alpha'], 'newest article first')
same(first.items.map((i) => [i.id, i.src, i.q]), [['beta-rules-faq-and-more-1', 0, 'New'], ['beta-rules-faq-and-more-2', 0, 'More'], ['alpha-faq-1', 1, 'Old']], 'ids and sources')
assert((await load(first)) === first && !asked.length, 'at most once a day')
await load({ ...first, at: Date.now() + 30 * 864e5 })
same(asked, ['sitemap'], 'a clock that ran ahead does not stop the updates')
const again = await load(stale(first))
same([asked, again.items], [['sitemap'], first.items], 'unchanged articles are not loaded again')
assert(again.at > stale(first).at, 'an unchanged check counts for the day')

site.map = map('2')
site[A] = article([text('<h2>Old, revised</h2><p>newer</p>')], 'Alpha', '2026-01-01')
const changed = await load(stale(first))
same([asked, changed.items.map((i) => i.q)], [['sitemap', A], ['New', 'More', 'Old, revised']], 'only the changed article is loaded')
for (const [why, answer] of [['fails', null], ['throws', new Error('gone')], ['is suddenly empty', article([])], ['is no article', '<html>']]) {
  site[A] = answer
  const kept = await load(stale(first))
  same([kept.items, kept.at], [first.items, stale(first).at], `an article that ${why} keeps its old copy and is tried again`)
}
const partly = await load(null)
same([partly.sources.length, partly.at], [1, 0], 'one article of two is shown and the other one tried again')
site.map = null
const old = stale(first)
assert((await load(old)) === old && (await load(null)) === null, 'offline keeps the old file')
globalThis.window = {} // a plain browser
assert((await loadRulings(old)) === old, 'no bridge keeps the old file')
site.map = map('1')
site[A] = article([text('<h2>Back</h2><p>again</p>')], 'Alpha', '2026-01-01')
await load({ ...first, sources: first.sources.map((s) => ({ ...s, mod: '0 1' })) })
same(asked, ['sitemap', A, B], 'a new reader reads every article again, also on the same day')

// The stored file: anything broken is thrown away, it is only a cache.
assert(cleanRulings(JSON.parse(JSON.stringify(first))).items.length === 3, 'a stored file stays')
const source = first.sources[0]
const item = first.items[0]
for (const raw of [null, undefined, 1, 'x', [], {}, { at: 1 }, { ...first, at: '1' }, { ...first, sources: {} }, { ...first, items: null }, { ...first, items: [] }, { ...first, items: [null] },
  { ...first, sources: [null, source] }, { ...first, sources: [{ ...source, path: '.example.com/' }, source] }, { ...first, sources: [source] }, { ...first, items: [{ ...item, src: -1 }] },
  { ...first, items: [{ ...item, a: 'text' }] }, { ...first, items: [{ ...item, a: [1] }] }, { ...first, items: [{ ...item, rules: undefined }] }, { ...first, items: [{ ...item, topic: 5 }] }]) {
  assert(cleanRulings(raw) === null, `broken file: ${JSON.stringify(raw)?.slice(0, 120)}`)
}

// —— Which card ——

const card = (name, types, more = {}) => ({ id: `${name}${more.subtitle ?? ''}${more.code ?? ''}`, code: 'TST-001', set: 'TST', name, types, superTypes: [], domains: [], ...more })
const tall = card('Bob', ['Unit'], { subtitle: 'Very Tall' })
const cards = [
  tall, card('Bob', ['Unit'], { subtitle: 'Very Tall', code: 'TST-001-P' }), card('Bob', ['Unit'], { subtitle: 'the Small' }), card('Bob', ['Legend'], { subtitle: 'Loose Screw' }),
  card('Shove', ['Spell']), card('Shove of Kindness', ['Spell']), card("Ann's Clock", ['Gear']), card('Tickle', ['Spell'], { subtitle: 'Ann' }), card('The Big Drum', ['Gear']), card('Sit Down', ['Spell']),
  card('Helper', ['Unit'], { superTypes: ['Token'] }), card('Boost', ['Token']), card('Lamp (DE)', ['Gear']),
]
const names = cardNames(cards)
const inText = (s) => [...cardsIn(s, names).keys()]
for (const [s, want] of [
  ['Shove hits Bob, Very Tall.', ['Shove', 'Bob, Very Tall']],
  ['Bob alone, or Bob the plumber, is nobody', []],
  ['Bob, The Small and Loose Screw', ['Bob, the Small', 'Loose Screw']],
  ['Shove of Kindness is no Shove', ['Shove of Kindness']],
  ['Shove your unit. Shove Mountains. Shoves. Shove-off. Preshove', []],
  ['Does Shove count? “Shove” does, Shove\'s cost too', ['Shove']],
  ['Ann’s Clock and Ann\'s Clock', ["Ann's Clock"]],
  ['shove, SHOVE and Shove', ['Shove']],
  ['Tickle and Ann', ['Tickle']],
  ['play the Big Drum, not the big drum', ['The Big Drum']],
  ['Sit down please', []],
  ['Boost a Lamp', ['Lamp']],
  ['', []],
]) same(inText(s), want, `cards in: ${s}`)
assert(names.get('bob').find((n) => n.name === 'Bob, Very Tall').card === tall, 'a name leads to the ordinary print')

const ruling = (id, q, a, more) => ({ id, src: 0, q, a: [a], rules: [], ...more })
const file = { at: 1, sources: [source], items: [
  ruling('mention', 'What wins?', 'Shove does.'),
  ruling('about', 'Does Shove hurt?', 'A Helper says no.'),
  ruling('topic', 'And now?', 'Yes.', { topic: 'Shove' }),
  ruling('head', 'New texts', '> # Shove'),
  ruling('longer', 'Shove of Kindness?', 'Yes.'),
  ruling('token', 'May Helper sit?', 'Yes.'),
] }
const rules = { docs: [
  { id: 'core', lastUpdated: '2026-05-01', rules: [
    { n: '101', t: 'Shoving', h: true }, { n: '101.1', t: 'A push.\nExample: Shove pushes a Helper token.' }, { n: '102', t: 'A Helper token is a 1 [M] unit.' },
    { n: '103', t: 'Hidden', h: true }, { n: '800', t: 'Keyword Glossary', h: true }, { n: '811', t: 'Hidden', h: true }, { n: '811.1', t: 'Hidden' }, { n: '812', t: 'No Such Keyword', h: true },
  ] },
  { id: 'tournament', lastUpdated: 'May 1, 2026', rules: [{ n: '101', t: "Bring Ann's Clock." }, { n: '204.8', t: 'Sit.' }] },
  { id: 'other', rules: [{ n: '1', t: 'Shove' }] },
] }
const of = (name) => { const r = cardRulings(cards.find((c) => c.name === name), cards, file, rules); return [r.faq.map((x) => x.id), r.rules.map((x) => `${x.doc} ${x.rule.n}`)] }
same(of('Shove'), [['about', 'topic', 'head', 'mention'], ['core 101.1']], 'questions about a card come before mentions')
same(of('Helper'), [['token'], ['core 102']], 'a token gets its questions and its definition only')
same(of("Ann's Clock"), [[], ['tournament 101']], 'tournament rules')
same(of('Boost'), [[], []], 'helper cards are never meant')
same(cardRulings(tall, cards, null, null), { faq: [], rules: [] }, 'nothing loaded')

// —— Rule numbers ——

const known = knownRules(rules)
const refs = (s, doc = 'core') => ruleRefs(s, doc, known).map((p) => (typeof p === 'string' ? p : `<${p.doc} ${p.id}>`)).join('')
for (const [s, want, doc] of [
  ['See rule 811. Hidden', 'See rule <core 811>. Hidden'],
  ['rules 101 and 102, 811.1.', 'rules <core 101> and <core 102>, <core 811.1>.'],
  ['deals 101 damage to 102 units', 'deals 101 damage to 102 units'],
  ['rule 999 and 811.9 are gone', 'rule 999 and 811.9 are gone'],
  ['811.1.b2, 1811.1, v811.1x', '811.1.b2, 1811.1, v811.1x'],
  ['See CR 811. Hidden, see 204.8', 'See CR <core 811>. Hidden, see <tournament 204.8>', 'tournament'],
  ['', ''],
]) same(refs(s, doc), want, `rule numbers in: ${s}`)
same(knownRules(null)({ doc: 'core', id: '101' }), false, 'no rules loaded')
same([...keywordRules(rules)], [['hidden', '811']], 'a keyword leads to its heading in the glossary')
same([keywordRules(null).size, keywordRules({ docs: [] }).size], [0, 0], 'keywords without rules')

const on = (at) => ({ ...source, at })
same(['2026-04-30', '2026-05-01', '2026-05-02', ''].map((d) => isCurrent(on(d), rules)), [false, true, true, false], 'article against the rules')
const words = { docs: [{ ...rules.docs[0], lastUpdated: 'May 1, 2026' }] }
same([isCurrent(on('2026-04-30'), words), isCurrent(on('2026-05-01'), words), isCurrent(on('2026-05-01'), null)], [false, true, false], 'the date in words, no rules')

same(searchRules(rules.docs[1].rules, 'clock anns').map((r) => r.n), ['101'], 'search without apostrophes')
same(searchRules([{ n: '1', t: 'Ann’s' }], "ann's").length, 1, 'search with the other apostrophe')

// —— electron/riotNews.cjs: two kinds of requests, one host ——

const { fetchRiotNews } = createRequire(import.meta.url)('../electron/riotNews.cjs')
const realFetch = globalThis.fetch
let sent = []
let answer = (url) => Object.defineProperty(new Response('hi ü'), 'url', { value: url })
globalThis.fetch = async (url, init) => { sent.push([url, init]); return answer(url) }
try {
  same(await fetchRiotNews({ op: 'sitemap' }, '1.2.3'), { ok: true, text: 'hi ü' }, 'site map request')
  same(await fetchRiotNews({ op: 'article', path: A }, '1.2.3'), { ok: true, text: 'hi ü' }, 'article request')
  same(sent.map(([url]) => url), ['https://playriftbound.com/en-us/sitemap_loc.xml', `https://playriftbound.com${A}`], 'addresses')
  assert(sent.every(([, i]) => i.headers['User-Agent'] === 'DeakrixRiftboundTracker/1.2.3 (rules FAQ)' && i.signal instanceof AbortSignal), 'user agent and timeout')
  sent = []
  for (const req of [undefined, null, 'sitemap', {}, { op: 'get', path: A }, { op: 'article' }, { op: 'article', path: [A] }, ...[
    `https://example.com${A}`, `//example.com${A}`, `@example.com${A}`, '/en-us/news/rules/', '/en-us/news/rules/../../admin/', '/en-us/news/Rules/alpha-faq/', '/de-de/news/rules/alpha-faq/', `${A}?x=1`, `${A}#x`, `${A}\n`, '/en-us/news/a/b/c/', '/en-us/news/%2e/b/',
  ].map((path) => ({ op: 'article', path }))]) {
    same(await fetchRiotNews(req, '1'), { ok: false, error: 'invalid request' }, `refused: ${JSON.stringify(req)}`)
  }
  same(sent, [], 'a refused request never leaves the computer')
  const error = async () => (await fetchRiotNews({ op: 'sitemap' }, '1')).error
  answer = () => new Response('', { status: 404 })
  same(await error(), 'HTTP 404', 'error page')
  answer = () => Object.defineProperty(new Response('x'), 'url', { value: 'https://example.com/' })
  same(await error(), 'redirected to another site', 'foreign redirect')
  answer = (url) => Object.defineProperty(new Response(new Uint8Array(6 * 1024 * 1024)), 'url', { value: url })
  same(await error(), 'too large', 'size limit')
  answer = () => { throw new Error('offline') }
  same(await error(), 'Error: offline', 'no connection')
} finally {
  globalThis.fetch = realFetch
}

// Broken markup of any size must not freeze the window: an article that never finishes would load again at every start.
const began = performance.now()
for (const unit of ['<!--', '<script>', '<a ', '<a "', "<a \"'"]) readBlocks(unit.repeat(200_000 / unit.length))
faqArticles('<url>'.repeat(40_000))
assert(performance.now() - began < 3000, `hostile markup took ${Math.round(performance.now() - began)} ms`)
same(readBlocks('<p>&constructor;</p>')[0].text, '&constructor;', 'inherited names are no entities')

console.log('check_rulings ok')
