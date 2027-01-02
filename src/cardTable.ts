import { findPrint, likeCode, readList, type ListItem } from './cardList.ts'
import { cents, DEFAULT_COND, DEFAULT_LANG, type CardLang, type Condition, type CopyBook, type CopyLot } from './copies.ts'
import { textsOf } from './sheetFile.ts'
import type { Card, Owned } from './types'

/**
 * Reads tables of cards: what other apps and websites export, and what people keep in Excel. Every one names its columns
 * in its own way, so what a column holds is told by its heading, and the printed code by what stands in it.
 */

type Cell = { text: string; from: number; to: number }

/** The cells of a text with their places. Quotes hold separators, line breaks and doubled quotes. */
function rowsOf(text: string, sep: string, most = Infinity): Cell[][] {
  const rows: Cell[][] = []
  let row: Cell[] = []
  let at = text.charCodeAt(0) === 0xfeff ? 1 : 0
  while (at <= text.length && rows.length < most) {
    const from = at
    let value = ''
    if (text[at] === '"') {
      let end = at + 1
      while (text[end] === '"' ? text[end + 1] === '"' : end < text.length) end += text[end] === '"' ? 2 : 1
      // A quote that never ends is an ordinary sign.
      if (end < text.length) { value = text.slice(at + 1, end).replace(/""/g, '"'); at = end + 1 }
    }
    const rest = at
    while (at < text.length && text[at] !== sep && text[at] !== '\n') at++
    row.push({ text: (value + text.slice(rest, at)).trim(), from, to: at })
    if (text[at] !== sep) { rows.push(row); row = [] }
    at++
  }
  return rows
}

type Role = 'skip' | 'product' | 'code' | 'game' | 'currency' | 'paid' | 'cond' | 'condFoil' | 'lang' | 'finish' | 'number' | 'set' | 'name' | 'words' | 'normal' | 'foil' | 'count' | 'total' | ''
/** What a heading says, the first that fits. The empty ones are of no use here: what a card is worth, or wanted for. */
const ROLES: [Role, RegExp][] = [
  ['skip', /watch ?list|wunschliste|wish ?list|\bproxy\b/],
  ['product', /^(id product|cardmarket (product )?id|cm id)$/],
  ['code', /^((card|riot|karten|variant) ?)?(id|code)$|^variant number$/],
  ['game', /^(game|category|product line|tcg|spiel|kategorie)$/],
  ['', /date|datum|\bfrom\b|seller|verkäufer|link|url/],
  ['currency', /currency|währung/],
  ['paid', /^(?!.*(total|gesamt)).*(purchase|\bpaid\b|\bbought\b|\bbuy price|average cost|cost basis|\b(ein)?kaufpreis|bezahlt)/],
  ['', /price|preis|value|wert\b|\bcosts?\b|kosten|market|\beur\b|\busd\b|grad(e|ing)|want|wish|need|missing|fehl|wunsch|trade|tausch|\bsale|\bsell|verkauf|add to|reserved|deck|serial|\bsku\b/],
  ['condFoil', /^(?=.*foil).*(condition|zustand)/],
  ['cond', /condition|zustand|^cond$/],
  ['lang', /language|sprache|^lang$/],
  ['finish', /^(finish|printing|variance|foiling|foil type|finish type|ausführung)$/],
  ['set', /^(card )?(set|edition|expansion|erweiterung|series?|serie|extension)( (name|code|prefix|id|abbr|abbreviation|kürzel))?$/],
  ['name', /^((card|product|simple|full|english|karten) ?)?(name|title|titel)$|^(cards?|karten?|product|produkt|bezeichnung|nom|nombre|nome|carte|carta)$/],
  ['words', /variant|version|label|\bart\b|promo|numbered|rarity|seltenheit|treatment|\bsigned|signature|special/],
]
const COUNT = /qty|quantit[a-zà-ÿ]*|cantidad|anzahl|menge|amount|\bcount\b|copies|owned|stück|\bstk\b|bestand|besitz|exemplare/g
const FOIL = /foil|holo/

/** "totalQtyOwned" and "Total Qty. (owned)" are the same. */
const wordsOf = (heading: string) => heading.replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

function roleOf(heading: string): Role {
  const role = ROLES.find(([, looks]) => looks.test(heading))?.[0]
  if (role != null) return role
  const left = heading.replace(COUNT, '').trim()
  if (left !== heading || /^(is )?(normal|standard|regular|non ?foil|foils?|holo)$/.test(heading)) {
    if (/non ?foil|(not|nicht|ohne) foil|normal|standard|regular/.test(left)) return 'normal'
    if (FOIL.test(left)) return 'foil'
    // "Proving Grounds Qty" counts something else.
    if (/^((in|of|my|the|cards?|karten|collection|sammlung|total|gesamt|insgesamt)\b ?)*$/.test(left)) return /total|gesamt/.test(left) ? 'total' : 'count'
  }
  return /number|nummer|\bnr\b|\bno\b/.test(heading) ? 'number' : ''
}

