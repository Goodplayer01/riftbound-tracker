import { useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { cardThumb } from './cardImages'
import { RulingAnswer } from './CardRules'
import { displayCardName } from './deckHelpers'
import { Icon, type IconName } from './Icon'
import { t, type Lang } from './i18n'
import { Thumb } from './MatchupView'
import { ruleWithParts, spotIndex, spotSearch, type SpotAction, type SpotHit, type SpotSet } from './quickSearch'
import type { Rule, RulesFile } from './rules'
import { RulesText } from './RulesText'
import { appSymbols, type RulesTarget, type RulingsFile } from './rulings'
import { SetEmblem } from './SetEmblem'
import type { Card, Deck } from './types'

/** What was opened from here, newest first (keys of hits), for this session only. */
let recent: string[] = []
const RECENT = 5

const variant = (c: Card) => (c.signed ? 'Signed' : c.overnumbered ? 'Overnumbered' : c.altArt ? 'Alt Art' : '')
const cardLine = (c: Card) => [c.types.join('/'), c.code, c.setName || c.set, variant(c)].filter(Boolean).join(' · ')
const sign = (name: IconName) => <span className="spot-sign"><Icon name={name} /></span>

/** A rule with its examples set apart like in Da Rules. The ones that explain the shorthand ("[R]") show it as text. */
function RuleParagraphs({ rule }: { rule: Rule }) {
  const plain = /shorthand/i.test(rule.t)
  return (plain ? rule.t : appSymbols(rule.t)).split('\n').map((p, i) => (
    <p key={i} className={/^Example\b/.test(p) ? 'rule-example' : undefined}>
      {i === 0 && <span className="rule-num">{rule.n}</span>} {plain ? p : <RulesText text={p} />}
    </p>
  ))
}

/**
 * Search window over the whole app, opened with Ctrl+K or from the sidebar. The field keeps the focus all the time: the
 * arrows walk the list, and no key reaches the window underneath.
 */
export function Spotlight({ lang, cards, owned, decks, legendOf, sets, actions, rules, rulings, info, onCard, onDeck, onSet, onRule, onClose }: {
  lang: Lang
  cards: Card[]
  owned: (c: Card) => number
  decks: Deck[]
  legendOf: (d: Deck) => Card | undefined
  sets: SpotSet[]
  actions: SpotAction[]
  rules: RulesFile | null
  rulings: RulingsFile | null
  /** what the preview shows about a card: prices, copies, decks */
  info: (c: Card) => ReactNode
  onCard: (c: Card) => void
  onDeck: (id: string) => void
  onSet: (id: string) => void
  onRule: (to: RulesTarget) => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const field = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const mouse = useRef('')
  const chosen = useRef(false)

  const index = useMemo(
    () => spotIndex({ cards, owned: (c) => owned(c) > 0, decks, legendOf, sets, actions, rules, rulings }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the functions and the actions are new with every render of the app
    [cards, decks, sets, rules, rulings, lang],
  )
  const groups = useMemo(() => spotSearch(index, query, recent), [index, query])
  const hits = groups.flatMap((g) => g.hits)
  const at = Math.min(active, hits.length - 1)
  const hit: SpotHit | undefined = hits[at]

  useLayoutEffect(() => {
    const before = document.activeElement
    field.current?.focus()
    // Closed without a choice, the focus goes back. After one it would type into a field behind what just opened.
    return () => { if (!chosen.current && before instanceof HTMLElement) before.focus({ preventScroll: true }) }
  }, [])

  function open(h: SpotHit) {
    recent = [h.key, ...recent.filter((k) => k !== h.key)].slice(0, RECENT)
    chosen.current = true
    onClose()
    if (h.kind === 'card') onCard(h.card)
    else if (h.kind === 'deck') onDeck(h.deck.id)
    else if (h.kind === 'set') onSet(h.set.id)
    else if (h.kind === 'action') actions.find((a) => a.id === h.action.id)?.run()
    else if (h.kind === 'rule') onRule({ doc: h.doc.id as RulesTarget['doc'], id: h.rule.n })
    else onRule({ doc: 'faq', id: h.item.id })
  }

  function onKeyDown(e: KeyboardEvent) {
    // Ctrl+K gets through all the same: App.tsx listens to it in the capture phase.
    e.stopPropagation()
    if (e.nativeEvent.isComposing) return
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    if (step && hits.length) {
      const next = (at + step + hits.length) % hits.length
      setActive(next)
      document.getElementById(`spot-${next}`)?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Enter') {
      // Not with a key still held from opening this window.
      if (hit && !e.repeat) open(hit)
    } else if (e.key === 'Escape') onClose()
    else if (!step && e.key !== 'Tab') return
    e.preventDefault()
  }

  /** The mouse selects by moving. While it lies still the browser reports it too, when the list changes under it. */
  function onMouseMove(e: MouseEvent) {
    const here = `${e.clientX} ${e.clientY}`
    const row = (e.target as Element).closest<HTMLElement>('.spot-row')
    if (row && mouse.current && mouse.current !== here) setActive(Number(row.dataset.i))
    mouse.current = here
  }

  function row(h: SpotHit) {
    const i = hits.indexOf(h)
    const [pic, name, line, end]: [ReactNode, ReactNode, string?, string?] =
      h.kind === 'card' ? [<Thumb c={h.card} />, displayCardName(h.card), cardLine(h.card), h.prints.length > 1 ? t(lang, 'spot.prints', { n: h.prints.length }) : '']
      : h.kind === 'deck' ? [h.legend ? <Thumb c={h.legend} /> : sign('deck'), h.deck.name, h.legend && displayCardName(h.legend)]
      : h.kind === 'set' ? [<SetEmblem setId={h.set.id} />, h.set.name, h.set.id, `${h.set.owned} / ${h.set.total}`]
      : h.kind === 'action' ? [sign(h.action.icon), h.action.label]
      : h.kind === 'rule' ? [sign('book-open'), <><span className="spot-num">{h.rule.n}</span> {h.rule.t}</>, h.doc.title]
      : [sign('book-open'), <RulesText text={h.item.q} />, rulings?.sources[h.item.src]?.title]
    return (
      <div key={h.key} id={`spot-${i}`} role="option" aria-selected={i === at} className={`spot-row${i === at ? ' on' : ''}`} data-i={i} onClick={() => open(h)}>
        <span className="spot-pic">{pic}</span>
        <span className="mu-row-name"><b>{name}</b>{line && <small>{line}</small>}</span>
        {end && <small>{end}</small>}
      </div>
    )
  }

  function preview(h: SpotHit) {
    if (h.kind === 'card' || h.kind === 'deck') {
      const card = h.kind === 'card' ? h.card : h.legend
      return (
        <>
          <div className="spot-art">
            {card?.image ? <img src={cardThumb(card)} alt="" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} /> : <Icon name="deck" size={44} />}
          </div>
          <h3>{h.kind === 'card' ? displayCardName(h.card) : h.deck.name}</h3>
          {card && <p className="sub">{h.kind === 'card' ? cardLine(card) : displayCardName(card)}</p>}
          {h.kind === 'card' ? info(h.card) : <p className="sub">{t(lang, 'ds.cards')}: {h.deck.cards.reduce((n, c) => n + c.qty, 0)}</p>}
        </>
      )
    }
    if (h.kind === 'set') {
      return (
        <>
          <div className="spot-art"><SetEmblem setId={h.set.id} /></div>
          <h3>{h.set.name}</h3>
          <p className="sub">{h.set.owned} / {h.set.total} ({h.set.pct}%)</p>
          <div className="binder-bar"><span style={{ width: `${h.set.pct}%` }} /></div>
        </>
      )
    }
    if (h.kind === 'action') return <div className="spot-action"><Icon name={h.action.icon} size={44} /><h3>{h.action.label}</h3></div>
    if (h.kind === 'faq') {
      const src = rulings?.sources[h.item.src]
      return (
        <div className="rule-text">
          <p className="sub">{src && `${src.title} · ${new Date(`${src.at}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB')}`}</p>
          <h3><RulesText text={h.item.q} /></h3>
          {src && <RulingAnswer r={h.item} source={src} rules={rules} links={{ lang, known: () => false, onRule }} />}
        </div>
      )
    }
    const { head, parts } = ruleWithParts(h.doc, h.rule)
    return (
      <div className="rule-text">
        <p className="sub">{h.doc.title}</p>
        {head && <h3>{head.n} {head.t}</h3>}
        {parts.map((r) => <RuleParagraphs key={r.n} rule={r} />)}
      </div>
    )
  }

  return (
    <div
      className="card-lightbox spot"
      role="dialog"
      aria-modal="true"
      aria-label={t(lang, 'spot.open')}
      onKeyDown={onKeyDown}
      onMouseMove={onMouseMove}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
        if (e.target !== field.current) e.preventDefault()
      }}
    >
      <div className="panel spot-box">
        <div className="spot-field">
          <Icon name="search" size={20} />
          <input
            ref={field}
            role="combobox"
            aria-expanded={hits.length > 0}
            aria-controls="spot-list"
            aria-autocomplete="list"
            aria-activedescendant={hit && `spot-${at}`}
            aria-label={t(lang, 'spot.open')}
            placeholder={t(lang, 'spot.placeholder')}
            spellCheck={false}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setActive(0); if (list.current) list.current.scrollTop = 0 }}
          />
          <button type="button" tabIndex={-1} aria-label={t(lang, 'decks.shareClose')} onClick={onClose}><kbd>Esc</kbd></button>
        </div>
        <div ref={list} className="spot-list">
          <div id="spot-list" role="listbox" aria-label={t(lang, 'spot.open')}>
            {groups.map((g) => (
              <div key={g.id} role="group" aria-labelledby={`spot-${g.id}`}>
                <div id={`spot-${g.id}`} className="spot-head">{t(lang, `spot.${g.id}`)}</div>
                {g.hits.map(row)}
              </div>
            ))}
          </div>
          <div role="status">{!hits.length && <p className="empty">{t(lang, 'sales.noHits', { q: query.trim() })}</p>}</div>
        </div>
        <div className="spot-preview" key={hit?.key}>{hit && preview(hit)}</div>
      </div>
    </div>
  )
}
