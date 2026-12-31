import { useEffect, useState, type ReactNode } from 'react'
import { Ambient } from './Ambient'
import { isEmptyBackup, makeBackup, parseBackup, summarizeBackup, type BackupFile } from './backup'
import { loadParts } from './BackupView'
import { cardThumb } from './cardImages'
import { BannerArt, type BannerLegend } from './HomeHero'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { parseRiotId, type OfficialPlayer } from './official'
import { Ring } from './RecordMarks'
import { publicAsset } from './RulesText'
import { SearchInput } from './SearchInput'
import type { BackupFileInfo } from './vite-env'
import { EntryWindow } from './windows'

/** Why it opened: `welcome` by itself at the first start, else to change the Riot ID or the home place. */
export type SetupAim = 'welcome' | 'id' | 'place'

type Step = 'lang' | 'backup' | 'home'
const STEP_NAME: Record<Step, string> = { lang: 'lang.label', backup: 'tab.backup', home: 'tab.home' }
const FORM = 'setup-form'

/** The first start in three steps over the whole window: language, backup folder, then what the home page needs (Riot
 *  ID, home place, banner). Whoever already has data in the app only gets the last one. Later that last step opens as
 *  an ordinary window. */
export function HomeSetup({ lang, aim, riotId, place, legend, skip, onLang, onBanner, onDone, onClose }: {
  lang: Lang
  aim: SetupAim
  riotId: string
  place: string
  legend: BannerLegend | null
  /** cards the app does not track, left out of a backup's numbers */
  skip: (id: string) => boolean
  onLang: (l: Lang) => void
  onBanner: () => void
  onDone: (id: OfficialPlayer, place: string) => void
  onClose: () => void
}) {
  const welcome = aim === 'welcome'
  const [steps] = useState<Step[]>(() => (!welcome || !isEmptyBackup(makeBackup(localStorage, '')) ? ['home']
    : window.riftbound?.backupList ? ['lang', 'backup', 'home'] : ['lang', 'home']))
  const [at, setAt] = useState(0)
  /** which way the next step slides in */
  const [back, setBack] = useState(false)
  const [id, setId] = useState(riotId)
  const [home, setHome] = useState(place)
  const step = steps[at]
  const parsed = parseRiotId(id)
  /** Whoever only changes something needs no explanation. */
  const known = !!parseRiotId(riotId)
  const [name, tag] = id.split('#').map((s) => s.trim())
  const go = (by: number) => { setBack(by < 0); setAt(at + by) }

  const head = (title: string, lead?: string): ReactNode => (
    <div className="hs-head">
      <h2 id="hs-title">{t(lang, title)}</h2>
      {lead && <p className="help">{t(lang, lead)}</p>}
    </div>
  )
  const homeStep: ReactNode = (
    <>
      {head('setup.title', known ? undefined : 'setup.lead')}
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
        {homeStep}
      </EntryWindow>
    )
  }
  // No way out by accident: neither Escape nor a click beside it, only the buttons.
  return (
    <div className="card-lightbox welcome" role="dialog" aria-modal="true" aria-labelledby="hs-title">
      {legend && <Ambient src={cardThumb(legend.card)} />}
      <div className="hs-stage">
        {steps.length > 1 && (
          <ol className="hs-steps">
            {steps.map((s, i) => <li key={s} className={i <= at ? 'on' : ''} aria-current={i === at ? 'step' : undefined}>{t(lang, STEP_NAME[s])}</li>)}
          </ol>
        )}
        <div key={step} className={`hs-step ${step}${back ? ' back' : ''}`}>
          {step === 'lang' && (
            <>
              <img className="hs-dante" src={publicAsset('dante.png')} alt="Dante" />
              {head('setup.welcome', 'setup.langLead')}
              <div className="hs-langs" role="group" aria-label={t(lang, 'lang.label')}>
                {(['en', 'de'] as const).map((l) => (
                  <button key={l} type="button" lang={l} className={lang === l ? 'active' : ''} aria-pressed={lang === l} onClick={() => onLang(l)}>
                    <img src={publicAsset(l === 'de' ? 'flags/de.svg' : 'flags/gb.svg')} alt="" />
                    {t(l, `lang.${l}`)}
                    {lang === l && <Icon name="check" size={16} />}
                  </button>
                ))}
              </div>
            </>
          )}
          {step === 'backup' && <>{head('setup.backupTitle', 'setup.backupLead')}<BackupStep lang={lang} skip={skip} /></>}
          {step === 'home' && homeStep}
        </div>
        {/* Each step has its own buttons (key): one that turned into the form's button while it was clicked would send it. */}
        <div key={`${step}-actions`} className="hs-actions">
          {at > 0 && <button type="button" className="btn ghost" onClick={() => go(-1)}><Icon name="chevron-left" />{t(lang, 'setup.back')}</button>}
          <span className="grow" />
          {step === 'home'
            ? (
              <>
                <button type="button" className="btn ghost" onClick={onClose}>{t(lang, 'setup.skip')}</button>
                <button type="submit" form={FORM} className="btn primary" disabled={!parsed}>{t(lang, 'setup.go')}<Icon name="check" /></button>
              </>
            )
            : <button type="button" className="btn primary" autoFocus onClick={() => go(1)}>{t(lang, 'setup.next')}<Icon name="chevron-right" /></button>}
        </div>
      </div>
    </div>
  )
}

