import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { displayCardName } from './deckHelpers'
import { legendChooser, sheetHtml, sheetIssues, type SheetInfo } from './deckSheet'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import type { RulesFile } from './rules'
import type { Card, Deck } from './types'

/** Fills in the deck registration sheet, shows it and saves it as a PDF. */
export function DeckSheetDialog({ lang, deck, decks, byId, rules, defaults, onDeck, onName, onClose }: {
  lang: Lang
  deck: Deck
  decks: Deck[]
  byId: Map<string, Card>
  rules: RulesFile | null
  /** what the form starts with */
  defaults: SheetInfo
  onDeck: (deckId: string) => void
  /** keeps the player's name for the next sheet */
  onName: (name: string) => void
  onClose: () => void
}) {
  const [info, setInfo] = useState(defaults)
  const [sheetLang, setSheetLang] = useState(lang)
  const [saving, setSaving] = useState(false)
  /** The page of the last save, without a path when it failed. Only shown while the sheet is still that page. */
  const [last, setLast] = useState<{ html: string; path?: string } | null>(null)
  const pressedOutside = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.ev-view, .leaving)').length <= 1) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const set = (part: Partial<SheetInfo>) => setInfo((i) => ({ ...i, ...part }))
  const legends = info.legends ?? ['', '', '']
  const html = useMemo(() => sheetHtml(sheetLang, deck, byId, info), [sheetLang, deck, byId, info])
  const issues = useMemo(
    () => sheetIssues(deck, byId, info.legends ?? [], rules?.docs.find((d) => d.id === 'tournament')?.rules ?? []),
    [deck, byId, info.legends, rules],
  )
  const chooser = useMemo(() => legendChooser(deck, byId), [deck, byId])
  const legendNames = useMemo(
    () => [...new Set([...byId.values()].filter((c) => c.types.includes('Legend')).map(displayCardName))].sort((a, b) => a.localeCompare(b, 'en')),
    [byId],
  )

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (saving) return
    onName(info.name.trim())
    setSaving(true)
    const name = `${t(sheetLang, 'sheet.p.title')} ${deck.name} ${info.date}`
    const res = await window.riftbound?.savePdf({ html, name }).catch(() => undefined)
    setSaving(false)
    setLast(res?.canceled ? null : { html, path: res?.ok ? res.path : undefined })
  }
  const result = last?.html === html ? last : null

  return (
    // A text selection that ends outside the panel also clicks the backdrop, it must not close the form.
    <div
      className="card-lightbox"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sheet-title"
      onMouseDown={(e) => { pressedOutside.current = e.target === e.currentTarget }}
      onClick={(e) => { if (pressedOutside.current && e.target === e.currentTarget) onClose() }}
    >
      <div className="panel ds-box sheet-box">
        <div className="mu-head">
          <div className="grow">
            <h2 id="sheet-title">{t(lang, 'sheet.title')}</h2>
            <p className="sub">{t(lang, 'sheet.help')}</p>
          </div>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </div>

        <div className="sheet-body">
          <form className="sheet-form" onSubmit={save}>
            <div className="games-fields sheet-fields">
              <label>
                {t(lang, 'sheet.deck')}
                <select className="select" value={deck.id} onChange={(e) => onDeck(e.target.value)}>
                  {decks.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </label>
              <label>
                {t(lang, 'sheet.name')}
                <input className="field" value={info.name} maxLength={80} placeholder={t(lang, 'sheet.namePh')} autoFocus={!defaults.name} onChange={(e) => set({ name: e.target.value })} />
              </label>
              <label>
                {t(lang, 'official.riotId')}
                <input className="field" value={info.riotId} maxLength={40} placeholder="Name#TAG" spellCheck={false} onChange={(e) => set({ riotId: e.target.value })} />
              </label>
              <label>
                {t(lang, 'sheet.event')}
                <input className="field" value={info.event} maxLength={80} placeholder={t(lang, 'sheet.eventPh')} autoFocus={!!defaults.name && !defaults.event} onChange={(e) => set({ event: e.target.value })} />
              </label>
              <label>
                {t(lang, 'sheet.date')}
                <input type="date" className="field" value={info.date} onChange={(e) => set({ date: e.target.value })} />
              </label>
              {chooser && (
                <fieldset>
                  <legend>{t(lang, 'sheet.legends', { card: displayCardName(chooser) })}</legend>
                  {legends.map((name, i) => (
                    <select key={i} className="select" aria-label={t(lang, 'sheet.legendNr', { n: i + 1 })} value={name} onChange={(e) => set({ legends: legends.map((n, k) => (k === i ? e.target.value : n)) })}>
                      <option value="">{t(lang, 'sheet.legendNr', { n: i + 1 })}</option>
                      {legendNames.filter((n) => n === name || !legends.includes(n)).map((n) => <option key={n}>{n}</option>)}
                    </select>
                  ))}
                </fieldset>
              )}
              <div className="sheet-lang">
                {t(lang, 'sheet.lang')}
                <div className="hand-seg" role="group" aria-label={t(lang, 'sheet.lang')}>
                  {(['de', 'en'] as const).map((l) => (
                    <button key={l} type="button" className={sheetLang === l ? 'active' : ''} aria-pressed={sheetLang === l} onClick={() => setSheetLang(l)}>{t(lang, `lang.${l}`)}</button>
                  ))}
                </div>
              </div>
              {issues.length > 0 && (
                <div className="deck-notice sheet-warn">
                  <b>{t(lang, 'sheet.warn')}</b>
                  <ul>{issues.map((i) => <li key={i.key}>{t(lang, i.key, i.vars)}</li>)}</ul>
                </div>
              )}
            </div>
            <div className="sheet-foot">
              <div role="status">
                {result && (
                  <p className={`backup-notice${result.path ? '' : ' error'}`}>
                    {result.path ? t(lang, 'backup.exported', { path: result.path }) : t(lang, 'sheet.failed')}
                  </p>
                )}
              </div>
              <button type="submit" className="btn primary" aria-disabled={saving} autoFocus={!!defaults.name && !!defaults.event}>
                <Icon name="file-down" />{t(lang, saving ? 'sheet.saving' : 'sheet.save')}
              </button>
            </div>
          </form>
          <div className="sheet-preview">
            <iframe title={t(lang, 'sheet.preview')} sandbox="" srcDoc={html} tabIndex={-1} />
          </div>
        </div>
      </div>
    </div>
  )
}
