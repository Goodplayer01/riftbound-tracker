/** The user's Riftbound year in numbers, from what the app already knows, and only what that data can say: matches are
 *  the ones the app knows, cards are counted today (the collection keeps no history), and the price page puts today's
 *  copies at old prices. A page without enough behind it is left out, so none ever shows a zero. */
import { CONDITION_FACTOR, copyGroups, lotSource, unitEur, type CopyBook } from './copies.ts'
import { displayCardName, sectionOf } from './deckHelpers.ts'
import { gameRecord, gameResult, newestFirst, recordsBy, type GameEntry, type GameRecord, type GameResult } from './games.ts'
import { RIOT_START, type OfficialEvent } from './official.ts'
import type { PricePoint } from './priceHistory'
import { localDay, type SoldEntry } from './soldLog.ts'
import type { Collection } from './storage'
import type { Card, Deck, PriceBook } from './types'

/** What a page needs behind it; under `pages` pages there is no review at all. */
const MIN = { pages: 2, matches: 3, decided: 5, run: 3, met: 2, logged: 3, matchup: 3, cards: 10, moved: 3, days: 14, before: 10 }
/** Cards and price changes under one Euro are noise. */
const MIN_EUR = 1
/** Snapshots before this day come from another price source. The change moved nearly half of all prices at once, which
 *  no market did, so the two sides are never compared. */
const PRICES_FROM = '2026-10-23'

export type YearInput = {
  year: number
  /** local day (YYYY-MM-DD) the review is looked at */
  today: string
  byId: Map<string, Card>
  /** tracked cards only (no plain runes) */
  collection: Collection
  copies: CopyBook
  prices: PriceBook | null
  points: PricePoint[]
  decks: Deck[]
  games: GameEntry[]
  events: OfficialEvent[]
  soldLog: SoldEntry[]
  foilOnly: (id: string) => boolean
}

/** One card with the price of one copy. */
export type Worth = { card: Card; foil: boolean; eur: number }
/** Copies that came or went; `open` of them have no price, `cards` are the most valuable ones. */
export type Moved = { n: number; eur: number; open: number; cards: Card[] }

export type YearPage =
  /** Official matches, with too few of them the own log. `since`: nothing official is known from before Riot's platform started.
   *  `months` begin with the first one that has a match; `busiest` are those with the most (`all`: with every match). */
  | { kind: 'matches'; official: boolean; since: boolean; n: number; events: number; months: { month: number; n: number }[]; busiest: { months: number[]; n: number; all: boolean } }
  /** In the order they were played. `run`: the longest run of wins, a draw ends it. */
  | { kind: 'record'; record: GameRecord; results: GameResult[]; run: { n: number; start: number; from: string; to: string } | null }
  /** `times`: how often this place was reached. */
  | { kind: 'finish'; rank: number; of: number; times: number; at: string; name: string; store: string }
  | { kind: 'people'; store: { name: string; n: number } | null; opp: { name: string; record: GameRecord } | null }
  /** From the own log, the only place that knows Legends: played in `n` of its `of` matches. */
  | { kind: 'legend'; card?: Card; name: string; n: number; of: number; deck: { name: string; always: boolean } | null; best: { opp: string; record: GameRecord } | null }
  /** Today, whatever year is shown. `top`: the most valuable cards, each name once. */
  | { kind: 'collection'; copies: number; prints: number; eur: number; top: Worth[] }
  /** `counted` of all `copies` have a price on the first and the last day of the line, only they are in it. The others are
   *  worth `rest` today. */
  | { kind: 'prices'; line: { at: string; eur: number }[]; counted: number; copies: number; rest: number; riser: (Worth & { from: number }) | null }
  /** `bought` only knows copies that are still there and have a day. Both sides include trades. */
  | { kind: 'moves'; bought: Moved | null; sold: Moved | null }

/** Numbers for the picture. It gets shared, so none of them tells a name, a place or an amount of money. */
export type YearFact = { key: 'matches' | 'winRate' | 'place' | 'run' | 'events' | 'copies' | 'prints' | 'foils' | 'legends'; n: number; of?: number }

