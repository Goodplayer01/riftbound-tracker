import { useState, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { cardThumb } from './cardImages'
import { BannerArt, type BannerLegend } from './HomeHero'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { parseRiotId, type OfficialPlayer } from './official'
import { Ring } from './RecordMarks'
import { publicAsset } from './RulesText'
import { SearchInput } from './SearchInput'
import { EntryWindow } from './windows'

/** Why it opened: `welcome` by itself at the first start, else to change the Riot ID or the home place. */
export type SetupAim = 'welcome' | 'id' | 'place'

const FORM = 'setup-form'

/** What the home page needs to know: the Riot ID, the home place and which Legend the banner wears. The banner on top
 *  fills while it is typed. The first start shows it over the whole window, later it is an ordinary window. */
export function HomeSetup({ lang, aim, fresh, riotId, place, legend, onLang, onBanner, onBackup, onDone, onClose }: {
  lang: Lang
  aim: SetupAim
  /** nothing entered in the app yet: somebody new, or a new PC with a backup to bring back */
  fresh: boolean
  riotId: string
  place: string
  legend: BannerLegend | null
  onLang: (l: Lang) => void
  onBanner: () => void
  onBackup: () => void
  onDone: (id: OfficialPlayer, place: string) => void
  onClose: () => void
}) {
  const [id, setId] = useState(riotId)
  const [home, setHome] = useState(place)
  const parsed = parseRiotId(id)
  const welcome = aim === 'welcome'
  /** Whoever only changes something needs no explanation. */
  const known = !!parseRiotId(riotId)
  const [name, tag] = id.split('#').map((s) => s.trim())

  const head: ReactNode = (
    <div className="hs-head">
      {welcome && <img className="hs-dante" src={publicAsset('dante.png')} alt="Dante" />}
      <div>
        <h2 id="hs-title">{t(lang, welcome && fresh ? 'setup.welcome' : 'setup.title')}</h2>
        {!known && <p className="help">{t(lang, 'setup.lead')}</p>}
      </div>
    </div>
  )
  const body: ReactNode = (
    <>
      <div className="off-hero hs-hero">
        <BannerArt legend={legend} />
        <Ring parts={[['go', parsed ? 1 : 0]]} total={1}><b>{parsed ? <Icon name="check" size={34} /> : '?'}</b><small>{t(lang, 'games.winRate')}</small></Ring>
        <div className="hs-who" aria-hidden>
          <b className={name ? '' : 'hs-empty'}>{(name || 'Name').slice(0, 40)}<small>#{(tag || 'EUW').slice(0, 10)}</small></b>
          {home.trim() && <span className="sub"><Icon name="map-pin" size={13} />{home.trim()}</span>}
        </div>
        <button type="button" className="off-tag off-pick" onClick={onBanner}><Icon name="image" size={14} />{t(lang, 'banner.change')}</button>
      </div>
      <form id={FORM} className="hs-form" onSubmit={(e) => { e.preventDefault(); if (parsed) onDone(parsed, home.trim()) }}>
        <label>
          {t(lang, 'official.riotId')}
          <SearchInput lang={lang} value={id} onChange={setId} maxLength={52} placeholder="Name#EUW" autoComplete="off" spellCheck={false} autoFocus={aim !== 'place'} aria-describedby="hs-id-hint" />
          <small id="hs-id-hint">{t(lang, 'setup.idHint')}</small>
        </label>
        <label>
          <span>{t(lang, 'setup.place')} <i>{t(lang, 'setup.optional')}</i></span>
          <SearchInput lang={lang} value={home} onChange={setHome} maxLength={80} placeholder={t(lang, 'stores.queryPh')} autoComplete="off" autoFocus={aim === 'place'} aria-describedby="hs-place-hint" />
          <small id="hs-place-hint">{t(lang, 'setup.placeHint')}</small>
        </label>
      </form>
      {!known && <p className="sub hs-note">{t(lang, 'setup.note')}</p>}
    </>
  )

  if (!welcome) {
    return (
      <EntryWindow lang={lang} className="hs-box" titleId="hs-title" entered={{ id, home }} onClose={onClose} actions={(
        <>
          <button type="button" className="btn" onClick={onClose}>{t(lang, 'decks.clearCancel')}</button>
          <button type="submit" form={FORM} className="btn primary" disabled={!parsed}><Icon name="check" />{t(lang, 'setup.save')}</button>
        </>
      )}>
        {head}
        {body}
      </EntryWindow>
    )
  }
  // No way out by accident: neither Escape nor a click beside it, only the two buttons.
  return (
    <div className="card-lightbox welcome" role="dialog" aria-modal="true" aria-labelledby="hs-title">
      {legend && <Ambient src={cardThumb(legend.card)} />}
      <div className="hs-stage">
        {head}
        {body}
        <div className="hs-actions">
          <button type="submit" form={FORM} className="btn primary" disabled={!parsed}>{t(lang, 'setup.go')}<Icon name="chevron-right" /></button>
          <button type="button" className="btn ghost" onClick={onClose}>{t(lang, 'setup.skip')}</button>
          <span className="grow" />
          {fresh && <button type="button" className="link-btn" onClick={onBackup}>{t(lang, 'setup.backup')}</button>}
        </div>
      </div>
      <div className="hand-seg hs-lang no-drag" role="group" aria-label={t(lang, 'lang.label')}>
        {(['de', 'en'] as const).map((l) => (
          <button key={l} type="button" className={lang === l ? 'active' : ''} aria-pressed={lang === l} onClick={() => onLang(l)}>{t(l, `lang.${l}`)}</button>
        ))}
      </div>
    </div>
  )
}
