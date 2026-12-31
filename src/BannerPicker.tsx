import { useEffect, useMemo, useState } from 'react'
import { cardThumb } from './cardImages'
import { displayCardName, printScore } from './deckHelpers'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { cardMatchesQuery } from './search'
import { SearchInput } from './SearchInput'
import type { Card } from './types'

const KINDS = ['all', 'owned', 'over', 'signed'] as const

/** Which Legend the banner of the home page wears: any print there is, or by itself the one played last. */
export function BannerPicker({ lang, cards, owned, picked, onPick, onClose }: {
  lang: Lang
  cards: Card[]
  owned: (id: string) => boolean
  /** the picked print, null while the banner follows the matches */
  picked: string | null
  onPick: (id: string | null) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<(typeof KINDS)[number]>('all')

  // By name, the ordinary print first: whoever looks for a Legend finds all its art side by side.
  const legends = useMemo(() => cards.filter((c) => c.types.includes('Legend')).map((c) => ({ c, name: displayCardName(c), score: printScore(c) }))
    .sort((a, b) => a.name.localeCompare(b.name) || b.score - a.score).map((x) => x.c), [cards])
  const shown = legends.filter((c) => (kind === 'all' || (kind === 'owned' ? owned(c.id) : kind === 'signed' ? !!c.signed : !!c.overnumbered && !c.signed)) && cardMatchesQuery(c, q))

  useEffect(() => {
    // Nothing opens on top of this window, but it opens on top of the setup, which leaves the key to it.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // The window opens where the banner is now.
  useEffect(() => { document.querySelector('.ban-card.on')?.scrollIntoView({ block: 'center' }) }, [])

  const pick = (id: string | null) => { onPick(id); onClose() }
  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="ban-title" onClick={onClose}>
      <div className="panel ban-box" onClick={(e) => e.stopPropagation()}>
        <div className="mu-head">
          <h2 id="ban-title" className="grow">{t(lang, 'banner.title')}</h2>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </div>
        <div className="ban-tools">
          <SearchInput lang={lang} value={q} autoFocus placeholder={t(lang, 'banner.search')} aria-label={t(lang, 'banner.search')} onChange={setQ} />
          <div className="hand-seg" role="group">
            {KINDS.map((k) => (
              <button key={k} type="button" className={kind === k ? 'active' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{t(lang, k === 'over' ? 'filter.overnumbered' : k === 'signed' ? 'filter.signed' : `banner.${k}`)}</button>
            ))}
          </div>
          <button type="button" className={`chip${picked ? '' : ' active'}`} aria-pressed={!picked} onClick={() => pick(null)}>{t(lang, 'banner.auto')}</button>
        </div>
        {shown.length === 0 && <p className="empty">{t(lang, 'banner.none')}</p>}
        <div className="ban-grid">
          {shown.map((c) => (
            <button key={c.id} type="button" className={`ban-card${c.id === picked ? ' on' : ''}`} aria-pressed={c.id === picked} title={displayCardName(c)} onClick={() => pick(c.id)}>
              <img src={cardThumb(c)} alt="" loading="lazy" decoding="async" />
              <b>{c.name}</b>
              <small>{c.code}</small>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