export type YearReview = {
  year: number
  today: string
  /** the year is not over yet, its numbers go up to `today` */
  running: boolean
  pages: YearPage[]
  facts: YearFact[]
  /** the card on the picture: the most valuable one, else the first light */
  top?: Card
  /** own cards whose art lights the pages, each name once */
  lights: Card[]
}

/** The year the Overview offers to look back on: the running one in December, the last one in January. */
export function reviewYearOf(day: string): number | null {
  const [y, m] = day.split('-').map(Number)
  return m === 12 ? y : m === 1 ? y - 1 : null
}

/** Local day of a stored day or time stamp, empty when it is neither. */
function dayOf(at: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(at)) return at
  const d = new Date(at)
  return Number.isNaN(d.getTime()) ? '' : localDay(d)
}

/** What comes up most often, the latest of several with the same count (`list` is oldest first). */
function mostOf<T>(list: T[], keyOf: (x: T) => string) {
  const count = new Map<string, number>()
  for (const x of list) count.set(keyOf(x), (count.get(keyOf(x)) ?? 0) + 1)
  count.delete('')
  const n = Math.max(0, ...count.values())
  const last = [...list].reverse().find((x) => count.get(keyOf(x)) === n)
  return last && { last, n }
}

/** The longest run of wins, the later one of two equal ones. */
function longestRun(results: GameResult[]) {
  let best = { n: 0, start: 0 }
  let n = 0
  results.forEach((r, i) => {
    n = r === 'win' ? n + 1 : 0
    if (n > 0 && n >= best.n) best = { n, start: i - n + 1 }
  })
  return best
}

const legendOf = (d: Deck | undefined, byId: Map<string, Card>) => byId.get(d?.cards.find((c) => sectionOf(c) === 'legend')?.id ?? '')

/** Matches, win rate, best finish, and the store and opponent met most. `log` is the year's own log, oldest first,
 *  `until` the last month (1 to 12) that has begun. */
function playPages(input: YearInput, inYear: (at: string) => boolean, log: GameEntry[], until: number): YearPage[] {
  const events = input.events.filter((e) => e.matches.length && inYear(e.at)).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
  const met = events.flatMap((e) => e.matches.map((m) => ({ ...m, at: dayOf(e.at) })))
  const official = met.length >= MIN.matches
  const played: Pick<GameEntry, 'at' | 'won' | 'lost'>[] = official ? met : log
  const out: YearPage[] = []

  if (played.length >= MIN.matches) {
    const months = Array.from({ length: 12 }, (_, month) => ({ month, n: played.filter((m) => Number(m.at.slice(5, 7)) === month + 1).length }))
    const most = Math.max(...months.map((m) => m.n))
    const first = months.findIndex((m) => m.n > 0)
    out.push({
      kind: 'matches',
      official,
      since: official && input.year === Number(RIOT_START.slice(0, 4)) && events.every((e) => e.at >= RIOT_START),
      n: played.length,
      events: official ? events.length : 0,
      months: months.slice(first).filter((m, i, rest) => m.month < until || rest.slice(i).some((x) => x.n > 0)),
      busiest: { months: months.filter((m) => m.n === most).map((m) => m.month), n: most, all: most === played.length },
    })
  }

  const record = gameRecord(played)
  if (record.wins > 0 && record.wins + record.losses >= MIN.decided) {
    const results = played.map((m) => gameResult(m))
    const run = longestRun(results)
    out.push({ kind: 'record', record, results, run: run.n < MIN.run ? null : { ...run, from: played[run.start].at, to: played[run.start + run.n - 1].at } })
  }

  const placed = events.filter((e) => e.rank != null && e.rank > 0 && e.rank <= e.of)
    .sort((a, b) => a.rank! - b.rank! || b.of - a.of || Date.parse(b.at) - Date.parse(a.at))
  const best = placed[0]
  // Only the upper half is something to look back on.
  if (best && best.rank! * 2 <= best.of) {
    out.push({ kind: 'finish', rank: best.rank!, of: best.of, times: placed.filter((e) => e.rank === best.rank).length, at: dayOf(best.at), name: best.name, store: best.store })
  }

  const shop = mostOf(events, (e) => e.store)
  const rival = mostOf(met, (m) => m.opp.toLowerCase())
  const store = shop && shop.n >= MIN.met ? { name: shop.last.store, n: shop.n } : null
  const opp = rival && rival.n >= MIN.met ? { name: rival.last.opp, record: gameRecord(met.filter((m) => m.opp.toLowerCase() === rival.last.opp.toLowerCase())) } : null
  if (store || opp) out.push({ kind: 'people', store, opp })
  return out
}