/** Whose export it is, by headings nobody else has. */
const APPS: [name: string, ...headings: string[]][] = [
  ['Piltover Archive', 'variant number'],
  ['riftbound.gg', 'card id', 'normal', 'foil'],
  ['RiftMana', 'normal qty', 'foil qty'],
  ['CardNexus', 'total qty owned'], ['CardNexus', 'print number', 'expansion'], ['CardNexus', 'collector number', 'expansion'],
  ['RiftCore', 'standard qty', 'foil qty'],
  ['OpenRift', 'finish', 'art variant'],
  ['Collectr', 'portfolio name'], ['Collectr', 'average cost paid'],
  ['TCGplayer', 'simple name'], ['TCGplayer', 'tcgplayer id'], ['TCGplayer', 'product line'],
  ['Super Rift Deck', 'quantity normal', 'quantity foil'],
  ['Cardmarket', 'id product'],
  ['Deakrix', 'code', 'qty', 'foil'],
]

const LANGS: [CardLang, RegExp][] = [
  ['EN', /^en|^1$/], ['DE', /^(de|ge)|^3$/], ['FR', /^fr|^2$/], ['IT', /^it|^5$/], ['ES', /^(es|sp)|^4$/], ['PT', /^po?r?t|^8$/],
  ['ZH', /^(zh|ch|cn|cs|ct|s(im)?\W|simp|trad)|^(6|11)$/], ['JA', /^(ja|jp)|^7$/], ['KO', /^(ko|kr)|^10$/],
]
const langOf = (text: string) => LANGS.find(([, looks]) => looks.test(text.toLowerCase()))?.[0]

/** The American scale knows no more than five steps, and its LP is what Cardmarket calls Excellent. */
const CONDS: [Condition, RegExp][] = [
  ['NM', /^(near|nm)/], ['MT', /^(mint|mt?\b|gem)/], ['EX', /^(ex|lightly|slight|sp\b)/], ['GD', /^(good|gd|mod|mp\b)/], ['LP', /^(light|lp\b)/],
  ['PL', /^(play|pl\b|heav|hp\b)/], ['PO', /^(poor|po\b|dam|dmg?\b|d\b)/],
]
/** What only Cardmarket's scale has. */
const CM_SCALE = /^(ex|gd|good|pl\b|played|light played|po\b|poor|mt\b|mint)/i
const condOf = (text: string, cm: boolean) => (!cm && /^lp\b/i.test(text) ? 'EX' : CONDS.find(([, looks]) => looks.test(text.toLowerCase()))?.[0])

const YES = /^(true|yes|ja|y|x|1|✓|✔|wahr)$/i
const NO = /^(false|no|nein|n|0|falsch|-)?$/i
const countOf = (text = '') => (/^-/.test(text) ? 0 : Math.min(9999, Math.floor(Number(text.match(/\d+([.,]\d+)?/)?.[0].replace(',', '.') ?? (YES.test(text) ? 1 : 0)))))
/** An amount in euros, 0 is none. Both "1.234,50" and "1,234.50" are read. */
function eurOf(text: string) {
  if (/[$£¥]|usd|gbp|chf/i.test(text)) return undefined
  const digits = text.replace(/[^\d.,]/g, '').replace(/[.,](?=\d{3}(\D|$))/g, '').replace(',', '.')
  return cents(Number(digits)) || undefined
}

/** A list of cards, whatever it came as. */
export type CardsRead = {
  items: ListItem[]
  /** Whose export it is, if that can be told. */
  app?: string
  /** Rows of other card games, and sealed products. */
  other: number
}

/** The heading of a table: where it is, what separates the columns, and what they hold. */
function headOf(text: string) {
  // Excel's own hint at the separator.
  const hint = text.match(/^\uFEFF?sep=(.)\r?\n/i)
  let best: { at: number; sep: string; roles: Role[]; heads: string[] } | undefined
  for (const sep of hint ? [hint[1]] : [',', ';', '\t', '|']) {
    for (const [at, row] of rowsOf(text.slice(0, 20000), sep, 16).entries()) {
      if (row.length < 2) continue
      const heads = row.map((c) => wordsOf(c.text))
      const roles = heads.map(roleOf)
      const known = roles.filter(Boolean).length
      if (roles.some((r) => r === 'name' || r === 'code' || r === 'number' || r === 'product') && known >= 2 && known > (best?.roles.filter(Boolean).length ?? 0)) best = { at, sep, roles, heads }
    }
  }
  return best
}

