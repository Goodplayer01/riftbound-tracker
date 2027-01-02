import { useMemo, useRef, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { CardStrip, stripLook } from './CardStrip'
import { Glide } from './Glide'
import { t, type Lang } from './i18n'
import { calm, Count, GLIDE } from './motion'
import { peek } from './peek'
import { swapCount, type SwapLine } from './sideboard'
import type { Card, SidePlan } from './types'

/** A strip goes over to the other list: a copy of it flies from where it was clicked to its place there. */
function carry(strip: HTMLElement, change: () => void, goal: () => HTMLElement | null) {
  const from = strip.getBoundingClientRect()
  const look = strip.cloneNode(true) as HTMLElement
  const known = goal()
  flushSync(change)
  const place = goal()
  if (!place || calm()) return
  const to = place.getBoundingClientRect()
  look.inert = true
  look.classList.add('strip-flight')
  look.querySelector('i')!.textContent = '×1'
  Object.assign(look.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` })
  document.body.append(look)
  // Its place stays empty until it is there. Where the card already lies, only the number changes.
  if (!known) place.style.visibility = 'hidden'
  const end = () => { look.remove(); place.style.visibility = '' }
  look.animate([{ translate: '0 0' }, { scale: 1.04, offset: 0.4 }, { translate: `${to.left - from.left}px ${to.top - from.top}px` }], { duration: 300, easing: GLIDE, fill: 'forwards' }).finished.then(end, end)
}

/** What to swap between two games: a click on a card of the Main Deck or the sideboard moves one copy up into what goes out
 *  or comes in, a click up there takes it back. */
export function SwapPlan({ lang, main, side, battlefields, plan, cardOf, tip, onChange }: {
  lang: Lang
  main: SwapLine[]
  side: SwapLine[]
  battlefields: string[]
  plan: SidePlan
  cardOf: (name: string) => Card | undefined
  /** what speaks for or against a card here */
  tip: (name: string) => ReactNode
  onChange: (part: Partial<SidePlan>) => void
}) {
  const halves = useRef<HTMLDivElement>(null)
  const byCost = (lines: SwapLine[]) => [...lines].sort((a, b) => (a.card.energy ?? 99) - (b.card.energy ?? 99) || a.name.localeCompare(b.name))
  const pools = useMemo(() => ({ out: byCost(main), in: byCost(side) }), [main, side])

  const half = (dir: 'out' | 'in') => {
    const move = (name: string, by: 1 | -1, strip: HTMLElement) =>
      carry(strip, () => onChange({ [dir]: { ...plan[dir], [name]: (plan[dir][name] || 0) + by } }), () => halves.current!.querySelector<HTMLElement>(`.vs-${dir} > .${by > 0 ? 'vs-zone' : 'vs-pool'} > [data-name="${CSS.escape(name)}"]`))
    const n = swapCount(plan[dir])
    return (
      <section key={dir} className={`vs-half vs-${dir}`}>
        <h3>{t(lang, `mu.${dir}`)}<Count n={n} /></h3>
        <Glide className={`vs-zone${n ? '' : ' none'}`} grow data-hint={t(lang, `mu.${dir}Hint`)}>
          {pools[dir].filter((l) => plan[dir][l.name]).map(({ name, card }) => <CardStrip key={name} data-name={name} card={card} n={plan[dir][name]} cost onClick={(e) => move(name, -1, e.currentTarget)}>{tip(name)}</CardStrip>)}
        </Glide>
        <h4>{dir === 'out' ? 'Main Deck' : 'Sideboard'}</h4>
        <div className="vs-pool">
          {pools[dir].map(({ name, card, qty }) => {
            const left = qty - (plan[dir][name] || 0)
            return <CardStrip key={name} data-name={name} card={card} n={left} cost disabled={!left} onClick={(e) => move(name, 1, e.currentTarget)}>{tip(name)}</CardStrip>
          })}
        </div>
        {dir === 'in' && notes}
      </section>
    )
  }

  const notes = (
    <>
      {battlefields.length > 0 && <h4>Battlefields</h4>}
      <div className="vs-fields">
        {battlefields.map((name) => {
          const c = cardOf(name)
          return c && (
            <div key={name} {...stripLook(c)} {...peek(c)}>
              <span>{name}</span>
              {(['first', 'second'] as const).map((key) => {
                const on = plan[key] === name
                return <button key={key} type="button" className={`chip${on ? ' active' : ''}`} aria-pressed={on} onClick={() => onChange({ [key]: on ? undefined : name })}>{key === 'first' ? 'Going first' : 'Going second'}</button>
              })}
            </div>
          )
        })}
      </div>
      <textarea className="field vs-note" maxLength={500} value={plan.note} placeholder={t(lang, 'mu.note')} aria-label={t(lang, 'mu.note')} onChange={(e) => onChange({ note: e.target.value })} />
    </>
  )

  return (
    <div className="vs-halves" ref={halves}>
      {half('out')}
      {side.length ? half('in') : <section className="vs-half vs-in"><p className="empty">{t(lang, 'mu.noSide')}</p>{notes}</section>}
    </div>
  )
}