/** The Legend played most in the own log, with its deck and its best matchup. */
function legendPage(input: YearInput, log: GameEntry[]): YearPage[] {
  const most = mostOf(log, (g) => g.legend)
  if (!most || most.n < MIN.logged) return []
  const name = most.last.legend
  const mine = log.filter((g) => g.legend === name)
  const deckOf = (g: GameEntry) => input.decks.find((d) => d.id === g.deckId)
  const deckName = (g: GameEntry) => deckOf(g)?.name ?? g.deck
  const deck = mostOf(mine, deckName)
  const best = recordsBy(mine, (g) => g.opp).filter((r) => r.wins + r.losses >= MIN.matchup && r.wins > r.losses).sort((a, b) => b.wr! - a.wr! || b.n - a.n)[0]
  // The print the user plays, else the ordinary one (first in the catalogue).
  const own = deck && legendOf(deckOf(deck.last), input.byId)
  return [{
    kind: 'legend',
    card: own && displayCardName(own) === name ? own : [...input.byId.values()].find((c) => c.types.includes('Legend') && displayCardName(c) === name),
    name,
    n: most.n,
    of: log.length,
    deck: deck && deck.n * 2 > most.n ? { name: deckName(deck.last), always: deck.n === most.n } : null,
    best: best ? { opp: best.key, record: best } : null,
  }]
}