/** Where the daily backups go. A backup already lying there (a new PC, a new Windows) or in a picked file can be loaded
 *  right away: the app is still empty, so nothing is lost by it. */
function BackupStep({ lang, skip }: { lang: Lang; skip: (id: string) => boolean }) {
  const api = window.riftbound!
  const [dir, setDir] = useState('')
  const [found, setFound] = useState<BackupFile | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(t(lang, 'backup.failed', { error: String(e) }))
    } finally {
      setBusy(false)
    }
  }

  /** Shows the folder and the newest backup in it that can be read and holds something. */
  async function show(folder: string, files: BackupFileInfo[]) {
    setDir(folder)
    setFound(null)
    for (const f of files) {
      const r = await api.backupRead(f.name)
      const b = r.ok && r.text ? parseBackup(r.text) : 'invalid'
      if (typeof b === 'string' || isEmptyBackup(b)) continue
      setFound(b)
      return
    }
  }

  useEffect(() => {
    void run(async () => {
      const r = await api.backupList()
      await show(r.dir, r.files)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the step opens
  }, [])

  const chooseFolder = () => run(async () => {
    const r = await api.backupChooseFolder()
    if (r.canceled) return
    if (!r.ok) throw new Error(r.error)
    await show(r.dir ?? '', r.files ?? [])
  })

  const chooseFile = () => run(async () => {
    const r = await api.backupImportFile()
    if (r.canceled) return
    if (!r.ok || r.text == null) throw new Error(r.error)
    const b = parseBackup(r.text)
    if (typeof b === 'string') setError(t(lang, b === 'newer' ? 'backup.newer' : 'backup.invalid', { name: r.name ?? '' }))
    else setFound(b)
  })

  const sum = found && summarizeBackup(found, skip)
  return (
    <>
      <div className="hs-row">
        <Icon name="folder-open" size={22} />
        <div className="hs-row-text">
          <b>{t(lang, 'setup.folder')}</b>
          <small title={dir}>{dir || '…'}</small>
        </div>
        <button type="button" className="btn" disabled={busy} onClick={chooseFolder}>{t(lang, 'backup.chooseFolder')}</button>
      </div>
      {found && sum && (
        <div className="hs-row hs-found" role="status">
          <Icon name="undo" size={22} />
          <div className="hs-row-text">
            <b>{t(lang, 'setup.found', { date: new Date(found.at).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) })}</b>
            <small>{sum.cards.toLocaleString(lang)} {t(lang, 'backup.cards')} · {sum.decks.toLocaleString(lang)} {t(lang, 'backup.decks')}</small>
          </div>
          <button type="button" className="btn" disabled={busy} onClick={() => run(() => loadParts(found))}>{t(lang, 'setup.restore')}</button>
        </div>
      )}
      {error && <p className="help hs-error" role="alert">{error}</p>}
      <button type="button" className="link-btn hs-file" disabled={busy} onClick={chooseFile}>{t(lang, 'setup.fromFile')}</button>
    </>
  )
}
