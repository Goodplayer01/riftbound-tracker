import { cardFitsSection, cardKey, cardMatchesLegendDomains, copyName, displayCardName, getLegendDomains, inferSection, printScore, sanitizeDeckCards, sectionOf, SPLIT_SECTIONS } from './deckHelpers.ts'
import type { CardLang, Condition } from './copies.ts'
import type { Card, DeckCard, DeckSection } from './types'

/**
 * Reads what people paste as a list of cards: names and printed codes in any mix, the count in front or behind, one card
 * to a line or a whole row of codes. Deck lists name their sections, others do without.
 */

/** One card of such a list. */
export type ListItem = {
  /** Its place in the text, for the field that marks it. */
  from: number
  to: number
  /** As written, without the count. */
  name: string
  qty: number
  foil?: boolean
  /** From the heading above it. */
  section?: DeckSection
  /** Missing: no card of that name or code. */
  card?: Card
  /** What only tables know (cardTable.ts): language, condition, and what one copy cost. */
  lang?: CardLang
  cond?: Condition
  buy?: number
  /** In a table: the code beside the name, and the place of the name alone. */
  code?: string
  cell?: [from: number, to: number]
}

const HEADINGS: Record<string, DeckSection> = {
  legend: 'legend', legende: 'legend', legends: 'legend',
  champion: 'champion', 'chosen champion': 'champion', champions: 'champion',
  maindeck: 'main', 'main deck': 'main', main: 'main', hauptdeck: 'main', deck: 'main', cards: 'main', karten: 'main', units: 'main', spells: 'main', gear: 'main',
  battlefield: 'battlefield', battlefields: 'battlefield', gefechtsfeld: 'battlefield', gefechtsfelder: 'battlefield',
  rune: 'rune', runes: 'rune', 'rune pool': 'rune', runepool: 'rune', 'rune deck': 'rune', runedeck: 'rune', 'runen pool': 'rune', runenpool: 'rune', runen: 'rune',
  sideboard: 'sideboard', 'side board': 'sideboard', side: 'sideboard',
}

