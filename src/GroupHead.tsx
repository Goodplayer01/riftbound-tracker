import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { GROUP_NAME_MAX, type DeckGroup } from './deckGroups'
import { t, type Lang } from './i18n'
import { Icon } from './Icon'

/** What you can take hold of: the knurled strip at the left edge of a row that can be sorted by hand. */
export function Grip({ title, onGrab }: { title: string; onGrab: (e: ReactPointerEvent<HTMLElement>) => void }) {
  return (
    <span
      className="deck-drag"
      title={title}
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()
        onGrab(e)
      }}
    />
  )
}

/** Heading of one category in the deck list; the decks without one get the same line, which only names them. */
export function GroupHead({ lang, group, count, onToggle, onRename, onDelete, onGrab }: {
  lang: Lang
  group: DeckGroup | null
  count: number
  onToggle: () => void
  onRename: (name: string) => void
  onDelete: () => void
  onGrab: (e: ReactPointerEvent<HTMLElement>) => void
}) {
  // Typed text of its own, so an emptied name never reaches the list: leaving the field brings back the one from before.
  const [draft, setDraft] = useState<string | null>(null)
  const before = useRef('')
  const tally = <span className="deck-group-count">{count || t(lang, 'groups.empty')}</span>
  if (!group) return <div className="deck-group-head none" data-row="none"><span className="deck-group-name">{t(lang, 'groups.none')}</span>{tally}</div>
  return (
    <div
      className="deck-group-head"
      data-row={group.id}
      role="button"
      tabIndex={0}
      aria-expanded={!group.closed}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
        e.preventDefault()
        onToggle()
      }}
    >
      <Grip title={t(lang, 'groups.move')} onGrab={onGrab} />
      <span className="deck-acc-chevron" aria-hidden><Icon name="chevron-right" size={14} /></span>
      <input
        className="deck-group-name"
        value={draft ?? group.name}
        maxLength={GROUP_NAME_MAX}
        aria-label={t(lang, 'groups.rename')}
        title={t(lang, 'groups.rename')}
        onClick={(e) => e.stopPropagation()}
        onFocus={() => { before.current = group.name }}
        onChange={(e) => { setDraft(e.target.value); if (e.target.value.trim()) onRename(e.target.value) }}
        onBlur={() => { if (draft !== null) onRename(draft.trim() || before.current); setDraft(null) }}
        onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
      />
      {tally}
      <button
        type="button"
        className="btn small icon ghost wipe"
        title={t(lang, 'groups.delete')}
        aria-label={t(lang, 'groups.delete')}
        onClick={(e) => { e.stopPropagation(); onDelete() }}
      ><Icon name="trash" size={15} /></button>
    </div>
  )
}

/** Suggested until there are this many categories. */
const ENOUGH = 3

/** The menu under a deck's category button (`.deck-group-btn`, the open one is its anchor), over everything else so the
 *  scrolling list cannot cut it off. */
export function GroupMenu({ lang, groups, current, onPick, onCreate, onClose }: {
  lang: Lang
  groups: DeckGroup[]
  current: string | null
  onPick: (id: string | null) => void
  onCreate: (name: string) => void
  onClose: (outside?: boolean) => void
}) {
  const [name, setName] = useState('')
  const box = useRef<HTMLDivElement | null>(null)
  const close = useRef(onClose)
  close.current = onClose
  const show = useCallback((el: HTMLDivElement) => {
    box.current = el
    if (!el.matches(':popover-open')) el.showPopover()
    // While it fades out its button is no longer the anchor, so it is told where it is.
    return () => {
      const { left, top } = el.getBoundingClientRect()
      Object.assign(el.style, { inset: `${top}px auto auto ${left}px`, margin: 0 })
    }
  }, [])
  useEffect(() => {
    const press = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) close.current(true) }
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close.current() } }
    // The list scrolling away under the open menu closes it, the menu's own scrolling does not.
    const scroll = (e: Event) => { if (!box.current?.contains(e.target as Node)) close.current() }
    document.addEventListener('pointerdown', press, true)
    document.addEventListener('keydown', key, true)
    document.addEventListener('scroll', scroll, true)
    return () => {
      document.removeEventListener('pointerdown', press, true)
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('scroll', scroll, true)
    }
  }, [])
  const taken = new Set(groups.map((g) => g.name.trim().toLowerCase()))
  const ideas = groups.length < ENOUGH ? ['groups.ready', 'groups.testing', 'groups.ideas'].map((k) => t(lang, k)).filter((n) => !taken.has(n.toLowerCase())) : []
  const own = name.trim()
  const create = () => {
    if (!own) return
    const same = groups.find((g) => g.name.trim().toLowerCase() === own.toLowerCase())
    if (same) onPick(same.id)
    else onCreate(own)
  }
  return (
    <div ref={show} popover="manual" className="lang-dropdown deck-group-menu" role="menu" aria-label={t(lang, 'groups.title')} onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
      {groups.map((g) => (
        <button key={g.id} type="button" role="menuitemradio" aria-checked={g.id === current} className={`lang-option${g.id === current ? ' active' : ''}`} onClick={() => onPick(g.id)}>
          <Icon name={g.id === current ? 'check' : 'tag'} size={14} /><span>{g.name}</span>
        </button>
      ))}
      {ideas.map((n) => (
        <button key={n} type="button" role="menuitem" className="lang-option idea" onClick={() => onCreate(n)}>
          <Icon name="plus" size={14} /><span>{n}</span>
        </button>
      ))}
      <form className="deck-group-new" onSubmit={(e) => { e.preventDefault(); create() }}>
        <input className="field" value={name} maxLength={GROUP_NAME_MAX} placeholder={t(lang, 'groups.own')} aria-label={t(lang, 'groups.own')} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn small icon" disabled={!own} title={t(lang, 'groups.create')} aria-label={t(lang, 'groups.create')}><Icon name="plus" size={14} /></button>
      </form>
      {current && (
        <button type="button" role="menuitem" className="lang-option out" onClick={() => onPick(null)}>
          <Icon name="x" size={14} /><span>{t(lang, 'groups.none')}</span>
        </button>
      )}
    </div>
  )
}
