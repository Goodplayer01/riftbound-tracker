/** Quick search over everything in the app (Ctrl+K): what matches and in which order. */
import { cardKey, displayCardName, printScore } from './deckHelpers.ts'
import { cardSearchHay, searchNorm } from './search.ts'
import type { IconName } from './Icon'
import type { Rule, RulesDoc, RulesFile } from './rules'
import type { Ruling, RulingsFile } from './rulings'
import type { Card, Deck } from './types'

/** A tab, a dialog or anything else the app can do right away. `words`: more search words, both languages. */
export type SpotAction = { id: string; label: string; icon: IconName; words?: string; run: () => void }
export type SpotSet = { id: string; name: string; owned: number; total: number; pct: number }

/** One line of the list. `prints` of a card: all prints the line stands for, the ordinary one (`card`) first. */
export type SpotHit = { key: string } & (
  | { kind: 'card'; card: Card; prints: Card[] }
  | { kind: 'deck'; deck: Deck; legend?: Card }
  | { kind: 'set'; set: SpotSet }
  | { kind: 'action'; action: SpotAction }
  | { kind: 'rule'; doc: RulesDoc; rule: Rule }
  | { kind: 'faq'; item: Ruling }
)
type Kind = SpotHit['kind']
export type SpotGroup = { id: 'top' | 'recent' | Kind; hits: SpotHit[] }

/** The groups in their order, which also decides between equally good hits, and how many hits each shows. */
const GROUPS: [Kind, number][] = [['card', 6], ['deck', 3], ['set', 3], ['action', 4], ['rule', 4], ['faq', 3]]

/** `exact` and `name`: what it is called, `alias`: what else it goes by, `hay`: everything a word may match. */
type Entry = { hit: SpotHit; exact: string[]; name: string; alias: string[]; hay: string }
type Print = { card: Card; code: string; hay: string; owned: boolean; score: number }
type CardEntry = Omit<Entry, 'hit'> & { prints: Print[]; legend: boolean }
export type SpotIndex = { cards: CardEntry[]; codes: string[]; rest: Record<Exclude<Kind, 'card'>, Entry[]> }
type Found = { hit: SpotHit; rank: number }

/** The card search's rules (`searchNorm`), and accents and signs do not count either: "laden" finds "Läden", "bf sword"
 *  "B.F. Sword", "foxfire" and "fox fire" both "Fox-Fire". The numbers of a code ("001/298") stay apart, and a rule
 *  number keeps its dots. */
function norm(s: string) {
  return searchNorm(s).normalize('NFD').replace(/[-/](?=\d)/g, ' ').replace(/\.(?!\d)|[^\p{L}\p{N}\s.]/gu, '').replace(/\s+/g, ' ').trim()
}

/** For texts where a word has to start one (see `findRest`): "Quick-Draw" is in there as one word and as two. */
const prose = (s: string) => norm(s.replace(/\b(\w+)-(\w+)/g, '$1$2 $1 $2'))