/** A name without what people leave out or write differently: "Kha'Zix, Voidreaver" and "khazix voidreaver" are the same. */
const plain = (s: string) => s.toLowerCase().replace(/['’‘`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

/** The same for a printed code: "OGN-007a/298", "ogn 7a" and "OGN7A". No two cards share such a key. */
const codeKey = (s: string) => s.toUpperCase().replace(/★/g, '*').replace(/[\\/]\d+/, '').replace(/[^A-Z0-9*]+/g, '-').replace(/(^|\D)0+(?=\d)/g, '$1').replace(/-/g, '')

/** A printed code in its parts: set, kind (R for runes, T for tokens, SP), number, letter, star, size of the set, and what
 *  promos have behind it ("-RELEASE"). Some write the star of a signed card as "-STAR" or S. */
function codeParts(code: string) {
  const m = code.toUpperCase().replace(/★|-STAR\b/g, '*').replace(/-([A-D])$/, '$1').match(/^\W*(?:([A-Z]{3}|T1[AS])[\s_#-]*)?(SP|R|T)?0*(\d{1,3})([A-Z]?)(\*?)(?:\s*[\\/]\s*0*(\d+))?(.*)$/)
  if (!m) return null
  const signed = !!m[5] || m[4] === 'S' || m[7].includes('*')
  return { set: m[1], number: `${m[2] ?? ''}${m[3]}`, letter: m[4] === 'S' ? '' : m[4], signed, total: m[6], rest: m[7] }
}

type Index = {
  names: { card: Card; name: string; title: string; full: string }[]
  codes: Map<string, Card>
  /** What codes start with: OGN, UNL, T1A, ... */
  sets: Set<string>
  /** The 298 behind a number means Origins. */
  totals: Map<string, string>
  /** All prints of one card, and all with the same number in a set: promos share it with the ordinary print. */
  prints: Map<string, Card[]>
  numbers: Map<string, Card[]>
}
const indexes = new WeakMap<Card[], Index>()
/** Worked out once per catalogue, because lists are read again with every letter typed. */
function indexOf(cards: Card[]): Index {
  let index = indexes.get(cards)
  if (!index) {
    index = {
      names: cards.map((card) => ({ card, name: plain(card.name), title: plain(card.subtitle || ''), full: plain(displayCardName(card)) })),
      codes: new Map(cards.map((card) => [codeKey(card.code), card])),
      sets: new Set(cards.map((card) => card.code.slice(0, 3).toUpperCase())),
      // Radiance does without the size of the set in our codes.
      totals: new Map([['167', 'RAD']]),
      prints: new Map(),
      numbers: new Map(),
    }
    const put = (map: Map<string, Card[]>, key: string, card: Card) => map.set(key, [...(map.get(key) ?? []), card])
    for (const card of cards) {
      const p = codeParts(card.code)
      put(index.prints, cardKey(card), card)
      if (p?.set) put(index.numbers, p.set + p.number, card)
      if (p?.set && p.total && !index.totals.has(p.total)) index.totals.set(p.total, p.set)
    }
    indexes.set(cards, index)
  }
  return index
}

/** Whether a text is a printed code with its set in front: 2 when there is just that card, 1 when it only looks like one. */
export function likeCode(cards: Card[], text: string) {
  const { codes, sets } = indexOf(cards)
  return !sets.has(text.slice(0, 3).toUpperCase()) || !NUMBER.test(text.slice(3)) ? 0 : codes.has(codeKey(text)) ? 2 : 1
}

/** A card by its printed code alone. */
export const resolveToken = (code: string, cards: Card[]) => findPrint(cards, { code })

/** What tells the promos of a card apart, the common ones first: how lists put it, and how it stands in our codes and sets. */
const KINDS: [said: RegExp, has: RegExp][] = [
  [/nexus/i, /-NN$/],
  [/skirmish/i, /-(SKIRMISH|SKIRMISHTOP|TOP8|CHAMPION) /i],
  [/participa/i, /-SKIRMISH /i],
  [/release|launch|pre-?rift/i, /-(RELEASE|LAUNCH) /],
  [/top ?-?8/i, /-(TOP8|SKIRMISHTOP|T8-P) /i],
  [/\bchampion\b/i, /-CHAMPION /i],
  [/judge/i, /-JUDGE /],
  [/regional/i, /-(REGIONALS|T\d+-P|W-P) /],
  [/metal|plated/i, /-(MB|MP|M|RC)-P /],
  [/best of/i, /-MB-P /],
  [/prize wall/i, /-MP?-P /],
  [/\bt1\b/i, /^T1/],
  [/worlds/i, /-W26-P |^T1/],
  [/k\/?da\b|\*\/5\b/i, /^KDA/],
  [/arcane/i, /^ARC/],
  [/secret garden/i, /^SGN/],
  [/demo/i, /-DEMO /],
  [/gen ?con/i, /-GENCON /],
  [/lunar/i, /-LUNAR /],
  [/gift of the rift/i, /-R\d+C-P /],
  [/project k/i, /-K-P /],
  [/korea/i, /-KR-P /],
  [/chin[ae]/i, /-CN-/],
]
const ALT = /\balt(ernate)?\W?(art)?\b/i
const OVER = /over-?numbered/i
const SIGNED = /\bsign(ed|ature)\b/i
const saysPromo = (s: string) => /promo|organi[sz]ed play/i.test(s) || KINDS.some(([said]) => said.test(s))
/** Not in the boxes: an own set, or something behind the number. A few promos only have a letter more than the card. */
const isPromo = (c: Card) => /-NN$|^PROMO$/.test(c.set) || !!codeParts(c.code)?.rest || (/\d[A-C]$/i.test(c.code) && !c.altArt && !c.types.includes('Rune'))

/** Whether a name can be this card's: lists shorten them, and Legends go by their title alone. */
function agrees(c: Card, name: string) {
  const [said, own] = [plain(name), plain(displayCardName(c))]
  return said.includes(plain(c.name)) || own.includes(said) || own.includes(plain(name.replace(/[([].*$/, '')))
}

/**
 * The print a list means. The code names it exactly, unless the name beside it is another card's: a number goes wrong more
 * easily. Lists that give a promo the code of the ordinary print say so in words (`said`), and every site has its own: then
 * it is the print of this card that fits best. `set` is for lists that only have the number, and a letter nobody printed
 * stands for the ordinary print.
 */
export function findPrint(cards: Card[], { code = '', set = '', name = '', said = '' }: { code?: string; set?: string; name?: string; said?: string }): Card | undefined {
  const { codes, numbers, prints, totals } = indexOf(cards)
  // Lists for Tabletop Simulator: behind the code stands the number of the artwork, and the second one is the alt art.
  const art = code.match(/\d[a-z]?-(\d)$/i)?.[1]
  const own = art ? code.slice(0, -2) : code
  const p = codeParts(own)
  const from = p?.set ?? totals.get(p?.total ?? '') ?? set
  const exact = p ? codes.get(codeKey(p.set ? own : `${from}-${own}`)) : undefined
  const words = `${said} ${name.match(/[([].*/)?.[0] ?? ''} ${Number(art) > 1 ? 'alt art' : ''}`
  const fine = exact && agrees(exact, name)
  if (fine && ![ALT, OVER, SIGNED].some((r) => r.test(words)) && !saysPromo(words)) return exact
  const same = numbers.get(`${from}${p?.number}`) ?? []
  // Tokens with two sides are known by the front.
  const card = fine ? exact : (name ? matchCardByName(cards, name) ?? matchCardByName(cards, name.replace(/\s*(\/\/|[([]).*$/, '')) : undefined) ?? exact
  const all = (card && prints.get(cardKey(card))) ?? same
  const notes = `${p?.rest ?? ''} ${words} ${p?.signed ? '*' : ''}/${p?.total ?? ''}`
  const [promo, alt, over, signed] = [saysPromo(notes) || /^-[PK]/.test(p?.rest ?? ''), ALT.test(notes), OVER.test(notes), SIGNED.test(notes) || !!p?.signed]
  // Where there is a print for the Top 8 already, a second one is the Champion's.
  const second = all.some((c) => /-(TOP8|SKIRMISHTOP)$/i.test(c.code)) ? '-CHAMPION ' : '-TOP8 '
  const fits = (c: Card) => {
    const q = codeParts(c.code)
    const line = `${c.code} ${c.set}`.replace('-P2 ', second)
    const kinds = KINDS.reduce((s, [says, has], i) => s + (!has.test(line) ? 0 : says.test(notes) ? 20 : -i / 2), 0)
    return (same.includes(c) ? 60 : q?.number === p?.number ? 15 : 0) + (c === exact ? 25 : 0) + (q?.letter === p?.letter ? 8 : 0) + (q?.set === from ? 4 : 0)
      + (isPromo(c) === promo ? 40 : 0) + (signed === !!c.signed ? 40 : 0) + (alt && c.altArt ? 40 : 0) + (over && (c.overnumbered || /-RC-P$/.test(c.code)) ? 20 : 0)
      + kinds + printScore(c) / 50
  }
  let best: Card | undefined
  let top = -Infinity
  for (const c of all) { const s = fits(c); if (s > top) { top = s; best = c } }
  // A number the app does not know, in a set it does: the card of that name in another set is not what is meant.
  return best && p && from && codeParts(best.code)?.set !== from ? undefined : best
}

/** A card by its name, the ordinary print first and one that fits the section before all others. Old lists name a Legend
 *  by its title alone ("Pridestalker"). */
export function matchCardByName(cards: Card[], rawName: string, section?: DeckSection): Card | undefined {
  const whole = plain(rawName)
  if (!whole) return undefined
  const comma = rawName.indexOf(',')
  const [left, right] = comma < 0 ? [whole, ''] : [plain(rawName.slice(0, comma)), plain(rawName.slice(comma + 1))]
  let found: Card | undefined
  let top = -Infinity
  for (const { card, name, title, full } of indexOf(cards).names) {
    const hit = full === whole ? 100
      : right
        ? name === right ? 90 : name === left && title.includes(right) ? 85 : title === right && name.includes(left) ? 70 : 0
        : name === whole ? 80 : title === whole && card.types.includes('Legend') ? 75 : 0
    if (!hit) continue
    const score = hit + (section && cardFitsSection(card, section) ? 60 : 0) + printScore(card)
    if (score > top) { top = score; found = card }
  }
  return found
}

/** The same for many names: each is only looked for once. */
export function nameFinder(cards: Card[]) {
  const known = new Map<string, Card | undefined>()
  return (name: string) => {
    if (!known.has(name)) known.set(name, matchCardByName(cards, name))
    return known.get(name)
  }
}

/** How many letters have to change, as long as it is no more than `most`. */
function farFrom(a: string, b: string, most: number) {
  if (Math.abs(a.length - b.length) > most) return most + 1
  let before: number[] = []
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      // Two letters the wrong way round are one mistake.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) next[j] = Math.min(next[j], before[j - 2] + 1)
    }
    if (Math.min(...next) > most) return most + 1
    before = row
    row = next
  }
  return row[b.length]
}

/** What somebody most likely meant by a name nobody knows: a few letters off, or the only card with all these words. */
export function nearestCard(cards: Card[], rawName: string, section?: DeckSection): Card | undefined {
  const want = plain(rawName)
  if (want.length < 4) return undefined
  const names = [...new Map(indexOf(cards).names.map((n) => [n.full, n])).values()]
  const words = want.split(' ')
  const whole = names.filter(({ full }) => { const all = full.split(' '); return words.every((w) => all.some((x) => x.startsWith(w))) })
  let near = whole.length === 1 ? whole[0].card : undefined
  let least = near ? 0 : Math.min(3, Math.ceil(want.length / 6)) + 1
  for (const { card, name, title, full } of names) {
    // A card that fits the section wins between two that are equally close.
    const bonus = section && cardFitsSection(card, section) ? 0.5 : 0
    for (const s of title ? [full, name, title] : [full]) {
      const far = farFrom(want, s, Math.ceil(least) - 1 + (bonus ? 1 : 0)) - bonus
      if (far < least) { least = far; near = card }
    }
  }
  return near && matchCardByName(cards, displayCardName(near), section)
}

/** 3, 3x, x3, (3), [3] */
const COUNT = /^[([]?[x×]?(\d{1,3})[x×]?[)\]]?$/i
/** What follows the set in a code: 056, 056a, R01, SP3, 299*, and for promos more parts behind it. */
const NUMBER = /^[-_#\s]?(?:sp|r|t)?\d{1,3}[a-z]?[*★]?(?:[\\/]\d+)?(?:-[a-z0-9]+)*$/i
const FOIL = /\s*(?:\*f\*|[([]\s*foil\s*[)\]]|\bfoil)\s*$/i

/** The codes of a line with their counts, null when it has none. `said`: what else stands there, usually the name. */
function readCodes(line: string, cards: Card[]) {
  const { sets } = indexOf(cards)
  const words = [...line.matchAll(/[^\s,;|]+/g)].map((m) => ({ text: m[0], bare: m[0].replace(/^[[({"']+|[\])}"':.]+$/g, ''), at: m.index }))
  const codes: { text: string; at: number; end: number; qty?: number }[] = []
  const said: string[] = []
  let ahead: number | undefined
  let behind = false
  for (let i = 0; i < words.length; i++) {
    const { text, bare, at } = words[i]
    // CardNexus puts an X behind the set for promos: "(SFDX) #R01b".
    const set = bare.toUpperCase().replace(/^(...)X$/, '$1')
    const apart = sets.has(set) && NUMBER.test(words[i + 1]?.bare ?? '')
    if (apart || (sets.has(bare.slice(0, 3).toUpperCase()) && NUMBER.test(bare.slice(3)))) {
      const last = words[apart ? ++i : i]
      codes.push({ text: apart ? `${set}-${last.bare.replace('#', '')}${bare.length > 3 ? '-P' : ''}` : bare, at, end: last.at + last.text.length, qty: ahead })
      // Without a count in front of the first code, the counts stand behind them all.
      if (codes.length === 1) behind = ahead == null
      ahead = undefined
      continue
    }
    const count = text.match(COUNT)
    const last = codes.at(-1)
    if (count && behind && last) last.qty ??= Number(count[1])
    else if (count) ahead ??= Number(count[1])
    else if (!/^[x×•*-]$/i.test(text)) said.push(text)
  }
  return codes.length ? { codes, said: said.join(' ') } : null
}

/** A name with its count. */
function readName(line: string, cards: Card[], section?: DeckSection) {
  const text = line.replace(/[\t;|]+/g, ' ').trim()
  // An x right behind the number, or one that stands alone: "2 XP Tracker" has none.
  const front = text.match(/^[([]?\s*x?\s*(\d{1,3})(?:[x×]\s*|\s*[x×]\s+|\s*[)\]]\s*|\s+)(.+)$/i)
  const back = text.match(/^(.+?)\s*(?:\s|[([])\s*[x×]?\s*(\d{1,3})\s*[x×]?\s*[)\]]?$/i)
  const [qty, name] = front ? [Number(front[1]), front[2]] : back ? [Number(back[2]), back[1]] : [1, text]
  // What stands in brackets behind the name is the set or the rarity on some sites.
  const card = matchCardByName(cards, name, section) ?? matchCardByName(cards, name.replace(/\s*[([][^()[\]]*[)\]]\s*(#\w+)?$/, ''), section)
  return { name: name.trim(), qty, card }
}

const heading = (s: string) => HEADINGS[s.trim().toLowerCase()]

/** All cards of a list in the order they are written. One with the count 0, as in a list of the whole collection, is none. */
export function readList(text: string, cards: Card[]): ListItem[] {
  const items: ListItem[] = []
  let section: DeckSection | undefined
  let next = 0
  for (const raw of text.split('\n')) {
    const whole = raw.trim()
    const at = next + raw.indexOf(whole)
    next += raw.length + 1
    // Comments, and what has no word in it.
    if (/^(#|\/\/)/.test(whole) || !/\p{L}/u.test(whole)) continue
    // "Main Deck:", "Main Deck (39)", "Main Deck 39/39"
    const head = heading(whole.replace(/[\s:([]*[\d/\s]*[)\]]?\s*:?$/, ''))
    if (head) { section = head; continue }
    // "Total: 40"
    if (/^[\p{L} ]+:\s*\d+$/u.test(whole)) continue
    let start = whole.match(/^(?:[-–•·>]|\*(?=\s))\s*/)?.[0].length ?? 0
    // "Legend: Rengar, Pridestalker"
    const colon = whole.indexOf(':')
    const named = colon > 0 && heading(whole.slice(start, colon))
    if (named) { section = named; start = whole.length - whole.slice(colon + 1).trimStart().length }
    const line = whole.slice(start).replace(FOIL, '')
    const foil = FOIL.test(whole) || undefined
    const from = at + start
    const to = at + whole.length
    const found = readCodes(line, cards)
    if (!found) {
      const one = { from, to, section, foil, ...readName(line, cards, section) }
      // Between semicolons stand the columns of a table, or several cards.
      const several = one.card ? [] : [...line.matchAll(/[^;]+/g)].filter(([part]) => /\p{L}/u.test(part)).map(({ 0: part, index }) => {
        const begin = from + index + part.length - part.trimStart().length
        return { from: begin, to: begin + part.trim().length, section, foil, ...readName(part, cards, section) }
      })
      items.push(...(several.length > 1 && several.some((s) => s.card) ? several : [one]))
      continue
    }
    const { codes, said } = found
    for (const code of codes) {
      const named = codes.length === 1 && said
      let card = findPrint(cards, { code: code.text, name: named || '' })
      // A code of another kind of card than the heading above it is wrong.
      if (named && card && section && !cardFitsSection(card, section)) card = matchCardByName(cards, said, section) ?? card
      const place = codes.length === 1 ? { from, to } : { from: from + code.at, to: from + code.end }
      items.push({ ...place, name: named ? `${said} ${code.text}` : code.text, qty: code.qty ?? 1, foil, section, card })
    }
  }
  return items.filter((i) => i.qty > 0)
}

/** Copies per card, in the order of the list. */
export type Copies = { card: Card; qty: number; foil: number }
export function copiesOf(items: ListItem[]): Copies[] {
  const all = new Map<string, Copies>()
  for (const { card, qty, foil } of items) {
    if (!card) continue
    const sum = all.get(card.id) ?? { card, qty: 0, foil: 0 }
    sum[foil ? 'foil' : 'qty'] += qty
    all.set(card.id, sum)
  }
  return [...all.values()]
}

/** A list as the cards of a deck. What has no heading above it, or one it cannot stand under, goes where its kind belongs;
 *  without any heading the first Champion of the Legend is the chosen one. Tokens are no part of a deck. */
export function deckFrom(items: ListItem[]): DeckCard[] {
  const all = new Map<string, DeckCard>()
  const put = (id: string, section: DeckSection, qty: number) => all.set(`${id}|${section}`, { id, qty: (all.get(`${id}|${section}`)?.qty ?? 0) + qty, section })
  const known = items.flatMap((item) => (item.card ? [{ ...item, card: item.card }] : []))
  const legend = known.find((i) => inferSection(i.card) === 'legend')?.card
  const chosen = items.some((i) => i.section) ? undefined : known.find((i) => inferSection(i.card) === 'champion' && i.card.name === legend?.name)
  for (const item of known) {
    const { card, section, qty } = item
    const own = inferSection(card)
    if (isToken(card)) continue
    if (section && cardFitsSection(card, section)) put(card.id, section, qty)
    else if (item === chosen) { put(card.id, 'champion', 1); if (qty > 1) put(card.id, 'main', qty - 1) }
    else put(card.id, own === 'champion' ? 'main' : own, qty)
  }
  return [...all.values()]
}

const isToken = (c: Card) => ![...SPLIT_SECTIONS, 'legend', 'battlefield', 'rune'].some((s) => cardFitsSection(c, s as DeckSection))

/** Why a card does not get into the deck: of no use there, not of the Legend's domains, more copies than allowed, or its
 *  section is full. */
export type Refusal = 'token' | 'domain' | 'copies' | DeckSection
/** The deck a list makes and what it has no room for. */
export function planDeck(items: ListItem[], byId: Map<string, Card>) {
  const all = deckFrom(items)
  const { cards } = sanitizeDeckCards(all, byId)
  const kept = new Map(cards.map((c) => [`${c.id}|${sectionOf(c)}`, c.qty]))
  const domains = getLegendDomains(all, byId)
  const copies = (name: string, field: boolean) => cards.reduce((n, c) => n + ((sectionOf(c) === 'battlefield') === field && copyName(byId.get(c.id)!) === name ? c.qty : 0), 0)
  const out: { card: Card; n: number; why: Refusal }[] = copiesOf(items.filter((i) => i.card && isToken(i.card))).map(({ card, qty, foil }) => ({ card, n: qty + foil, why: 'token' }))
  for (const c of all) {
    const card = byId.get(c.id)!
    const section = sectionOf(c)
    const n = c.qty - (kept.get(`${c.id}|${section}`) ?? 0)
    if (n <= 0) continue
    const field = section === 'battlefield'
    const why = !field && section !== 'legend' && domains && !cardMatchesLegendDomains(card, domains) ? 'domain'
      : section !== 'rune' && section !== 'legend' && copies(copyName(card), field) >= (field ? 1 : 3) ? 'copies' : section
    out.push({ card, n, why })
  }
  return { cards, out }
}
