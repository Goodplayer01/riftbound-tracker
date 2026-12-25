/** Riot's official rules FAQs (one article per set on playriftbound.com), read live and kept on this computer.
 *  Nothing of them is shipped with the app: it loads the articles for the user, shows them with their source and
 *  finds the cards they talk about. */
import { displayCardName, printScore } from './deckHelpers.ts'
import { KEYWORD_LABEL_TO_ID, type KeywordId } from './keywords.ts'
import type { Rule, RulesFile } from './rules'
import type { Card } from './types'

/** One question with its answer. `src` points into `sources`, `topic` is the heading above it. `a` are the answer's
 *  paragraphs in reading order, with the app's symbols ([T], [S], [A], [2] ...): "> " starts a quoted card, rule or
 *  example, "# " a heading inside the answer, "• ", "◦ " or "1. " a list item. `rules` are the numbers Riot lists as
 *  relevant. */
export type Ruling = { id: string; src: number; topic?: string; q: string; a: string[]; rules: string[] }
/** `at`: the day the article was published, so an old answer can be told from a new one. `mod`: when it last changed
 *  according to Riot's site map, so only new and changed articles are loaded again. */
export type RulingSource = { path: string; title: string; at: string; mod: string }
/** `rb.rulings.v1`, a cache (never in a backup). `at`: last successful check. */
export type RulingsFile = { at: number; sources: RulingSource[]; items: Ruling[] }

/** Where Da Rules opens: a rule by its number, or a question of the FAQ by its id. `card`: whose detail the user came
 *  from, for the way back. */
export type RulesTarget = { doc: 'core' | 'tournament' | 'faq'; id: string; card?: Card }

/** What the official sources say about one card. */
export type CardRulings = { faq: Ruling[]; rules: { doc: 'core' | 'tournament'; rule: Rule }[] }

const list = <T>(v: T[] | null | undefined): T[] => (Array.isArray(v) ? v : [])
const str = (v: unknown) => (typeof v === 'string' ? v : '')

// —— Reading an article ——

/** Riot's shorthand as the app's symbols. [C] is Power of the card's own domain there, but the Chaos rune here. */
const SHORTHAND: Record<string, string> = { E: 'T', M: 'S', C: 'Power', R: 'Fury', G: 'Calm', B: 'Mind', O: 'Body', P: 'C', Y: 'Order' }
export const appSymbols = (s: string) => s.replace(/\[([EMCRGBOPY])\]/g, (_, k: string) => `[${SHORTHAND[k]}]`)

/** Typographic apostrophes as straight ones, so names and searches match however they are typed. */
const straight = (s: string) => s.replace(/[’‘ʼ]/g, "'")

const ENTITY: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", rsquo: "'", lsquo: "'", ldquo: '“', rdquo: '”', hellip: '…', mdash: '—', ndash: '–' }

function clean(s: string) {
  const text = s.replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (all, dec, hex, name) => {
    const code = dec ? Number(dec) : parseInt(hex, 16)
    return name ? (Object.hasOwn(ENTITY, name.toLowerCase()) ? ENTITY[name.toLowerCase()] : all) : code <= 0x10ffff ? String.fromCodePoint(code) : ''
  })
  return appSymbols(straight(text).replace(/ˮ/g, '”').replace(/[\u200b-\u200d\u2060]/g, '').replace(/\s+/g, ' ').trim())
}

/** `p`: a paragraph of the article itself. `part`: a list item, quote or table row with its mark in front of the
 *  text. `gap`: an empty paragraph or a line. `bold`: nothing in it is set in normal weight. */
type Block = { kind: 'head' | 'p' | 'part' | 'gap'; text: string; bold?: boolean; level?: number }

/** An article's markup as blocks in reading order. Knows the tags Riot uses and forgives those that are never closed;
 *  the markup itself never reaches the page. */
