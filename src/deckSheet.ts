/** A deck as a printable A4 deck registration sheet (Tournament Rules 401.2), and what a deck check would object to. */
import { banStatus } from './banlist.ts'
import { displayCardName, printScore, SECTION_CAPS, SECTION_ORDER, sectionOf } from './deckHelpers.ts'
import { CURVE_TYPES } from './deckStats.ts'
import { t, type Lang } from './i18n.ts'
import type { Rule } from './rules'
import type { Card, Deck, DeckSection } from './types'

export type SheetInfo = {
  name: string
  riotId: string
  event: string
  /** YYYY-MM-DD */
  date: string
  /** full names of the Legends chosen for the deck's `legendChooser` */
  legends?: string[]
}

export type SheetLine = { name: string; qty: number; card?: Card }

/** The name on the card. The data adds the champion to some Signature cards ("Tibbers, Annie"). */
const cardName = (c: Card) => (c.superTypes?.includes('Signature') ? c.name : displayCardName(c))

/** One section the way a judge counts it: a card is its full name (Core Rules 132.4), so its prints are added
 *  up. A card the catalogue does not know keeps its id, so the total stays right. */
export function sheetLines(deck: Deck, section: DeckSection, byId: Map<string, Card>): SheetLine[] {
  const lines = new Map<string, SheetLine>()
  for (const dc of deck.cards) {
    if (sectionOf(dc) !== section || !(dc.qty > 0)) continue
    const card = byId.get(dc.id)
    const name = card ? cardName(card) : dc.id
    const line = lines.get(name)
    if (!line) lines.set(name, { name, qty: dc.qty, card })
    else {
      line.qty += dc.qty
      // The ordinary print gives the collector number.
      if (card && line.card && printScore(card) > printScore(line.card)) line.card = card
    }
  }
  return [...lines.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'))
}

const total = (lines: SheetLine[]) => lines.reduce((n, l) => n + l.qty, 0)

/** The card that has its player choose three more Legends while building the deck (Neeko, Blending In). They
 *  belong on the registered list (401.2.a). */
export function legendChooser(deck: Deck, byId: Map<string, Card>): Card | undefined {
  return deck.cards.map((dc) => byId.get(dc.id)).find((c) => /choose 3 different legends/i.test(c?.rulesText ?? ''))
}

/** Set codes of the current Standard, as rule 601.3.c lists them: "Origins (OGN)". Empty when one has no code. */
export function standardSets(tournamentRules: Rule[]): Set<string> {
  const codes = tournamentRules
    .filter((r) => /^601\.3\.c\.\d+$/.test(r.n))
    .map((r) => r.t.match(/\(([a-z]{3})\)/i)?.[1].toUpperCase())
  return new Set(codes.every((c) => c !== undefined) ? codes : [])
}

/** The champion a Signature card belongs to. Few carry the tag, but a set prints them right after their Legend. */
function signatureOf(name: string, cards: Card[]): string | undefined {
  const [print] = cards.filter((c) => cardName(c) === name).sort((a, b) => printScore(b) - printScore(a))
  for (let cn = print.cn - 1; ; cn--) {
    const before = cards.find((c) => c.set === print.set && c.cn === cn)
    if (!before?.superTypes?.includes('Signature')) return before?.types.includes('Legend') ? before.name : undefined
  }
}

export type SheetIssue = { key: string; vars?: Record<string, string | number> }

/** Why the deck is not complete or not legal (Tournament Rules 402, 601.2 and 601.3, Core Rules 103.3 and 825).
 *  Copies per name, domains and too many cards are left out: the deck builder does not let them happen. */
export function sheetIssues(deck: Deck, byId: Map<string, Card>, legends: string[], tournamentRules: Rule[]): SheetIssue[] {
  const issues: SheetIssue[] = []
  const add = (key: string, vars?: SheetIssue['vars']) => issues.push({ key: `sheet.w.${key}`, vars })
  const addNames = (key: string, lines: { name: string }[]) => {
    if (lines.length) add(key, { names: lines.map((l) => l.name).join('; ') })
  }
  const [legend] = sheetLines(deck, 'legend', byId)
  const [champion] = sheetLines(deck, 'champion', byId)
  /** The whole deck, copies added up over the sections. */
  const all = sheetLines({ ...deck, cards: deck.cards.map((dc) => ({ ...dc, section: 'main' })) }, 'main', byId)
  const known = all.filter((l) => l.card)

  if (!legend) add('legend')
  if (!champion) add('champion')
  for (const section of ['main', 'battlefield', 'rune'] as const) {
    const withChampion = section === 'main'
    const n = total(sheetLines(deck, section, byId)) + (withChampion && champion ? champion.qty : 0)
    if (n !== SECTION_CAPS[section] + (withChampion ? SECTION_CAPS.champion : 0)) add(section, { n })
  }
  if (legend?.card && champion?.card && legend.card.name !== champion.card.name) add('match', { champion: champion.name, legend: legend.name })
  const chooser = legendChooser(deck, byId)
  if (chooser && new Set(legends.filter((n) => n && n !== legend?.name)).size < 3) add('legends', { card: displayCardName(chooser) })

  addNames('banned', known.filter((l) => banStatus(l.card!) === 'banned'))
  // The deck builder takes token Battlefields (Baron Pit), but tokens are not cards (Core Rules 185).
  addNames('token', known.filter((l) => l.card!.types.includes('Token')))
  const sets = standardSets(tournamentRules)
  if (sets.size) {
    // A reprint beyond a set's normal numbering does not make a card legal (601.2.c).
    const legal = new Set([...byId.values()].filter((c) => sets.has(c.set) && !c.overnumbered).map(cardName))
    addNames('sets', [...known, ...(chooser ? legends : []).filter(Boolean).map((name) => ({ name }))].filter((l) => !legal.has(l.name)))
  }
  addNames('unique', known.filter((l) => l.qty > 1 && l.card!.rulesText?.includes('[Unique]')))
  const signature = known.filter((l) => l.card!.superTypes?.includes('Signature'))
  if (total(signature) > 3) add('signature', { n: total(signature) })
  if (legend?.card) {
    const cards = [...byId.values()]
    addNames('foreign', signature.filter((l) => (signatureOf(l.name, cards) ?? legend.card!.name) !== legend.card!.name))
  }
  addNames('unknown', all.filter((l) => !l.card))
  return issues
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// Heights in mm. Every part has a fixed one and the rows share what is left, so the page never breaks.
const COLUMN = 227
const HEAD = 8
const SUB = 6
const GAP = 4
const JUDGES = 30
const MAX_ROW = 7

const STYLE = `
@page { size: A4; margin: 0 }
* { box-sizing: border-box; margin: 0; padding: 0; font-weight: 400 }
body { width: 210mm; height: 296mm; padding: 11mm 13mm 9mm; background: #fff; color: #000; font: 10pt/1 "Segoe UI", Arial, sans-serif; font-variant-numeric: tabular-nums }
h1, h2, h3, b, dd { font-weight: 600 }
header { height: 43mm }
h1 { height: 11mm; display: flex; justify-content: space-between; align-items: baseline; border-bottom: .5mm solid #000; font-size: 20pt }
h1 small { font-size: 10pt }
dl { display: grid; grid-template-columns: 89mm 47mm 36mm; column-gap: 6mm }
dl div { height: 14.5mm; padding: 1.2mm 0 1mm; border-bottom: .2mm solid #000; display: flex; flex-direction: column; justify-content: space-between }
dl .wide { grid-column: span 2 }
dt { font-size: 7.5pt; color: #444 }
dd { font-size: 10.5pt; line-height: 1.15; overflow: hidden; overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2 }
main { height: ${COLUMN}mm; display: grid; grid-template-columns: 1fr 1fr; column-gap: 6mm }
main > div { display: flex; flex-direction: column; gap: ${GAP}mm }
h2 { height: ${HEAD}mm; padding-bottom: 1mm; border-bottom: .5mm solid #000; display: flex; align-items: flex-end; font-size: 12.5pt }
h2 small { margin-left: 2mm; font-size: 8pt; color: #444 }
h2 b, h3 b { margin-left: auto }
h3 { height: ${SUB}mm; padding-bottom: .7mm; border-bottom: .2mm solid #000; display: flex; align-items: flex-end; font-size: 8.5pt; color: #444 }
ul { list-style: none }
li { height: var(--row); display: flex; align-items: center; gap: 2mm; border-bottom: .15mm solid #999; font-size: min(10.5pt, var(--row) * .7); white-space: nowrap }
li b { width: 6mm; text-align: right }
li small { margin-left: auto; font-size: 7.5pt; color: #444 }
.judges { height: ${JUDGES}mm; margin-top: auto; padding: 0 3mm; border: .3mm solid #000; display: grid; grid-template-columns: 1fr 2fr; column-gap: 4mm; align-content: start; font-size: 7.5pt; color: #444 }
.judges h3 { grid-column: 1 / -1; border: 0 }
.judges span { height: 10mm; padding-bottom: 1mm; border-bottom: .2mm solid #000; display: flex; align-items: flex-end }
.judges span:last-child { grid-column: 1 / -1 }
footer { height: 6mm; display: flex; align-items: flex-end; font-size: 7.5pt; color: #444 }
`

const TYPE_LABEL = { Unit: 'Units', Spell: 'Spells', Gear: 'Gear' }
const typeOf = (l: SheetLine) => CURVE_TYPES.find((ty) => l.card?.types.includes(ty))

/** Lines plus empty ones to fill in by hand, up to `n`. */
const padded = (lines: SheetLine[], n: number) => [...lines, ...Array<SheetLine>(Math.max(0, n - lines.length)).fill({ name: '', qty: 0 })]

/** The collector number without set size and promo suffix: "OGN-193b" of "OGN-193b-TOP8". */
const number = (c?: Card) => c?.code.match(/^[^-]+-[^-/]+/)?.[0] ?? ''

/** Longer than any card name so far, only then the letters get smaller. */
const NAME_MAX = 38

/** A section's number of cards, left open where cards are filled in by hand. */
const sum = (lines: SheetLine[]) => total(lines) || ''

const list = (lines: SheetLine[]) => `<ul>${lines.map((l) => {
  const size = l.name.length > NAME_MAX ? ` style="font-size: ${NAME_MAX / l.name.length}em"` : ''
  return `<li><b>${l.qty || ''}</b><span${size}>${esc(l.name)}</span><small>${esc(number(l.card))}</small></li>`
}).join('')}</ul>`

/** The sheet as a complete HTML page for the PDF: one A4 page, whatever the deck holds. `electron/pdf.cjs` only
 *  takes a page with exactly this head and these tags. */
export function sheetHtml(lang: Lang, deck: Deck, byId: Map<string, Card>, info: SheetInfo): string {
  const [legend, champion, main, battlefield, rune, sideboard] = SECTION_ORDER.map((s) => sheetLines(deck, s, byId))
  const chooser = legendChooser(deck, byId)
  type Part = { title: string; lines: SheetLine[] }
  const left: Part[] = [
    { title: 'Chosen Champion', lines: padded(champion, 1) },
    ...CURVE_TYPES.map((ty) => ({ title: TYPE_LABEL[ty], lines: main.filter((l) => typeOf(l) === ty) })),
    { title: t(lang, 'sheet.p.other'), lines: main.filter((l) => !typeOf(l)) },
  ].filter((p) => p.lines.length)
  const right: Part[] = [
    { title: 'Legend', lines: padded(legend, SECTION_CAPS.legend) },
    ...(chooser ? [{
      title: t(lang, 'sheet.p.legends', { card: displayCardName(chooser) }),
      lines: padded((info.legends ?? []).filter(Boolean).map((name) => ({ name, qty: 1 })), 3),
    }] : []),
    { title: 'Battlefields', lines: padded(battlefield, SECTION_CAPS.battlefield) },
    { title: 'Rune Deck', lines: padded(rune, 1) },
    { title: 'Sideboard', lines: sideboard },
  ]
  const rows = (parts: Part[]) => parts.reduce((n, p) => n + Math.max(1, p.lines.length), 0)
  const row = Math.min(
    MAX_ROW,
    (COLUMN - HEAD - left.length * SUB) / rows(left),
    (COLUMN - JUDGES - right.length * (HEAD + GAP)) / rows(right),
  )

  const day = new Date(`${info.date}T12:00:00`)
  const date = Number.isNaN(day.getTime()) ? '' : day.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  const field = (label: string, value: string, wide = '') => `<div${wide}><dt>${t(lang, label)}</dt><dd>${esc(value)}</dd></div>`

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>${t(lang, 'sheet.p.title')} ${esc(deck.name)}</title>
<style>${STYLE}:root { --row: ${row.toFixed(3)}mm }</style>
</head>
<body>
<header>
<h1>${t(lang, 'sheet.p.title')}<small>Riftbound Constructed</small></h1>
<dl>${field('sheet.name', info.name)}${field('official.riotId', info.riotId)}${field('games.date', date)}${field('games.event', info.event)}${field('sheet.deck', deck.name, ' class="wide"')}</dl>
</header>
<main>
<div>
<section><h2>Main Deck<small>${t(lang, 'sheet.p.incl')}</small><b>${sum([...champion, ...main])}</b></h2>
${left.map((p) => `<h3>${p.title}<b>${sum(p.lines)}</b></h3>${list(p.lines)}`).join('\n')}
</section>
</div>
<div>
${right.map((p) => `<section><h2>${esc(p.title)}<b>${sum(p.lines)}</b></h2>${p.lines.length ? list(p.lines) : `<ul><li>${t(lang, 'sheet.p.noSide')}</li></ul>`}</section>`).join('\n')}
<section class="judges"><h3>${t(lang, 'sheet.p.judges')}</h3><span>${t(lang, 'sheet.p.round')}</span><span>${t(lang, 'sheet.p.judge')}</span><span>${t(lang, 'sheet.p.note')}</span></section>
</div>
</main>
<footer>${t(lang, 'sheet.p.foot')}</footer>
</body>
</html>
`
}
