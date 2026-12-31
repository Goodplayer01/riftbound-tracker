import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { calm } from './motion'
import { t, type Lang } from './i18n'
import type { Rule, RulesFile } from './rules'
import { RulesText } from './RulesText'
import { appSymbols, cardRulings, isCurrent, knownRules, ruleRefs, type RulesTarget, type Ruling, type RulingSource, type RulingsFile } from './rulings'
import type { Card } from './types'

/** What the rule numbers in a text do: `known` says which ones exist, `onRule` opens Da Rules there. */
export type RuleLinks = { lang: Lang; known: (to: RulesTarget) => boolean; onRule: (to: RulesTarget, from: Element) => void }

/** A rule number that leads to the rule in Da Rules. */
export function RuleRef({ to, links, children }: { to: RulesTarget; links: Omit<RuleLinks, 'known'>; children?: ReactNode }) {
  return <button type="button" className="rule-ref" title={t(links.lang, 'rulings.show')} onClick={(e) => links.onRule(to, e.currentTarget)}>{children ?? to.id}</button>
}

/** A text whose rule numbers are buttons. `mark` draws the words around them. */
export function linkedText(text: string, doc: 'core' | 'tournament', links: RuleLinks, mark: (s: string) => ReactNode = (s) => s) {
  return ruleRefs(text, doc, links.known).map((p, i) => typeof p === 'string' ? <Fragment key={i}>{mark(p)}</Fragment> : <RuleRef key={i} to={p} links={links} />)
}

/** A paragraph of a rule with Riot's shorthand as symbols. The rules that explain the shorthand ("[R]") keep it. */
export function RuleWords({ rule, text, words = (s) => s }: { rule: Rule; text: string; words?: (s: string) => ReactNode }) {
  return /shorthand/i.test(rule.t) ? words(text) : <RulesText text={appSymbols(text)} words={words} />
}

/** How long a question takes to open and to close (`.ruling-row.turns` in styles.css). */
const TURN = 300

/** A question that opens to its answer. By hand it unfolds, and moves into view as far as it fits. */
export function RulingRow({ id, title, open, onToggle, children }: { id?: string; title: ReactNode; open: boolean; onToggle: () => void; children: ReactNode }) {
  const row = useRef<HTMLDetailsElement>(null)
  const [turns, setTurns] = useState(false)
  // The answer stays as it was until it is closed.
  const answer = useRef(children)
  if (open) answer.current = children
  useEffect(() => {
    if (!turns) return
    const end = performance.now() + (calm() ? 0 : TURN)
    let frame = 0
    const step = () => {
      if (open) row.current?.scrollIntoView({ block: 'nearest' })
      if (performance.now() < end) frame = requestAnimationFrame(step)
      else setTurns(false)
    }
    step()
    return () => cancelAnimationFrame(frame)
  }, [turns, open])
  return (
    <details ref={row} id={id} className={`ruling-row${turns ? ' turns' : ''}`} open={open}>
      <summary onClick={(e) => { e.preventDefault(); setTurns(true); onToggle() }}>
        <Icon name="chevron-right" size={14} />
        <span className="ruling-q">{title}</span>
      </summary>
      {(open || turns) && <div className="ruling-body">{answer.current}</div>}
    </details>
  )
}

/** Riot's answer: lists, quotes and headings as in the article, then the rules it names. The numbers of an article
 *  older than the rules stay plain text, they may belong to other rules by now. */
export function RulingAnswer({ r, source, rules, links, mark }: { r: Ruling; source: RulingSource; rules: RulesFile | null; links: RuleLinks; mark?: (s: string) => ReactNode }) {
  const to = isCurrent(source, rules) ? links : { ...links, known: () => false }
  return (
    <>
      {r.a.map((p, i) => {
        const quote = p.startsWith('> ')
        const [, sign = '', text] = p.slice(quote ? 2 : 0).match(/^(?:(#|•|◦|\d+\.) )?([\s\S]*)$/)!
        const body = <RulesText text={text} words={(s) => linkedText(s, 'core', to, mark)} />
        const item = sign && sign !== '#'
        return (
          <p key={i} className={[quote && 'ruling-quote', sign === '#' && 'ruling-head', item && 'ruling-item', sign === '◦' && 'inner'].filter(Boolean).join(' ')}>
            {item ? <><span>{sign}</span><span>{body}</span></> : body}
          </p>
        )
      })}
      {r.rules.length > 0 && (
        <p className="ruling-rules">
          {t(links.lang, 'rulings.relevant')}
          {r.rules.map((id) => to.known({ doc: 'core', id }) ? <RuleRef key={id} to={{ doc: 'core', id }} links={links} /> : <span key={id}>{id}</span>)}
        </p>
      )}
    </>
  )
}

/** Where an answer comes from: a link to the article, its day and a quiet word when newer rules exist. */
export function RulingSourceLine({ lang, source, link, old, openLink }: { lang: Lang; source: RulingSource; link: string; old: boolean; openLink: (url: string) => void }) {
  const day = new Date(`${source.at}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  return (
    <p className="ruling-source">
      <button type="button" className="link-btn" title={t(lang, 'rulings.original')} onClick={() => openLink(`https://playriftbound.com${source.path}`)}>
        {link}<Icon name="external-link" size={12} />
      </button>
      <span>{day}{old && `. ${t(lang, 'rulings.old')}`}</span>
    </p>
  )
}

/** Card detail: Riot's FAQ answers about this card, then the rules that name it. */
export function CardRules({ lang, card, cards, rulings, rules, onRule, openLink }: {
  lang: Lang
  card: Card
  cards: Card[]
  rulings: RulingsFile | null
  rules: RulesFile | null
  /** opens Da Rules at a rule */
  onRule: (to: RulesTarget) => void
  openLink: (url: string) => void
}) {
  const found = useMemo(() => cardRulings(card, cards, rulings, rules), [card, cards, rulings, rules])
  const known = useMemo(() => knownRules(rules), [rules])
  const [open, setOpen] = useState<string[]>([])
  const count = found.faq.length + found.rules.length
  if (!count) return null
  const links = { lang, known, onRule }
  const toggle = (id: string) => ({ open: open.includes(id), onToggle: () => setOpen((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id])) })
  return (
    <section className="card-rulings" aria-label={t(lang, 'rulings.title')}>
      <h3>{t(lang, 'rulings.title')} <span>{count}</span></h3>
      {found.faq.map((r) => {
        const source = rulings!.sources[r.src]
        return (
          <RulingRow key={r.id} {...toggle(r.id)} title={<RulesText text={r.q} />}>
            <RulingAnswer r={r} source={source} rules={rules} links={links} />
            <RulingSourceLine lang={lang} source={source} link={source.title} old={r.src > 0 || (!!rules && !isCurrent(source, rules))} openLink={openLink} />
          </RulingRow>
        )
      })}
      {found.rules.map(({ doc, rule }) => {
        const [first, ...rest] = rule.t.split('\n')
        const id = `${doc}-${rule.n}`
        return (
          <RulingRow key={id} {...toggle(id)} title={<><b>{doc === 'core' ? 'Core Rules' : 'Tournament Rules'} {rule.n}</b> <RuleWords rule={rule} text={first} /></>}>
            {rest.map((p, i) => <p key={i}><RuleWords rule={rule} text={p} words={(s) => linkedText(s, doc, links)} /></p>)}
            <p><button type="button" className="link-btn" onClick={() => onRule({ doc, id: rule.n })}>{t(lang, 'rulings.show')}</button></p>
          </RulingRow>
        )
      })}
    </section>
  )
}