export function readBlocks(html: string): Block[] {
  const out: Block[] = []
  let lines: { text: string; bold: boolean }[] = []
  let text = ''
  let thin = false // the running line holds text that is not bold
  let bold = 0
  let level = 0
  let quote = 0
  let mark = '' // of the list item that just started
  let row: string[] | null = null
  let title = true // everything in the table row so far is bold
  const lists: number[] = [] // the open lists: 0 for bullets, else the next number

  const endLine = () => {
    const t = clean(text)
    if (t) lines.push({ text: t, bold: !thin })
    text = ''
    thin = false
  }
  const endBlock = () => {
    endLine()
    if (row) return // a table cell keeps its lines until it ends
    if (lists.length || quote) {
      const t = lines.map((l) => l.text).join('\n').replace(/^[○●•] ?/, '') // some bullets are typed
      const last = out[out.length - 1]
      // Another paragraph of the same list item stays in it.
      if (t && !mark && lists.length && last?.kind === 'part') last.text += `\n${t}`
      else if (t) out.push({ kind: 'part', text: `${quote ? '> ' : ''}${mark}${t}` })
      if (t) mark = ''
    } else {
      // A bold line inside a normal paragraph is a heading or question of its own.
      const runs: typeof lines = []
      for (const l of lines) {
        const last = runs[runs.length - 1]
        if (last?.bold === l.bold) last.text += `\n${l.text}`
        else runs.push(l)
      }
      out.push(...runs.map((r): Block => (level ? { kind: 'head', level, text: r.text } : { kind: 'p', ...r })))
    }
    lines = []
    bold = 0
    level = 0
  }
  const endCell = () => {
    endLine()
    if (!row) return
    if (lines.length) row.push(lines.map((l) => l.text).join('\n'))
    title &&= lines.every((l) => l.bold)
    lines = []
  }
  const endRow = () => {
    endCell()
    // Rows of rules are "number | text", others keep their columns apart.
    if (row?.length) out.push({ kind: 'part', text: `> ${title ? '# ' : ''}${row.join(/^\d{3}\./.test(row[0]) ? ' ' : ' | ')}` })
    row = null
    title = true
  }

  // Broken markup must not make this slow: every alternative ends at the next "<" or takes the rest of the text.
  for (const [token, close, tag] of html.matchAll(/<!--[\s\S]*?(?:-->|$)|<(?:script|style)\b[\s\S]*?(?:<\/(?:script|style)>|$)|<(\/?)([a-z][a-z0-9]*)(?:"[^"]*"|'[^']*'|[^"'<>])*>|[^<]+|</gi)) {
    switch (tag?.toLowerCase()) {
      case undefined:
        if (token.startsWith('<') && token.length > 1) break // comment, script or style
        text += token
        if (!bold && clean(token)) thin = true
        break
      case 'strong': case 'b':
        bold = Math.max(0, bold + (close ? -1 : 1))
        break
      case 'br':
        endLine()
        break
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6':
        endBlock()
        if (!close) level = Number(tag[1])
        break
      case 'p': {
        const before = out.length
        endBlock()
        if (close && out.length === before && !row) out.push({ kind: 'gap', text: '' })
        break
      }
      case 'ul': case 'ol':
        endBlock()
        if (close) lists.pop()
        else lists.push(tag === 'ol' ? 1 : 0)
        break
      case 'li':
        endBlock()
        if (close) break
        mark = lists.at(-1) ? `${lists[lists.length - 1]++}. ` : lists.length > 1 ? '◦ ' : '• '
        break
      case 'blockquote':
        endBlock()
        quote = Math.max(0, quote + (close ? -1 : 1))
        break
      case 'table': case 'tr':
        if (row) endRow()
        else endBlock()
        if (!close && tag === 'tr') row = []
        break
      case 'td': case 'th':
        endCell()
        break
      case 'hr':
        endBlock()
        out.push({ kind: 'gap', text: '' })
        break
      case 'div': case 'figure': case 'section':
        endBlock()
    }
  }
  if (row) endRow()
  endBlock()
  return out
}

type Blade = {
  type?: string
  title?: string
  publishDate?: string
  richText?: { body?: string }
  header?: { title?: string; subtitle?: string }
  groups?: { label?: string; content?: { body?: string } }[]
}

const RULE_NO = /\b\d{3}(?:\.(?:\d{1,2}|[a-z]))*\b/g

/** Title, day and questions of a FAQ article. Riot writes a question as an accordion label, a bold paragraph or
 *  "Q: ..."; a headed section that asks nothing is a ruling under its heading. The welcome before the first heading
 *  or question is left out. Throws when the page is no article. */
export function parseArticle(html: string): { title: string; at: string; items: Omit<Ruling, 'id' | 'src'>[] } {
  const page = JSON.parse(html.slice(html.indexOf('<script id="__NEXT_DATA__"')).match(/^[^>]*>([\s\S]*?)<\/script>/)![1]).props.pageProps.page
  const items: Omit<Ruling, 'id' | 'src'>[] = []
  let cur: Omit<Ruling, 'id' | 'src'> | null = null
  let heads: { level: number; text: string }[] = []

  const open = (q: string, topic = heads[heads.length - 1]?.text) => {
    cur = { ...(topic ? { topic } : {}), q, a: [], rules: [] }
    items.push(cur)
  }
  const answer = (b: Block) => {
    if (!cur || b.kind === 'gap') return
    if (/^relevant rules?\s*:/i.test(b.text)) cur.rules = [...new Set([...cur.rules, ...(b.text.match(RULE_NO) ?? [])])]
    else cur.a.push(b.kind === 'head' ? `# ${b.text}` : b.text)
  }

  for (const blade of list<Blade>(page.blades)) {
    if (blade.type === 'articleRichTextAccordion') {
      for (const g of list(blade.groups)) {
        open(clean(str(g.label)).replace(/^Q\s*:\s*/, ''), clean(str(blade.header?.subtitle) || str(blade.header?.title)) || undefined)
        readBlocks(str(g.content?.body)).forEach(answer)
      }
      cur = null
    }
    if (blade.type !== 'articleRichText') continue
    let before: Block | undefined
    for (const b of readBlocks(str(blade.richText?.body))) {
      const line = b.text.replace(/\n/g, ' ')
      // One question of the Unleashed article is not bold. It stands after a table, where an answer has ended.
      const fresh = cur && before && (before.kind === 'gap' || before.kind === 'head' || before.text.startsWith('> '))
      if (b.kind === 'p' && (/^Q\s*:/.test(line) || ((b.bold || fresh) && /\?["”')]*$/.test(line)))) {
        open(line.replace(/^Q\s*:\s*/, ''))
      } else if (b.kind === 'head' || (b.kind === 'p' && b.bold)) {
        const level = b.level ?? 9
        heads = heads.filter((h) => h.level < level)
        open(line)
        heads.push({ level, text: line })
      } else answer(b)
      before = b
    }
  }
  const mast = list<Blade>(page.blades).find((b) => b.type === 'articleMasthead')
  return {
    title: clean(str(mast?.title) || str(page.title)),
    at: (str(mast?.publishDate) || str(page.displayedPublishDate)).match(/^\d{4}-\d\d-\d\d/)?.[0] ?? '',
    items: items.filter((i) => i.a.length || i.rules.length),
  }
}

// —— Loading ——

const DAY = 86400000
/** Part of what is remembered as an article's state: raise it when the reader changes, so every article is read again. */
const READER = '1'
/** Riot writes one per set. A broken site map must not turn into hundreds of requests. */
const MAX_ARTICLES = 30

/** The rules FAQs in Riot's site map with their last change. The FAQs about product drawings and tournament
 *  invitations hold no rules. */
export function faqArticles(xml: string): { path: string; mod: string }[] {
  return xml.split('</url>').flatMap((url) => {
    const [, path = '', slug = ''] = url.match(/<loc>\s*https:\/\/playriftbound\.com(\/en-us\/news\/[a-z0-9-]+\/([a-z0-9-]+)\/)\s*<\/loc>/) ?? []
    if (!/(^|-)faq(-|$)/.test(slug) || /product-drawing|qualification/.test(slug)) return []
    return [{ path, mod: url.match(/<lastmod>\s*([^<\s]+)/)?.[1] ?? '' }]
  })
}

type Ask = NonNullable<Window['riftbound']>['riotNews']

/** The FAQs, asked for at most once a day and only the articles that are new or changed. An article that fails or
 *  holds nothing readable keeps its old copy and is tried again at the next start. */
export async function loadRulings(prev: RulingsFile | null, ask: Ask | undefined = window.riftbound?.riotNews): Promise<RulingsFile | null> {
  if (!ask) return prev
  // Math.abs: a clock that once ran ahead must not stop the updates.
  if (prev && Math.abs(Date.now() - prev.at) < DAY && prev.sources.every((s) => s.mod.startsWith(`${READER} `))) return prev
  const map = await ask({ op: 'sitemap' })
  const found = map.ok ? faqArticles(map.text ?? '').slice(0, MAX_ARTICLES) : []
  if (!found.length) return prev
  let failed = false
  const articles = (await Promise.all(found.map(async ({ path, mod }) => {
    const i = prev?.sources.findIndex((s) => s.path === path) ?? -1
    const old = prev && i >= 0 ? [{ source: prev.sources[i], items: prev.items.filter((x) => x.src === i) }] : []
    const state = `${READER} ${mod}`
    if (old[0]?.source.mod === state) return old
    try {
      const a = parseArticle((await ask({ op: 'article', path })).text ?? '')
      const at = a.at || mod.slice(0, 10)
      if (a.items.length && at) return [{ source: { path, title: a.title, at, mod: state }, items: a.items }]
    } catch {
      // no answer, or a page that is no article
    }
    failed = true
    return old
  }))).flat().sort((a, b) => b.source.at.localeCompare(a.source.at))
  if (!articles.length) return prev
  return {
    at: failed ? prev?.at ?? 0 : Date.now(),
    sources: articles.map((a) => a.source),
    items: articles.flatMap((a, src) => a.items.map((x, i) => ({ ...x, id: `${a.source.path.split('/').at(-2)}-${i + 1}`, src }))),
  }
}

/** The stored file, null when anything in it is broken: it is only a cache and loads again. */
export function cleanRulings(raw: unknown): RulingsFile | null {
  const f = raw as RulingsFile | null
  const text = (v: unknown) => typeof v === 'string'
  const texts = (v: unknown) => Array.isArray(v) && v.every(text)
  if (!f || typeof f.at !== 'number' || !Array.isArray(f.sources) || !Array.isArray(f.items) || !f.items.length) return null
  if (!f.sources.every((s) => s && [s.path, s.title, s.at, s.mod].every(text) && s.path.startsWith('/'))) return null
  if (!f.items.every((r) => r && Number.isInteger(r.src) && f.sources[r.src] && text(r.id) && text(r.q) && texts(r.a) && texts(r.rules) && (r.topic === undefined || text(r.topic)))) return null
  return f
}

// —— Cards in a text ——

/** How Riot's texts write a card: champions with their title, a Legend also by its title alone ("Loose Cannon"), the
 *  rest by the plain name (the catalogue notes the champion of some spells as a title). "Buff" and "Empowered" are
 *  helper cards named after game terms and never meant. */
function writtenNames(c: Card): string[] {
  if (c.types.every((t) => t === 'Token' || t === 'Card')) return []
  if (c.types.includes('Legend') && c.subtitle) return [displayCardName(c), c.subtitle]
  return [(c.types.includes('Unit') ? displayCardName(c) : c.name).replace(/ \([A-Z]+\)$/, '')]
}

/** Card names by their first word in lower case, longest first, each with its ordinary print. */
export type CardNames = Map<string, { name: string; card: Card }[]>

export function cardNames(cards: Card[]): CardNames {
  const prints = new Map<string, Card>()
  for (const c of cards) {
    for (const name of writtenNames(c)) {
      const p = prints.get(name)
      if (!p || printScore(c) > printScore(p)) prints.set(name, c)
    }
  }
  const names: CardNames = new Map()
  for (const [name, card] of [...prints].sort((a, b) => b[0].length - a[0].length)) {
    const key = name.match(/^[A-Za-z]*/)![0].toLowerCase()
    const l = names.get(key)
    if (l) l.push({ name, card })
    else names.set(key, [{ name, card }])
  }
  return names
}

/** Riot is not strict about capitals in titles ("Riven, the Exile") and sets some more ("Death From Below") or a small
 *  "the". Fewer than the card has make an ordinary phrase: "Strike down". */
const sameName = (here: string, name: string) =>
  name.includes(',')
    ? here.toLowerCase() === name.toLowerCase()
    : [...(here.startsWith('the ') ? `t${name.slice(1)}` : name)].every((ch, i) => here[i] === ch || here[i] === ch.toUpperCase())

/** The cards a text names, in order. The longest name counts, so "Flash of Brilliance" does not name Flash, and
 *  neither does a short form next to it. Many names are ordinary words: one that goes on like a sentence ("Challenge
 *  your ...") or like another name ("Shadow Isles") is no card. */
export function cardsIn(text: string, names: CardNames): Map<string, Card> {
  const found = new Map<string, Card>()
  const s = straight(text)
  let end = 0
  for (const m of s.matchAll(/(?<![A-Za-z0-9])(?<![A-Za-z0-9]['-])(?:[A-Z][A-Za-z]*|the(?= [A-Z]))/g)) {
    if (m.index < end) continue
    const hit = names.get(m[0].toLowerCase())?.find(({ name }) => {
      const after = s.slice(m.index + name.length, m.index + name.length + 8)
      return sameName(s.slice(m.index, m.index + name.length), name) && !/^-?[A-Za-z0-9]/.test(after) && (name.includes(' ') || !/^ (?:[A-Z]|(?:an?|the|my|your|their|his|her|its|this|that|of) )/.test(after))
    })
    if (!hit) continue
    found.set(hit.name, hit.card)
    end = m.index + hit.name.length
  }
  for (const short of found.keys()) if ([...found.keys()].some((n) => n !== short && n.includes(short))) found.delete(short)
  return found
}

/** What an item is about: its heading, its question and the cards its answer has a heading for. */
export const rulingSubject = (r: Ruling) => [r.topic ?? '', r.q, ...r.a.filter((p) => /^(?:> )?# /.test(p))].join('\n')

/** What the FAQs and the rules say about one card, questions about it before those that only mention it. Tokens stand
 *  in for any unit in many examples, so they only get questions about them and the rule that defines them. */
export function cardRulings(card: Card, cards: Card[], file: RulingsFile | null, rules: RulesFile | null): CardRulings {
  const mine = writtenNames(card)
  const names = cardNames(cards)
  const token = !!card.superTypes?.includes('Token')
  const isNamed = (text: string) => {
    const s = straight(text).toLowerCase()
    return mine.some((n) => s.includes(n.toLowerCase())) && [...cardsIn(text, names).keys()].some((n) => mine.includes(n))
  }
  const items = list(file?.items)
  const about = items.filter((r) => isNamed(rulingSubject(r)))
  return {
    faq: [...about, ...items.filter((r) => !token && !about.includes(r) && isNamed([rulingSubject(r), ...r.a].join('\n')))],
    rules: list(rules?.docs).flatMap((d) => {
      const doc = d.id
      if (doc !== 'core' && doc !== 'tournament') return []
      return d.rules.filter((r) => isNamed(token ? r.t.match(/^(?:An?|The) .*? token\b.*? is an? /)?.[0] ?? '' : r.t)).map((rule) => ({ doc, rule }))
    }),
  }
}

// —— Rule numbers ——

/** The number of the rule behind each keyword: its heading in the Keyword Glossary ("Empower" is a game action with a
 *  rule of its own as well). */
export function keywordRules(file: RulesFile | null): Map<KeywordId, string> {
  const heads = list(file?.docs.find((d) => d.id === 'core')?.rules).filter((r) => r.h)
  const glossary = heads.findIndex((r) => /keyword glossary/i.test(r.t))
  return new Map(glossary < 0 ? [] : heads.slice(glossary).flatMap((r) => (KEYWORD_LABEL_TO_ID[r.t] ? [[KEYWORD_LABEL_TO_ID[r.t], r.n] as const] : [])))
}

/** Whether a rule is in the loaded documents. */
export function knownRules(file: RulesFile | null): (to: RulesTarget) => boolean {
  const all = new Set(list(file?.docs).flatMap((d) => d.rules.map((r) => `${d.id} ${r.n}`)))
  return (to) => all.has(`${to.doc} ${to.id}`)
}

/** A text cut at the rule numbers it cites, for as far as `known` has them. A dotted number always is one, a plain
 *  "357" only after "rule", "see" and the like. "CR" in the Tournament Rules stands for the Core Rules. */
export function ruleRefs(text: string, doc: 'core' | 'tournament', known: (to: RulesTarget) => boolean): (string | RulesTarget)[] {
  const out: (string | RulesTarget)[] = []
  let last = 0
  for (const m of text.matchAll(/(?<![\w.])\d{3}(?:\.(?:\d{1,2}|[a-z]))*(?!\w|\.\w)/g)) {
    const before = text.slice(Math.max(0, m.index - 10), m.index)
    if (!m[0].includes('.') && !/(?:\b(?:rules?|see|CR|section|under)|\d,? (?:and|or)) $/i.test(before)) continue
    const to: RulesTarget = { doc: /\bCR $/.test(before) ? 'core' : doc, id: m[0] }
    if (!known(to)) continue
    if (m.index > last) out.push(text.slice(last, m.index))
    out.push(to)
    last = m.index + m[0].length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

/** Whether an article is at least as new as the loaded Core Rules. If not, Riot lets the rules take precedence, and
 *  the numbers it cites may belong to other rules by now. */
export function isCurrent(source: RulingSource, rules: RulesFile | null): boolean {
  const date = str(rules?.docs.find((d) => d.id === 'core')?.lastUpdated)
  // "2026-10-09" or "October 9, 2026"
  const day = Date.parse(/^\d{4}-/.test(date) ? date : `${date} UTC`)
  return Date.parse(source.at) >= day
}
