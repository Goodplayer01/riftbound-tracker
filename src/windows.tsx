import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'

const openWindows = () => [...document.querySelectorAll('.card-lightbox:not(.leaving)')]

/** False while another window lies on top or underneath: then Escape is for that one. */
export const onlyWindow = () => openWindows().length <= 1

/** What a click can open or close: a window, a view, what a deck or a borrowed entry holds. */
const PLACES = '.card-lightbox, .main, .sub-view, .deck-acc-body, .deck-hero-names button, .deck-hero-tools, .deck-hero-stats, .deck-hero-actions'

/**
 * Two clicks are not for what they hit and stop here. A click beside a window closes it. Marking text in the window and
 * letting go beside it is no such click, but the browser reports one on the backdrop, the element both ends share. And the
 * second click of a double click is for the place of the first one, never for what that has just opened or uncovered.
 */
export function guardClicks() {
  let from: EventTarget | null = null
  let place: Element | null = null
  document.addEventListener('pointerdown', (e) => { from = e.target }, true)
  document.addEventListener('click', (e) => {
    const on = e.target
    // Not from the pointer.
    if (!e.detail || !(on instanceof Element)) return
    const at = on.closest(PLACES)
    if (e.detail === 1) place = at
    if (at === place && (on === from || !on.matches('.card-lightbox'))) return
    e.stopPropagation()
    e.preventDefault()
  }, true)
}

/** Empty fields, zeros and "no" count as nothing entered. */
const asText = (v: unknown) => JSON.stringify(v, (_key, x) => x || undefined)

/**
 * A window people type into (a sale, a purchase, a trade). Escape and a click beside it close it only while everything is
 * as it was when it opened. After that a question takes the place of the buttons; a second Escape goes back to the field.
 * Escape is for the window on top, the last one in the page.
 */
export function EntryWindow({ lang, titleId, className = '', entered, onClose, actions, children }: {
  lang: Lang
  titleId: string
  className?: string
  /** what stands in the fields right now */
  entered: unknown
  onClose: () => void
  /** the buttons at the end */
  actions: ReactNode
  children: ReactNode
}) {
  const now = asText(entered)
  const [first] = useState(now)
  /** How often somebody tried to leave since the last answer: every try makes the question jump once more. */
  const [tries, setTries] = useState(0)
  const field = useRef<Element | null>(null)
  const box = useRef<HTMLDivElement>(null)
  function leave() {
    if (now === first) return onClose()
    if (!tries) field.current = document.activeElement
    setTries(tries + 1)
  }
  function stay() {
    setTries(0)
    if (field.current instanceof HTMLElement) field.current.focus()
  }
  // Whoever goes on typing has answered.
  useEffect(() => setTries(0), [now])
  const escape = useRef(leave)
  escape.current = tries ? stay : leave
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && openWindows().at(-1) === box.current) escape.current() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  return (
    <div ref={box} className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby={titleId} onClick={leave}>
      <div className={`panel confirm-box sold-box ${className}`} onClick={(e) => e.stopPropagation()}>
        {children}
        {tries > 0 ? (
          <div key={tries} className="confirm-actions ask-leave" role="alert">
            <b>{t(lang, 'entry.leave')}</b>
            <button type="button" className="btn small" autoFocus onClick={stay}>{t(lang, 'entry.stay')}</button>
            <button type="button" className="btn small danger" onClick={onClose}><Icon name="trash" />{t(lang, 'entry.drop')}</button>
          </div>
        ) : <div className="confirm-actions">{actions}</div>}
      </div>
    </div>
  )
}