/** What a rule is called: its heading, or the one or two words it starts with ("Swiss: …", "Slow Play [Warning]: …"). */
const ruleName = (r: Rule) => (r.h ? r.t : r.t.match(/^[^\s:[]+( [^\s:[]+)?(?=( \[[^\]]+\])?:)/)?.[0])

/** "OGN-001/298" → "ogn-001" */
const printedCode = (c: Card) => c.code.toLowerCase().replace(/\/\d+$/, '')

function cardEntry(prints: Print[]): CardEntry {
  prints.sort((a, b) => b.score - a.score)
  const c = prints[0].card
  const base = norm(c.name)
  const name = norm(displayCardName(c))
  const legend = c.types.includes('Legend')
  // Champions typed in one word: "leesin", "missfortune".
  const joined = legend || c.superTypes?.includes('Champion') ? base.replace(/ /g, '') : base
  // Tags with a capital (champion, region) belong to the card, although a few prints lack them; the others name a print.
  const tags = new Set(prints.flatMap((p) => p.card.tags ?? []).filter((x) => /^[A-Z]/.test(x)))
  return {
    prints,
    legend,
    exact: [name, base, joined],
    name,
    alias: [],
    hay: norm([name, joined, ...c.types, ...(c.superTypes ?? []), ...c.domains, ...tags, 'foil'].join(' ')),
  }
}

/** Everything the search looks through, read once per opening. */
export function spotIndex(src: {
  cards: Card[]
  owned: (c: Card) => boolean
  decks: Deck[]
  legendOf: (d: Deck) => Card | undefined
  sets: SpotSet[]
  actions: SpotAction[]
  rules: RulesFile | null
  rulings: RulingsFile | null
}): SpotIndex {
  const byCard = new Map<string, Print[]>()
  for (const card of src.cards) {
    const key = cardKey(card)
    const variant = [card.altArt && 'alt art', card.signed && 'signed', card.overnumbered && 'overnumbered'].filter(Boolean)
    const print = { card, code: printedCode(card), hay: norm([cardSearchHay(card), card.setName, ...variant].join(' ')), owned: src.owned(card), score: printScore(card) }
    byCard.set(key, [...(byCard.get(key) ?? []), print])
  }
  const entry = (hit: SpotHit, exact: string[], name: string, alias: string[], more: string): Entry =>
    ({ hit, exact, name, alias, hay: ` ${name} ${more}` })
  return {
    cards: [...byCard.values()].map(cardEntry),
    codes: src.cards.map(printedCode),
    rest: {
      deck: src.decks.map((deck) => {
        const legend = src.legendOf(deck)
        const name = norm(deck.name)
        const who = legend ? [norm(displayCardName(legend)), norm(legend.name)] : []
        // Every word of an own deck's name counts as one of its names: "control" is "Vex Control" before the rule "Control".
        return entry({ key: `deck ${deck.id}`, kind: 'deck', deck, legend }, [name], `${name} ${who[0] ?? ''}`, [...who, ...name.split(' ')], 'deck')
      }),
      set: src.sets.map((set) => {
        const names = [norm(set.name), norm(set.id)]
        return entry({ key: `set ${set.id}`, kind: 'set', set }, names, names.join(' '), [], 'set binder')
      }),
      action: src.actions.map((action) => {
        const label = norm(action.label)
        const words = norm(action.words ?? '')
        return entry({ key: `action ${action.id}`, kind: 'action', action }, [label], `${label} ${words}`, words.split(' '), prose(action.label))
      }),
      rule: (src.rules?.docs ?? []).flatMap((doc) => doc.rules.map((rule) => {
        const n = norm(rule.n)
        const called = norm(ruleName(rule) ?? '')
        return entry({ key: `rule ${doc.id} ${rule.n}`, kind: 'rule', doc, rule }, [n], rule.h ? `${n} ${called}` : n, called ? [called] : [], `${prose(rule.t)} rule regel`)
      })),
      faq: (src.rulings?.items ?? []).map((item) =>
        entry({ key: `faq ${item.id}`, kind: 'faq', item }, [], norm(item.q), [], `${prose([item.q, item.topic, ...item.a].join(' '))} faq`)),
    },
  }
}

/** A rule as the preview shows it: its heading and what belongs to it, which is everything up to the next heading, or
 *  the sub-rules of a rule that is none. */
export function ruleWithParts(doc: RulesDoc, rule: Rule) {
  const at = doc.rules.indexOf(rule)
  const after = doc.rules.slice(at + 1)
  const end = after.findIndex((r) => (rule.h ? r.h : !r.n.startsWith(`${rule.n}.`)))
  const parts = end < 0 ? after : after.slice(0, end)
  return { head: doc.rules.slice(0, at + 1).filter((r) => r.h).pop(), parts: rule.h ? parts : [rule, ...parts] }
}

/** How well a hit fits, smaller is better: 0 that is its name, 1 the name starts like that, 2 it also goes by that,
 *  3 it goes by something that starts like that (the shortest first: "chain" is "Chains" before "Chains and Showdowns"),
 *  4 every word starts one of the name, 5 some do, 6 they are elsewhere. */
function rank(e: Omit<Entry, 'hit' | 'hay'>, words: string[]) {
  const q = words.join(' ')
  if (e.exact.includes(q)) return 0
  if (e.name.startsWith(q)) return 1
  if (e.alias.includes(q)) return 2
  const longer = e.alias.filter((a) => a.startsWith(q)).map((a) => a.length)
  if (longer.length) return 3 + Math.min(...longer) / 1000
  const starts = words.filter((w) => ` ${e.name}`.includes(` ${w}`)).length
  return starts === words.length ? 4 : starts ? 5 : 6
}

/** What a typed card code can be the start of, as it is printed and the likeliest first: "ogn 1", "OGN1" →
 *  "ogn-001", "ogn-01", "ogn-1". Empty for everything that is no code. */
function codesIn(query: string, codes: string[]) {
  const q = query.trim().toLowerCase().replace(/★/g, '*').replace(/\/\d*$/, '')
  const m = q.match(/^([a-z0-9]{3})[\s-]*([a-z]{0,2})(\d{1,3})([a-z]?\*?)$/)
  const typed = m ? [3, 2, 1].map((n) => `${m[1]}-${m[2]}${m[3].padStart(n, '0')}${m[4]}`) : [q]
  return typed.filter((x) => /-.*\d/.test(x) && codes.some((c) => c.startsWith(x)))
}

const cardHit = (p: Print, prints = [p]): SpotHit => ({ key: `card ${p.card.id}`, kind: 'card', card: p.card, prints: prints.map((x) => x.card) })

/** The prints of a code, the exact one first. */
function findCode(index: SpotIndex, typed: string[]): Found[] {
  const at = (p: Print) => typed.findIndex((x) => p.code.startsWith(x))
  return index.cards
    .flatMap((e) => e.prints)
    .filter((p) => at(p) >= 0)
    .sort((a, b) => at(a) - at(b) || (a.code < b.code ? -1 : 1))
    .map((p) => ({ hit: cardHit(p), rank: typed.includes(p.code) ? 0 : 1 }))
}

/** Prints of one card share a line, unless a word tells them apart: a set, a rarity or a variant. */
function findCards(index: SpotIndex, words: string[]): Found[] {
  const rows = index.cards.flatMap((e) => {
    const own = words.filter((w) => !e.hay.includes(w))
    const prints = e.prints.filter((p) => own.every((w) => p.hay.includes(w)))
    if (!prints.length) return []
    const lines = prints.length < e.prints.length ? prints.map((p) => [p]) : [prints]
    const r = rank(e, words)
    return lines.map((line) => ({ hit: cardHit(line[0], line), rank: r, owned: line.some((p) => p.owned), score: line[0].score, e }))
  })
  return rows.sort((a, b) =>
    a.rank - b.rank
    || Number(b.owned) - Number(a.owned)
    || b.score - a.score
    || Number(b.e.legend) - Number(a.e.legend)
    || a.e.name.length - b.e.name.length)
}

/** A deck or a set matches anywhere ("aggro" in "Rengar-Aggro"). The others only where a word starts: a long text holds
 *  almost any three letters somewhere ("ogn" in "recognized"). */
function findRest(index: SpotIndex, id: Exclude<Kind, 'card'>, words: string[]): Found[] {
  const start = id === 'deck' || id === 'set' ? '' : ' '
  return index.rest[id]
    .filter((e) => words.every((w) => e.hay.includes(start + w)))
    .map((e) => ({ hit: e.hit, rank: rank(e, words) }))
    .sort((a, b) => a.rank - b.rank)
}

/** The list for what was typed: the best hit of all, then a few of every kind. With nothing typed it is what was
 *  opened last (`recent`: keys of hits, newest first), then all tabs and actions. */
export function spotSearch(index: SpotIndex, query: string, recent: string[]): SpotGroup[] {
  const words = norm(query).split(' ').filter(Boolean)
  if (!words.length) {
    const all = [...index.cards.flatMap((e) => e.prints.map((p) => cardHit(p))), ...Object.values(index.rest).flat().map((e) => e.hit)]
    const last = recent.flatMap((key) => all.find((h) => h.key === key) ?? [])
    const groups: SpotGroup[] = [
      { id: 'recent', hits: last },
      { id: 'action', hits: index.rest.action.map((e) => e.hit).filter((h) => !last.includes(h)) },
    ]
    return groups.filter((g) => g.hits.length)
  }
  const codes = codesIn(query, index.codes)
  const found = GROUPS.map(([id, n]) => ({
    id,
    n,
    hits: id === 'card' ? (codes.length ? findCode(index, codes) : findCards(index, words)) : codes.length ? [] : findRest(index, id, words),
  }))
  const top = found.flatMap((g) => g.hits.slice(0, 1)).sort((a, b) => a.rank - b.rank)[0]
  if (!top) return []
  // One or two letters inside a word only count when nothing starts with them.
  const worst = words.join('').length < 3 && top.rank < 6 ? 5 : 6
  const groups: SpotGroup[] = [
    { id: 'top', hits: [top.hit] },
    ...found.map((g) => ({ id: g.id, hits: g.hits.filter((h) => h !== top && h.rank <= worst).slice(0, g.n).map((h) => h.hit) })),
  ]
  return groups.filter((g) => g.hits.length)
}
