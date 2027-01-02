import { CardStrip } from './CardStrip'
import { CURVE_TYPES, curveType } from './deckStats'
import { dayText, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { asOneList, trickKind, type ListedCard, type TrickKind, type ToplistsFile } from './sideboard'
import type { Card } from './types'

/** With this many lists of a Legend, a card only one of them runs says nothing about the Legend. */
const MANY_LISTS = 4
const TRICK: Record<TrickKind, string> = { hidden: 'Hidden', reaction: 'Reaction', action: 'Action' }

/** What tournament lists of a Legend run, as cards by kind like the deck itself: what can catch a player out says so. */
export function TopList({ lang, legend, name, lists, failed, cardOf, textOf, onOpenCard, openLink }: {
  lang: Lang
  legend: Card
  /** its full name */
  name: string
  lists: ToplistsFile | null
  failed: boolean
  cardOf: (name: string) => Card | undefined
  /** rules text of a card, errata first */
  textOf: (c: Card) => string
  onOpenCard: (c: Card) => void
  openLink: (url: string) => void
}) {
  const top = lists?.legends[name]
  if (!top) return <p className="empty">{t(lang, lists ? 'mu.noList' : failed ? 'mu.failed' : 'mu.loading', { opp: legend.name })}</p>
  const few = top.n >= MANY_LISTS ? 0.25 : 0
  const cards = (counts: typeof top.main) => asOneList(counts, top.n, few).flatMap((l) => { const c = cardOf(l.name); return c ? [{ ...l, c }] : [] })
  const byCost = (l: (ListedCard & { c: Card })[]) => l.sort((a, b) => (a.c.energy ?? 99) - (b.c.energy ?? 99) || a.name.localeCompare(b.name))
  const main = byCost(cards(top.main))
  const parts = [
    ...CURVE_TYPES.map((kind) => [kind === 'Gear' ? kind : `${kind}s`, main.filter((l) => curveType(l.c) === kind)] as const),
    ['Battlefields', cards(top.bf)] as const,
    ['Sideboard', byCost(cards(top.side))] as const,
  ].filter(([, l]) => l.length)
  const article = lists.articles.find((a) => a.date === top.to)
  return (
    <>
      <p className="top-from">
        <b>{top.rank ? t(lang, 'mu.lists', { n: top.n, rank: top.rank }) : t(lang, 'mu.listsOnly', { n: top.n })}</b>
        {article && <button type="button" className="link-btn" onClick={() => openLink(article.url)}>{article.title}, {dayText(lang, article.date, { day: 'numeric', month: 'long' })}<Icon name="external-link" size={12} /></button>}
      </p>
      <div className="top-parts">
        {parts.map(([label, l]) => (
          <section key={label}>
            <h4>{label}{top.n === 1 && <small>{l.reduce((n, x) => n + x.copies, 0)}</small>}</h4>
            {l.map(({ c, copies, share }) => {
              const trick = trickKind(textOf(c))
              return (
                <CardStrip key={c.id} card={c} n={copies} cost={label !== 'Battlefields'} onClick={() => onOpenCard(c)}>
                  {share < 1 && <small>{Math.round(100 * share)} %</small>}
                  {trick && <em className="strip-tip trick" title={t(lang, `mu.trick.${trick}`)}>{TRICK[trick]}</em>}
                </CardStrip>
              )
            })}
          </section>
        ))}
      </div>
    </>
  )
}
