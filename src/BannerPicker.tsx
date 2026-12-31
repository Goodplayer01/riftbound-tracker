import { useEffect, useMemo, useState } from 'react'
import { faceStyle, PLAIN } from './bannerArt'
import { cardThumb } from './cardImages'
import { cardKey, displayCardName, printScore } from './deckHelpers'
import { Glide } from './Glide'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { cardMatchesQuery } from './search'
import { SearchInput } from './SearchInput'
import type { Card } from './types'

/** Which Legend the banner of the home page wears: every one with its ordinary print and the overnumbered artwork beside
 *  it, each as the banner would show it; or by itself the one played last. */
export function BannerPicker({ lang, prints, picked, onPick, onClose }: {
  lang: Lang
  /** the prints on offer (`bannerPrints`) */
  prints: Card[]
  /** the picked one, null while the banner follows the matches */
  picked: string | null
  onPick: (id: string | null) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const legends = useMemo(() => {
    const m = new Map<string, Card[]>()
    for (const c of prints) m.set(cardKey(c), [...(m.get(cardKey(c)) ?? []), c])
    return [...m.values()].map((l) => l.sort((a, b) => printScore(b) - printScore(a)))
      .sort((a, b) => displayCardName(a[0]).localeCompare(displayCardName(b[0])))
  }, [prints])
  const shown = legends.filter((l) => l.some((c) => cardMatchesQuery(c, q)))

  useEffect(() => {
    // Nothing opens on top of this window, but it opens on top of the setup, which leaves the key to it.
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  // The window opens where the banner is now.
  useEffect(() => { document.querySelector('.ban-art.on')?.scrollIntoView({ block: 'center' }) }, [])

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
          <button type="button" className={`chip${picked ? '' : ' active'}`} aria-pressed={!picked} onClick={() => pick(null)}>{t(lang, 'banner.auto')}</button>
        </div>
        {shown.length === 0 && <p className="empty">{t(lang, 'banner.none')}</p>}
        <Glide className="ban-grid">
          {shown.map((l) => (
            <div key={l[0].id} className="ban-legend" role="group" aria-label={displayCardName(l[0])}>
              <h3>{l[0].name}<small>{l[0].subtitle}</small></h3>
              {l.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  className={`ban-art${c.id === picked ? ' on' : ''}`}
                  aria-pressed={c.id === picked}
                  aria-label={c.overnumbered ? t(lang, 'filter.overnumbered') : c.code}
                  title={c.overnumbered ? t(lang, 'filter.overnumbered') : undefined}
                  style={{ backgroundImage: `url("${cardThumb(c)}")`, ...faceStyle(c.id, .28, PLAIN) }}
                  onClick={() => pick(c.id)}
                />
              ))}
            </div>
          ))}
        </Glide>
      </div>
    </div>
  )
}
