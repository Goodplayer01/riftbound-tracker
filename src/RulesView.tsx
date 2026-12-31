import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { linkedText, RuleWords, RulingAnswer, RulingRow, RulingSourceLine, type RuleLinks } from './CardRules'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { hasWords, searchRules, searchWords, type RulesFile } from './rules'
import { RulesText } from './RulesText'
import { cardNames, cardsIn, isCurrent, knownRules, rulingSubject, type RulesTarget, type RulingsFile } from './rulings'
import { SearchInput } from './SearchInput'
import type { Card } from './types'

/** Search results shown at most; the full list has no limit. */
const MAX_HITS = 400

/** Where the user was before a jump: a row at its height on screen, or the card whose detail led here. */
type Place = { docId: string; query: string; row: string; top: number } | { card: Card }

/** Rows off screen only have a guessed height (content-visibility), so a place is taken again once they are drawn. */
function settle(scroll: () => void, times = 4) {
  scroll()
  if (times > 1) requestAnimationFrame(() => settle(scroll, times - 1))
}

/** "Da Rules": the official Core and Tournament Rules and Riot's rules FAQ, with one search. */
export function RulesView({ lang, file, failed, rulings, rulingsFailed, target, onTargetDone, onOpenCard, cards, openLink }: {
  lang: Lang
  /** null while loading */
  file: RulesFile | null
  failed: boolean
  /** null while loading */
  rulings: RulingsFile | null
  rulingsFailed: boolean
  /** where a link from the card detail or the search leads; `onTargetDone` once the page is there */
  target: RulesTarget | null
  onTargetDone: () => void
  cards: Card[]
  onOpenCard: (c: Card) => void
  openLink: (url: string) => void
}) {
  const [docId, setDocId] = useState<string>(target?.doc ?? 'core')
  const [query, setQuery] = useState('')
  /** The row to go to once its list is on screen: centred and lit up, or at the height it had before. */
  const [goal, setGoal] = useState<{ row: string; top?: number } | null>(null)
  const [trail, setTrail] = useState<Place[]>([])
  /** Questions the user opened or closed, per search: they start closed in the full list and open among the hits. */
  const [flipped, setFlipped] = useState<string[]>([])
  const page = useRef<HTMLDivElement>(null)
  const sticky = useRef<HTMLDivElement>(null)
  const q = useDeferredValue(query)

  const faq = docId === 'faq'
  const doc = faq ? undefined : file?.docs.find((d) => d.id === docId) ?? file?.docs[0]
  const words = useMemo(() => searchWords(q), [q])
  const searching = words.length > 0
  const hits = useMemo(() => (doc ? searchRules(doc.rules, q) : []), [doc, q])
  const questions = useMemo(() => (faq && rulings ? rulings.items.filter((r) => hasWords([r.topic, r.q, ...r.a, ...r.rules].join('\n'), words)) : []), [faq, rulings, words])
  const found = faq ? questions.length : hits.length
  const names = useMemo(() => cardNames(cards), [cards])
  const known = useMemo(() => knownRules(file), [file])
  const mark = useMemo(() => {
    if (!words.length) return (s: string): ReactNode => s
    // The words have no apostrophes, the texts have both kinds.
    const re = new RegExp(`(${words.map((w) => [...w].map((ch) => ch.replace(/[.*+?^${}()|[\]\\]/, '\\$&')).join("['’‘`´]?")).join('|')})`, 'gi')
    return (s: string): ReactNode => s.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : part))
  }, [words])

  const scroller = () => page.current?.closest('main')

  /** `from`: the row the user is reading, else the first one below the search bar. */
  function here(from?: Element | null): Place[] {
    const edge = sticky.current?.getBoundingClientRect().bottom ?? 0
    const row = from ?? [...page.current?.querySelectorAll('[id^="rule-"]') ?? []].find((el) => el.getBoundingClientRect().bottom > edge)
    return row ? [{ docId, query, row: row.id, top: row.getBoundingClientRect().top }] : []
  }

  function go(to: RulesTarget) {
    setDocId(to.doc)
    setQuery('')
    if (to.doc === 'faq') setFlipped((l) => (l.includes(`?${to.id}`) ? l : [...l, `?${to.id}`]))
    setGoal({ row: `rule-${to.doc}-${to.id}` })
  }

  function goBack() {
    const last = trail[trail.length - 1]
    setTrail(trail.slice(0, -1))
    if ('card' in last) return onOpenCard(last.card)
    setDocId(last.docId)
    setQuery(last.query)
    setGoal(last)
  }

  // A link from outside, once its document is loaded. A page that was open before gets its way back too.
  const wasOpen = useRef(false)
  useEffect(() => {
    if (!target || !(target.doc === 'faq' ? rulings || rulingsFailed : file || failed)) return
    const before = wasOpen.current ? here() : []
    setTrail((l) => [...l, ...before, ...(target.card ? [{ card: target.card }] : [])])
    go(target)
    onTargetDone()
  }, [target, file, failed, rulings, rulingsFailed])
  useEffect(() => { wasOpen.current = true }, [])

  useEffect(() => {
    // Not before the list of the right document and search is drawn.
    if (!goal || q !== query) return
    setGoal(null)
    const el = document.getElementById(goal.row)
    if (!el) return
    el.querySelector<HTMLElement>('button, summary')?.focus({ preventScroll: true })
    const { top } = goal
    if (top != null) return settle(() => { scroller()!.scrollTop += el.getBoundingClientRect().top - top })
    // Centred it stays clear of the search bar; a rule longer than the window starts below it.
    settle(() => el.scrollIntoView({ block: el.offsetHeight > innerHeight / 2 ? 'start' : 'center' }))
    el.classList.add('flash')
    window.setTimeout(() => el.classList.remove('flash'), 1600)
  }, [goal, q, query])

  // The rows keep the same links while the user types, so the long list is not drawn again with every key.
  const jump = useRef<RuleLinks['onRule']>(() => {})
  jump.current = (to, from) => {
    setTrail([...trail, ...here(from.closest('[id^="rule-"]'))])
    go(to)
  }
  const links = useMemo<RuleLinks>(() => ({ lang, known, onRule: (to, from) => jump.current(to, from) }), [lang, known])

  const ruleRows = useMemo(() => doc && (searching ? hits.slice(0, MAX_HITS) : hits).map((r) => (
    <div
      key={r.n}
      id={`rule-${doc.id}-${r.n}`}
      className={`rule-row${r.h ? ' rule-head' : ''}`}
      style={{ paddingLeft: `${Math.min(r.n.split('.').length - 1, 4) * 18}px` }}
    >
      <button
        type="button"
        className="rule-num"
        title={searching ? t(lang, 'rules.context') : undefined}
        onClick={(e) => { if (searching) links.onRule({ doc: doc.id as RulesTarget['doc'], id: r.n }, e.currentTarget) }}
      >{r.n}</button>
      <div className="rule-text">
        {r.t.split('\n').map((p, i) => (
          <p key={i} className={/^Example\b/.test(p) ? 'rule-example' : undefined}><RuleWords rule={r} text={p} words={(s) => linkedText(s, doc.id as 'core' | 'tournament', links, mark)} /></p>
        ))}
      </div>
    </div>
  )), [doc, hits, searching, mark, links, lang])

  const faqRows = useMemo(() => faq && rulings?.sources.map((source, src) => {
    const list = questions.filter((r) => r.src === src)
    return list.length > 0 && (
      <section key={source.path} className="faq-article">
        <h3>{source.title}</h3>
        <RulingSourceLine lang={lang} source={source} link={t(lang, 'rulings.original')} old={src > 0 || (!!file && !isCurrent(source, file))} openLink={openLink} />
        {list.map((r, i) => {
          const key = `${q}?${r.id}`
          const open = flipped.includes(key) !== searching
          const named = open ? [...new Set(cardsIn(rulingSubject(r), names).values())] : []
          return (
            <Fragment key={r.id}>
              {r.topic && r.topic !== list[i - 1]?.topic && <h4><RulesText text={r.topic} words={mark} /></h4>}
              <RulingRow
                id={`rule-faq-${r.id}`}
                title={<RulesText text={r.q} words={mark} />}
                open={open}
                onToggle={() => setFlipped((l) => (l.includes(key) ? l.filter((x) => x !== key) : [...l, key]))}
              >
                <RulingAnswer r={r} source={source} rules={file} links={links} mark={mark} />
                {named.length > 0 && (
                  <div className="ruling-cards" role="group" aria-label={t(lang, 'rulings.cards')}>
                    {named.map((c) => <button key={c.id} type="button" className="pill" onClick={() => onOpenCard(c)}>{displayCardName(c)}</button>)}
                  </div>
                )}
              </RulingRow>
            </Fragment>
          )
        })}
      </section>
    )
  }), [faq, rulings, questions, flipped, q, searching, mark, links, lang, file, names, onOpenCard, openLink])

  const last = trail[trail.length - 1]
  return (
    <div className="rules-page" ref={page}>
      <div className="toolbar">
        <div className="grow">
          <h2 className="section-title">{t(lang, 'tab.rules')}</h2>
          <p className="help" style={{ margin: 0 }}>{t(lang, 'rules.help')}</p>
        </div>
      </div>
      {!file ? (
        <div className="panel empty">{t(lang, failed ? 'rules.failed' : 'rules.loading')}</div>
      ) : (
        <>
          {/* Stays on top while scrolling, so the search is always one click away. */}
          <div className="rules-sticky" ref={sticky}>
          <div className="toolbar rules-toolbar">
            {last && (
              <button type="button" className="btn ghost small rules-back" onClick={goBack}>
                <Icon name="arrow-left" />{'card' in last ? t(lang, 'rulings.backTo', { name: displayCardName(last.card) }) : t(lang, 'collection.back')}
              </button>
            )}
            <div className="stores-view-switch" role="tablist" style={{ margin: 0 }}>
              {[...file.docs, { id: 'faq', title: t(lang, 'rulings.faq') }].map((d) => {
                const on = faq ? d.id === 'faq' : d.id === doc?.id
                return (
                  <button
                    key={d.id}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    className={`chip${on ? ' active' : ''}`}
                    onClick={() => { setDocId(d.id); scroller()?.scrollTo(0, 0) }}
                  >{d.title}</button>
                )
              })}
            </div>
            <SearchInput
              lang={lang}
              wrapClassName="grow"
              value={query}
              onChange={(v) => { setQuery(v); scroller()?.scrollTo(0, 0) }}
              placeholder={t(lang, faq ? 'rulings.search' : 'rules.search')}
              autoFocus
            />
          </div>
          {(doc || rulings) && (
            <div className="rules-meta muted">
              {doc && <span>{t(lang, 'rules.updated', { date: doc.lastUpdated })} ·</span>}
              <span>{searching ? t(lang, 'rules.hits', { n: found }) : t(lang, faq ? 'rulings.count' : 'rules.count', { n: found })}</span>
              {doc && (
                <button type="button" className="link-btn" onClick={() => openLink(doc.url)}>
                  <Icon name="external-link" size={13} /> {t(lang, 'rules.pdf')}
                </button>
              )}
            </div>
          )}
          </div>
          {faq && !rulings ? (
            <div className="panel empty">{t(lang, rulingsFailed ? 'rulings.failed' : 'rulings.loading')}</div>
          ) : (
            <div key={doc?.id ?? 'faq'} className="panel rules-list">
              {ruleRows}
              {faqRows}
              {searching && found === 0 && <div className="empty">{t(lang, faq ? 'rulings.none' : 'rules.none')}</div>}
              {searching && doc && found > MAX_HITS && <div className="empty">{t(lang, 'rules.more', { n: found - MAX_HITS })}</div>}
            </div>
          )}
        </>
      )}
    </div>
  )
}
