import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { COST_MAX, passesFilter, RARITIES, type CardFilter } from './cardFilter'
import { cardWord, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { KEYWORD_IDS, type KeywordId } from './keywords'
import { Count } from './motion'
import { publicAsset } from './RulesText'
import type { Card } from './types'

export const DOMAIN_ICON: Record<string, string> = Object.fromEntries(
  ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'].map((d) => [d, publicAsset(`domains/${d.toLowerCase()}.svg`)]),
)

/** Adds an entry to a list of ticked ones, or takes it out again. */
const toggled = <T,>(list: T[], x: T) => (list.includes(x) ? list.filter((y) => y !== x) : [...list, x])

/** `n`: how many cards there are with it, next to everything else that is picked. */
type Option = { id: string; label: string; n: number; slug?: string }

/** A filter with entries to tick. Its button is amber while one is, so a hidden filter is never missed. `options` is only
 *  asked while the menu is open, because it counts cards. */
function FilterMenu({ label, ticked, onTick, options, wide }: { label: string; ticked: string[]; onTick: (id: string) => void; options: () => Option[]; wide?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  // Where the panel or the window ends, the menu moves to the left as far as it has to.
  useLayoutEffect(() => {
    if (!open) return
    const end = box.current!.closest('.panel')?.getBoundingClientRect().right ?? innerWidth
    menu.current!.style.left = `${Math.min(0, end - 12 - box.current!.getBoundingClientRect().left - menu.current!.offsetWidth)}px`
  }, [open])
  useEffect(() => {
    if (!open) return
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', press)
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('pointerdown', press); document.removeEventListener('keydown', key) }
  }, [open])
  return (
    <div className={`lang-menu${open ? ' open' : ''}`} ref={box}>
      <button
        type="button"
        className={`lang-trigger${open ? ' open' : ''}${ticked.length ? ' filtered' : ''}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        {label}{ticked.length > 0 ? <b>{ticked.length}</b> : <Icon name="chevron-down" size={12} className="lang-caret" />}
      </button>
      {open && (
        <div ref={menu} className={`lang-dropdown filter-menu${wide ? ' wide' : ''}`} role="menu" aria-label={label}>
          {options().map((o) => {
            const on = ticked.includes(o.id)
            return (
              <button
                key={o.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                disabled={!on && !o.n}
                className={`lang-option${o.slug ? ` rarity-option ${o.slug}` : ''}${on ? ' active' : ''}`}
                onClick={() => onTick(o.id)}
              >
                <input type="checkbox" className="lang-check" checked={on} readOnly tabIndex={-1} />
                {o.slug && <span className="rarity-dot" aria-hidden="true" />}
                <span className="rarity-label">{o.label}</span>
                {o.n > 0 && <small>{o.n}</small>}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

/** The row of filters over the catalogue, a set and the search of the wishlist. `cards` are those of the view before the
 *  row filters them, `children` the view's own chips. */
export function CardFilters({ lang, value, onChange, cards, keywords, costs, children }: {
  lang: Lang
  value: CardFilter
  onChange: (next: CardFilter) => void
  cards: Card[]
  keywords: Map<string, KeywordId[]>
  costs?: boolean
  children?: ReactNode
}) {
  const rarities = () => {
    const rest = cards.filter((c) => passesFilter(c, { ...value, rarities: [] }, keywords.get(c.id)))
    return RARITIES.map((r) => ({ id: r.id, label: r.id, slug: r.slug, n: rest.filter(r.has).length }))
  }
  const words = () => {
    const count = new Map<KeywordId, number>()
    for (const c of cards) if (passesFilter(c, value, keywords.get(c.id))) for (const k of keywords.get(c.id) ?? []) count.set(k, (count.get(k) ?? 0) + 1)
    const known = new Set([...keywords.values()].flat())
    return KEYWORD_IDS.filter((k) => known.has(k)).map((k) => ({ id: k, label: t(lang, `kw.${k}.name`), n: count.get(k) ?? 0 }))
  }
  return (
    <>
      <FilterMenu label={t(lang, 'filter.rarity')} ticked={value.rarities} onTick={(id) => onChange({ ...value, rarities: toggled(value.rarities, id) })} options={rarities} />
      <FilterMenu label={t(lang, 'filter.ability')} ticked={value.keywords} onTick={(id) => onChange({ ...value, keywords: toggled(value.keywords, id as KeywordId) })} options={words} wide />
      {children}
      <div className="domain-row" role="group" aria-label={t(lang, 'collection.domainFilter')}>
        {Object.entries(DOMAIN_ICON).map(([d, icon]) => {
          const on = value.domains.includes(d)
          return (
            <button
              key={d}
              type="button"
              className={`domain-btn${on ? ' active' : ''}`}
              title={t(lang, on ? 'collection.domainClear' : 'collection.domainTitle', { domain: d })}
              aria-pressed={on}
              onClick={() => onChange({ ...value, domains: toggled(value.domains, d) })}
            >
              <img src={icon} alt={d} draggable={false} />
            </button>
          )
        })}
      </div>
      {costs && (
        <div className="domain-row cost-row" role="group" aria-label={t(lang, 'filter.cost')} title={t(lang, 'filter.costHint')}>
          {Array.from({ length: COST_MAX + 1 }, (_, n) => {
            const on = value.costs.includes(n)
            const label = n === COST_MAX ? `${n}+` : String(n)
            return (
              <button
                key={n}
                type="button"
                className={`cost-btn${on ? ' active' : ''}`}
                aria-pressed={on}
                aria-label={t(lang, 'filter.costOne', { n: label })}
                onClick={() => onChange({ ...value, costs: toggled(value.costs, n) })}
              >{label}</button>
            )
          })}
        </div>
      )}
    </>
  )
}

/** Beside the search field, as soon as anything is searched or filtered: how many cards are left. A click takes every
 *  filter off. */
export function FilterHits({ lang, n, on, reset }: { lang: Lang; n: number; on: boolean; reset: () => void }) {
  return (
    <button type="button" className={`filter-hits${on ? '' : ' off'}`} inert={!on} title={t(lang, 'filter.reset')} aria-label={t(lang, 'filter.reset')} onClick={reset}>
      <span><Count n={n} /> {cardWord(lang, n)}</span><Icon name="x" size={12} />
    </button>
  )
}

/** In place of a list nothing fits into: why, and the way out. That is taking the filters off (`reset`), or looking
 *  beyond the own cards (`all`). */
export function NoHits({ lang, text, reset, all }: { lang: Lang; text: string; reset?: () => void; all?: () => void }) {
  return (
    <div className="empty">
      <Icon name="card-missing" size={30} />
      <p>{text}</p>
      {reset && <button type="button" className="btn small" onClick={reset}><Icon name="x" />{t(lang, 'filter.reset')}</button>}
      {all && <button type="button" className="btn small" onClick={all}><Icon name="search" />{t(lang, 'sales.searchAll')}</button>}
    </div>
  )
}
