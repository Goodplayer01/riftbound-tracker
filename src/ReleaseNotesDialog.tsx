import { useEffect } from 'react'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { RELEASES_URL, RELEASE_NOTES } from './releaseNotes'

/** Riot asks apps on its API to show this statement (Legal Jibber Jabber, section 6), in English. */
const LEGAL = "Deakrix Riftbound Tracker isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, Riftbound and all associated properties are trademarks or registered trademarks of Riot Games, Inc."

/** What changed per version, opened from the bottom of the sidebar. */
export function ReleaseNotes({ lang, version, onClose, openLink }: { lang: Lang; version: string; onClose: () => void; openLink: (url: string) => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.leaving)').length <= 1) onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="release-notes-title" onClick={onClose}>
      <div className="panel confirm-box release-notes" onClick={(e) => e.stopPropagation()}>
        <h2 id="release-notes-title">{t(lang, 'notes.title')}</h2>
        <div className="release-notes-list" tabIndex={0} role="region" aria-labelledby="release-notes-title">
          {RELEASE_NOTES.map((r) => (
            <section key={r.version}>
              <h3>
                {t(lang, 'notes.version', { v: r.version })}
                {r.version === version && <span className="pill">{t(lang, 'notes.current')}</span>}
                <small>{new Date(`${r.date}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</small>
              </h3>
              <ul>{r[lang].map((line) => <li key={line}>{line}</li>)}</ul>
            </section>
          ))}
        </div>
        <p className="sub" lang="en">{LEGAL}</p>
        <div className="confirm-actions">
          <button type="button" className="btn small ghost" onClick={() => openLink(RELEASES_URL)}><Icon name="external-link" />{t(lang, 'notes.older')}</button>
          <button type="button" className="btn small" autoFocus onClick={onClose}><Icon name="x" />{t(lang, 'decks.exportClose')}</button>
        </div>
      </div>
    </div>
  )
}