/** A table of cards, null when the text is none. `byProduct`: cards by Cardmarket's product number. */
export function readTable(text: string, cards: Card[], byProduct?: Map<string, Card>): CardsRead | null {
  const head = headOf(text)
  if (!head) return null
  const { roles, heads } = head
  const rows = rowsOf(text, head.sep).slice(head.at + 1).filter((r) => r.some((c) => c.text))
  // The codes stand in the column where most cells are one, whatever it is called.
  const some = rows.slice(0, 80)
  const codes = roles.map((_, i) => some.reduce((n, r) => n + likeCode(cards, r[i]?.text ?? ''), 0))
  const most = Math.max(0, ...codes)
  const codeAt = most >= some.length / 3 ? codes.indexOf(most) : -1
  const at = (role: Role) => roles.findIndex((r, i) => r === role && i !== codeAt)
  const all = (role: Role) => roles.flatMap((r, i) => (r === role && i !== codeAt ? [i] : []))
  const [name, number, foil, normal, count, total, cond, condFoil] = [at('name'), at('number'), at('foil'), at('normal'), at('count'), at('total'), at('cond'), at('condFoil')]
  const filled = (i: number) => rows.flatMap((r) => r[i]?.text || [])
  // "Foil" is a count on some sites and a yes or no on others.
  const foilCounts = foil >= 0 && filled(foil).every((t) => /^\d+([.,]0+)?x?$/.test(t))
  const cm = [cond, condFoil].some((i) => i >= 0 && filled(i).some((t) => CM_SCALE.test(t)))
  const sets = new Map(cards.filter((c) => c.set.length === 3).map((c) => [wordsOf(c.setName), c.set]))
  const setNames = [...sets.keys()].sort((a, b) => b.length - a.length)
  const app = APPS.find(([, ...own]) => own.every((h) => heads.includes(h)))?.[0]
  const items: ListItem[] = []
  let other = 0
  for (const row of rows) {
    const cell = (i: number) => row[i]?.text ?? ''
    if (all('skip').some((i) => YES.test(cell(i)))) continue
    if (all('game').some((i) => cell(i) && !/riftbound/i.test(cell(i)))) { other++; continue }
    const code = cell(codeAt)
    // "Name or number" in one column: this row has the name.
    const named = cell(name) || (code && !likeCode(cards, code) ? code : '')
    const setCells = all('set').map(cell)
    const set = setCells.map((s) => [...sets.values()].find((id) => id === s.toUpperCase()) ?? sets.get(setNames.find((n) => wordsOf(s).includes(n)) ?? '')).find(Boolean)
    // A yes says what its column is called.
    const said = [...setCells, ...all('words').map((i) => (YES.test(cell(i)) ? heads[i] : NO.test(cell(i)) ? '' : cell(i)))].join(' ')
    const card = all('product').map((i) => byProduct?.get(cell(i))).find(Boolean) ?? findPrint(cards, { code: code || cell(number), set, name: named, said })
    if (!card && !code && !cell(number) && (codeAt >= 0 || number >= 0) && /booster|display|\bbox\b|bundle|\bdeck\b|\bpack\b|\bcase\b|\bkit\b|sleeve|playmat|vault/i.test(cell(name))) { other++; continue }
    const isFoil = [cell(at('finish')), foilCounts ? '' : cell(foil), cell(cond), code.match(/-foil$/i)?.[0] ?? '', cell(name).match(/[([*]f(oil)?[)\]*]/i)?.[0] ?? '']
      .some((t, i) => (i === 1 && YES.test(t)) || (/foil|holo|^\*f\*$|\(f\)/i.test(t) && !/non.?foil/i.test(t)))
    const every = Math.max(countOf(cell(count)), countOf(cell(total)))
    const foils = foilCounts ? countOf(cell(foil)) : 0
    const normals = normal >= 0 ? countOf(cell(normal)) : 0
    // With all copies in a column of their own, the others are what is left of them.
    const rest = [count, total, normal, foilCounts ? foil : -1].every((i) => i < 0) ? 1 : foilCounts && total >= 0 ? Math.max(normals, countOf(cell(total)) - foils) : normal >= 0 ? normals : every
    const paid = at('paid') >= 0 && /^(eur|€)?$/i.test(cell(at('currency'))) && !/usd|gbp/.test(heads[at('paid')]) ? eurOf(cell(at('paid'))) : undefined
    const shown = [cell(name), code || cell(number)]
    const place = row[name >= 0 && cell(name) ? name : codeAt >= 0 ? codeAt : Math.max(0, number)]
    const put = (qty: number, asFoil: boolean, condition: string) => {
      if (!qty) return
      // "NM:2;LP:1" says how many there are of each.
      const parts = [...condition.matchAll(/([a-z ]+):\s*(\d+)/gi)].map((m) => ({ n: Number(m[2]), cond: condOf(m[1].trim(), cm) }))
      const groups = parts.length && parts.reduce((s, p) => s + p.n, 0) === qty ? parts : [{ n: qty, cond: condOf(condition, cm) }]
      for (const g of groups) {
        items.push({
          from: row[0].from, to: row.at(-1)!.to, cell: [place.from, place.to], name: shown[0] || shown[1], code: shown[0] ? shown[1] : undefined,
          qty: g.n, foil: asFoil || undefined, card, lang: langOf(cell(at('lang'))), cond: g.cond, buy: paid,
        })
      }
    }
    put(rest, isFoil && !foils, cell(cond))
    put(foils, true, cell(condFoil) || cell(cond))
  }
  return { items, app, other }
}