export function yearReview(input: YearInput): YearReview | null {
  const { year, today, byId, prices } = input
  const inYear = (at: string) => dayOf(at).startsWith(`${year}-`)
  const running = inYear(today)
  const log = newestFirst(input.games.filter((g) => inYear(g.at))).reverse()
  const pages = [...playPages(input, inYear, log, running ? Number(today.slice(5, 7)) : 12), ...legendPage(input, log)]

  // One pass over all owned copies: how many, their value today, which were bought in the year, and which have a price
  // on the first and the last day the year has prices for.
  const points = input.points.filter((p) => inYear(p.at) && p.at >= PRICES_FROM)
  const first = points[0]
  const last = points[points.length - 1]
  const all = { copies: 0, prints: 0, foils: 0, eur: 0, counted: 0, rest: 0 }
  const bought = { n: 0, eur: 0, open: 0 }
  const boughtCards: Worth[] = []
  const worth: Worth[] = []
  const held: { id: string; col: 'n' | 'f'; weight: number; price: number }[] = []
  let riser: (Worth & { from: number }) | null = null
  const legends = new Set<string>()
  for (const [id, o] of Object.entries(input.collection)) {
    const groups = copyGroups(input.copies[id], o, input.foilOnly(id))
    if (!groups.length) continue
    const card = byId.get(id)
    all.prints += 1
    if (card?.types.includes('Legend')) legends.add(displayCardName(card))
    let best: Worth | null = null
    for (const g of groups) {
      const factor = CONDITION_FACTOR[g.cond]
      const eur = (unitEur(prices?.cards[id], g.foil) ?? 0) * factor
      const one = card && eur > 0 ? { card, foil: g.foil, eur } : null
      all.copies += g.n
      all.eur += g.n * eur
      if (g.foil) all.foils += g.n
      if (one && one.eur > (best?.eur ?? 0)) best = one
      if (g.lot?.at && inYear(g.lot.at) && lotSource(g.lot) === 'bought') {
        bought.n += g.n
        bought.eur += g.n * (g.lot.buy ?? 0)
        if (g.lot.buy == null) bought.open += g.n
        if (one) boughtCards.push(one)
      }
      if (!first) continue
      // A foil without a foil price stands at the normal price, but only when it does so on both days: a change of the
      // kind of price is no change of the price.
      const col = g.foil && (first.f[id] || last.f[id]) ? 'f' : 'n'
      const from = first[col][id]
      const to = last[col][id]
      if (!from || !to) {
        all.rest += g.n * eur
        continue
      }
      all.counted += g.n
      held.push({ id, col, weight: g.n * factor, price: from })
      if (card && to - from >= MIN_EUR && to - from > (riser ? riser.eur - riser.from : 0)) riser = { card, foil: g.foil, from, eur: to }
    }
    if (best) worth.push(best)
  }
  const byEur = (a: Worth, b: Worth) => b.eur - a.eur
  worth.sort(byEur)
  const top = worth.filter((w, i) => w.eur >= MIN_EUR && worth.findIndex((x) => x.card.name === w.card.name) === i).slice(0, 5)
  if (all.copies >= MIN.cards) pages.push({ kind: 'collection', copies: all.copies, prints: all.prints, eur: all.eur, top })

  const line = points.map((p) => {
    // A card missing in a snapshot in between keeps its last price: a gap in the data is no dip.
    for (const h of held) h.price = p[h.col][h.id] || h.price
    return { at: p.at, eur: held.reduce((sum, h) => sum + h.weight * h.price, 0) }
  })
  if (first && Date.parse(last.at) - Date.parse(first.at) >= MIN.days * 86400000 && line[0].eur >= MIN.before && Math.abs(line[line.length - 1].eur - line[0].eur) >= MIN_EUR) {
    pages.push({ kind: 'prices', line, counted: all.counted, copies: all.copies, rest: all.rest, riser })
  }

  const gone = input.soldLog.filter((e) => inYear(e.at))
  const sold = { n: 0, eur: 0, open: 0 }
  for (const e of gone) {
    sold.n += e.n
    sold.eur += e.eur ?? 0
    if (e.eur == null) sold.open += e.n
  }
  if (bought.n + sold.n >= MIN.moved) {
    const some = (cards: (Card | undefined)[]) => [...new Set(cards)].flatMap((c) => c ?? []).slice(0, 3)
    const soldCards = gone.sort((a, b) => (b.eur ?? 0) / b.n - (a.eur ?? 0) / a.n).map((e) => byId.get(e.cardId ?? ''))
    pages.push({
      kind: 'moves',
      bought: bought.n ? { ...bought, cards: some(boughtCards.sort(byEur).map((w) => w.card)) } : null,
      sold: sold.n ? { ...sold, cards: some(soldCards) } : null,
    })
  }
  if (pages.length < MIN.pages) return null

  const page = <K extends YearPage['kind']>(kind: K) => pages.find((p): p is Extract<YearPage, { kind: K }> => p.kind === kind)
  const matches = page('matches')
  const record = page('record')
  const finish = page('finish')
  const legend = page('legend')?.card
  const facts = ([
    { key: 'matches', n: matches?.n ?? 0 },
    { key: 'winRate', n: Math.round((record?.record.wr ?? 0) * 100) },
    { key: 'place', n: finish?.rank ?? 0, of: finish?.of },
    { key: 'run', n: record?.run?.n ?? 0 },
    { key: 'events', n: matches?.events ?? 0 },
    { key: 'copies', n: all.copies },
    // The same number a second time says nothing.
    { key: 'prints', n: all.prints < all.copies ? all.prints : 0 },
    { key: 'foils', n: all.foils < all.copies ? all.foils : 0 },
    { key: 'legends', n: legends.size },
    // A single one of something is no number to show, except the place.
  ] satisfies YearFact[]).filter((f) => f.n > 1 || (f.n === 1 && f.key === 'place')).slice(0, 6)
  // The review ends with its picture, and a picture without numbers says nothing.
  if (!facts.length) return null
  // Battlefields lie on their side: no good for the upright shapes their art would fill.
  const upright = (c: Card | undefined): c is Card => !!c?.image && !c.types.includes('Battlefield')
  const names = new Set<string>()
  const lights = [legend, ...worth.slice(0, 40).map((w) => w.card), ...input.decks.map((d) => legendOf(d, byId))]
    .filter(upright).filter((c) => !names.has(c.name) && names.add(c.name))
  return {
    year,
    today,
    running,
    pages,
    facts,
    top: worth.find((w) => w.eur >= MIN_EUR && upright(w.card))?.card ?? lights[0],
    lights,
  }
}