/** What people paste or open: a table, else a list in any form. */
export const readCards = (text: string, cards: Card[], byProduct?: Map<string, Card>): CardsRead => readTable(text, cards, byProduct) ?? { items: readList(text, cards), other: 0 }

/** A file somebody opened, or one sheet of it. */
export type FilePart = { name: string; read: CardsRead; on: boolean }
/** Sheets that hold something else than what is in the binder, by their names. */
const ELSE = /wish|want|need|missing|trade|\bsale|\bsell|\bsold|deck|wunsch|fehl|such|tausch|verkauf/i

/** Everything with cards in these files. `readable`: at least one of them was text or a table. */
export async function readFiles(files: { name: string; data: Blob }[], cards: Card[], byProduct?: Map<string, Card>) {
  const parts: FilePart[] = []
  let readable = false
  for (const { name, data } of files) {
    const texts = await textsOf(data)
    readable ||= !!texts
    const found = (texts ?? []).map((s) => ({ ...s, read: readCards(s.text, cards, byProduct) })).filter(({ read }) => read.items.some((i) => i.card))
    const several = found.length > 1
    for (const s of found) parts.push({ name: !several ? name : files.length > 1 ? `${name}: ${s.name}` : s.name, read: s.read, on: !several || !ELSE.test(s.name) })
  }
  return { parts: parts.some((p) => p.on) ? parts : parts.map((p) => ({ ...p, on: true })), readable }
}

/** What a list knows about the copies of each card, as lots. Copies in English and Near Mint without a price need none. */
function lotsOf(items: ListItem[], foilOnly: (c: Card) => boolean): CopyBook {
  const book: CopyBook = {}
  for (const { card, qty, foil, lang = DEFAULT_LANG, cond = DEFAULT_COND, buy = null } of items) {
    if (!card || (lang === DEFAULT_LANG && cond === DEFAULT_COND && buy == null)) continue
    const lots = (book[card.id] ??= [])
    const asFoil = !!foil || foilOnly(card)
    const same = lots.find((l) => l.foil === asFoil && l.lang === lang && l.cond === cond && l.buy === buy)
    if (same) same.n += qty
    else lots.push({ id: crypto.randomUUID(), foil: asFoil, n: qty, lang, cond, buy } satisfies CopyLot)
  }
  return book
}

/** The collection with the cards of a list put into it, or with them instead. What the list says about the copies of a card
 *  counts more than what was known; without a word about them the details stay. */
export function takeIn(items: ListItem[], now: { collection: Record<string, Owned>; copies: CopyBook }, instead: boolean, foilOnly: (c: Card) => boolean) {
  const collection = instead ? {} : { ...now.collection }
  const lots = lotsOf(items, foilOnly)
  const copies: CopyBook = instead ? {} : { ...now.copies }
  for (const { card, qty, foil } of items) {
    if (!card) continue
    const o = collection[card.id] ?? { qty: 0, foil: 0 }
    collection[card.id] = foil || foilOnly(card) ? { ...o, foil: (o.foil || 0) + qty } : { ...o, qty: (o.qty || 0) + qty }
    if (instead && now.copies[card.id]) copies[card.id] = now.copies[card.id]
  }
  for (const [id, own] of Object.entries(lots)) copies[id] = instead ? own : [...(copies[id] ?? []), ...own]
  return { collection, copies }
}
