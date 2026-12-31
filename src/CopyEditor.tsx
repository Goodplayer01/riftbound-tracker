import { useEffect, useRef, useState } from 'react'
import { cardThumb } from './cardImages'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import {
  addSourced,
  CARD_LANGS,
  CONDITIONS,
  COPY_SOURCES,
  cardEur,
  cardInvest,
  copyGroups,
  freeCopies,
  groupEur,
  lotCost,
  lotSource,
  PACK_KINDS,
  packShare,
  parseEur,
  plainLot,
  splitLot,
  withCount,
  withSource,
  type CopyLot,
  type CopySource,
  type PackSource,
} from './copies'
import { dayText, fmtEur, t, type Lang } from './i18n'
import { glideRows } from './motion'
import { peek } from './peek'
import type { Card, Owned, PriceEntry } from './types'

export function fmtSignedEur(lang: Lang, n: number) {
  return `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtEur(lang, Math.abs(n))}`
}

/** Euro amount field that accepts "3,50" and commits on blur or Enter; `live` hands every valid amount over while it is
 *  being typed, so sums beside it keep up. */
export function MoneyInput({ lang, value, onChange, placeholder = lang === 'de' ? '0,00' : '0.00', label, autoFocus, live }: {
  lang: Lang
  value: number | null
  onChange: (v: number | null) => void
  placeholder?: string
  label: string
  autoFocus?: boolean
  live?: boolean
}) {
  const shown = value == null ? '' : value.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const [draft, setDraft] = useState(shown)
  const [bad, setBad] = useState(false)
  /** The text is left alone while somebody types in it ("7" would turn into "7,00" under their hands). */
  const typing = useRef(false)
  useEffect(() => { if (!typing.current) { setDraft(shown); setBad(false) } }, [shown])
  function type(text: string) {
    setDraft(text)
    if (!live) return
    typing.current = true
    const v = parseEur(text)
    if (v !== undefined && v !== value) onChange(v)
  }
  function commit() {
    typing.current = false
    const v = parseEur(draft)
    if (v === undefined) { setBad(true); return }
    setBad(false)
    if (v !== value) onChange(v)
    else setDraft(shown)
  }
  return (
    <span className={`money-input${bad ? ' bad' : ''}`}>
      <input
        className="field"
        inputMode="decimal"
        autoFocus={autoFocus}
        aria-label={label}
        title={label}
        placeholder={placeholder}
        value={draft}
        onChange={(e) => type(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur() }}
      />
      <span className="money-unit">€</span>
    </span>
  )
}

/** "My copies" block in the card lightbox: source, language, condition and purchase price per copy. */
export function CopyEditor({ lang, owned, lots, foilOnly, price, cardOf, onChange, onAdd, onTrade, defaultPack }: {
  lang: Lang
  owned: Owned | undefined
  lots: CopyLot[]
  foilOnly: boolean
  price: PriceEntry | undefined
  cardOf: (id: string) => Card | undefined
  onChange: (lots: CopyLot[]) => void
  /** Adds one more copy to the collection together with its source; without it there is no "New copy" row. */
  onAdd?: (foil: boolean, lots: CopyLot[]) => void
  /** Asks which cards were given for these copies; `add` when they still have to join the collection. */
  onTrade: (lot: CopyLot, add: boolean) => void
  /** Pack that "+ Pulled" fills in (source review: one display for a whole stack of cards). */
  defaultPack?: PackSource
}) {
  const total = (owned?.qty || 0) + (owned?.foil || 0)
  const groups = copyGroups(lots, owned, foilOnly)
  const fitted = groups.flatMap((g) => (g.lot ? [g.lot] : []))
  const freeNormal = freeCopies(fitted, owned, foilOnly, false)
  const freeFoil = freeCopies(fitted, owned, foilOnly, true)
  const value = cardEur(lots, owned, foilOnly, price)
  const inv = cardInvest(lots, owned, foilOnly, price)
  /** Copies without details get their source one by one, or all of them at once. */
  const [all, setAll] = useState(false)
  const [newFoil, setNewFoil] = useState(false)
  /** Lot just added as bought: its price field takes the focus. */
  const [fresh, setFresh] = useState('')
  const el = useRef<HTMLDivElement>(null)
  /** Rows that come, go or grow move the others softly, and what stands below the editor with them. */
  const slide = (apply: () => void) => glideRows(el.current!.parentElement!, apply)
  const change = (next: CopyLot[]) => slide(() => onChange(next))

  const patched = (id: string, now: Partial<CopyLot>) => fitted.map((l) => (l.id === id ? { ...l, ...now } : l))
  const patch = (id: string, now: Partial<CopyLot>) => onChange(patched(id, now))

  function addCopies(foil: boolean, n: number, source: CopySource, add: boolean) {
    const id = crypto.randomUUID()
    if (source === 'traded') return onTrade(plainLot(id, foil, n), add)
    if (source === 'bought') setFresh(id)
    const next = addSourced(fitted, { id, foil, n, source, pack: defaultPack?.eur != null ? defaultPack : undefined })
    if (add) slide(() => onAdd?.(foil, next))
    else change(next)
  }

  function setSource(l: CopyLot, source: CopySource) {
    if (source === 'traded') onTrade(l, false)
    else change(fitted.map((x) => (x.id === l.id ? withSource(x, source) : x)))
  }
  const sourceButtons = (onPick: (s: CopySource) => void, label: string) => (
    <div className="copy-source" role="group" aria-label={label} title={label}>
      {COPY_SOURCES.map((s) => <button key={s} type="button" onClick={() => onPick(s)}>{t(lang, `copies.${s}`)}</button>)}
    </div>
  )

  function setPack(l: CopyLot, now: Partial<PackSource>) {
    patch(l.id, { pack: { kind: l.pack?.kind ?? 'booster', eur: l.pack?.eur ?? null, ...now } })
  }

  function setCount(l: CopyLot, n: number) {
    change(n <= 0 ? fitted.filter((x) => x.id !== l.id) : patched(l.id, withCount(l, n)))
  }

  function setFoil(l: CopyLot, foil: boolean) {
    if (foil === l.foil) return
    const room = foil ? freeFoil : freeNormal
    if (room <= 0) return
    change(patched(l.id, { foil, n: Math.min(l.n, room) }))
  }

  return (
    <div ref={el} className="copy-editor">
      <div className="copy-head">
        <strong>{t(lang, 'copies.title')}</strong>
        {/* A single row says it all by itself. */}
        {groups.length > 1 && (
          <span>
            {t(lang, 'copies.value', { eur: fmtEur(lang, value) ?? '' })}
            {inv.copies > 0 && (
              <>
                {' · '}{t(lang, 'copies.paid', { eur: fmtEur(lang, inv.paid) ?? '' })}{' · '}
                <b className={inv.worth - inv.paid >= 0 ? 'value-up' : 'value-down'}>{fmtSignedEur(lang, inv.worth - inv.paid)}</b>
              </>
            )}
          </span>
        )}
      </div>
      {total > 0 && (
          <div className="copy-rows">
            {groups.map((g) => {
              const eur = groupEur(g, price)
              const l = g.lot
              const room = l ? (l.foil ? freeFoil : freeNormal) : 0
              const cost = l ? lotCost(l) : null
              const share = l?.pack ? packShare(l.pack) : null
              const worth = (
                <span className="copy-eur">
                  {eur != null && <span>~{fmtEur(lang, eur)}</span>}
                  {l && eur != null && cost != null && (
                    <b className={eur - l.n * cost >= 0 ? 'value-up' : 'value-down'}>{fmtSignedEur(lang, eur - l.n * cost)}</b>
                  )}
                </span>
              )
              return (
                <div key={l ? l.id : `free-${g.foil}`} data-row={l ? l.id : `free-${g.foil}`} className="copy-row">
                  {l ? (
                    <div className="copy-lines">
                      {/* Line 1: what the copies are and what they are worth. */}
                      <div className="copy-line">
                      {l.n === 1 && room <= 0 ? <b className="copy-one">1×</b> : (
                        <div className="qty copy-qty">
                          <button aria-label={`${t(lang, 'copies.count')} −1`} onClick={() => setCount(l, l.n - 1)}>−</button>
                          <b className="have">{l.n}</b>
                          <button aria-label={`${t(lang, 'copies.count')} +1`} disabled={room <= 0} onClick={() => setCount(l, l.n + 1)}>+</button>
                        </div>
                      )}
                      {foilOnly ? (
                        <span className="copy-tag">Foil</span>
                      ) : (
                        <select className="select copy-select" aria-label={t(lang, 'qty.foil')} value={l.foil ? 'foil' : 'normal'} onChange={(e) => setFoil(l, e.target.value === 'foil')}>
                          <option value="normal" disabled={l.foil && freeNormal <= 0}>{t(lang, 'qty.normal')}</option>
                          <option value="foil" disabled={!l.foil && freeFoil <= 0}>{t(lang, 'qty.foil')}</option>
                        </select>
                      )}
                      <select className="select copy-select" aria-label={t(lang, 'copies.lang')} title={t(lang, 'copies.lang')} value={l.lang} onChange={(e) => patch(l.id, { lang: e.target.value as CopyLot['lang'] })}>
                        {CARD_LANGS.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                      <select className="select copy-select" aria-label={t(lang, 'copies.cond')} title={t(lang, 'copies.cond')} value={l.cond} onChange={(e) => patch(l.id, { cond: e.target.value as CopyLot['cond'] })}>
                        {CONDITIONS.map((x) => <option key={x} value={x}>{x}</option>)}
                      </select>
                      {worth}
                      <button
                        type="button"
                        className="btn icon small danger deck-trash"
                        title={t(lang, 'copies.remove')}
                        aria-label={t(lang, 'copies.remove')}
                        onClick={() => change(fitted.filter((x) => x.id !== l.id))}
                      ><Icon name="trash" size={14} /></button>
                      </div>
                      {/* Line 2: where they came from and what they cost. */}
                      <div className="copy-line">
                      <div className="copy-source" role="group" aria-label={t(lang, 'copies.source')}>
                        {COPY_SOURCES.map((s) => (
                          <button key={s} type="button" className={lotSource(l) === s ? 'on' : ''} aria-pressed={lotSource(l) === s} onClick={() => setSource(l, s)}>{t(lang, `copies.${s}`)}</button>
                        ))}
                      </div>
                      {lotSource(l) === 'bought' && (
                        <MoneyInput lang={lang} autoFocus={l.id === fresh} value={l.buy} label={t(lang, 'copies.buy')} placeholder={t(lang, 'copies.buyPh')} onChange={(buy) => patch(l.id, { buy })} />
                      )}
                      {lotSource(l) === 'bought' && (l.from || l.at) && (
                        // Entered with "Add a purchase": the price already holds this copy's shipping share.
                        <span className="copy-share" title={t(lang, 'copies.purchaseHint')}>
                          {[l.from, l.at && dayText(lang, l.at)].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      {l.traded && (
                        <button type="button" className="copy-given" title={t(lang, 'trade.edit')} onClick={() => onTrade(l, false)}>
                          {l.traded.map((g, i) => {
                            const c = cardOf(g.id)
                            return (
                              <span key={i} className="copy-given-card" title={c && displayCardName(c)} {...peek(c)}>
                                <img className="deck-thumb" src={cardThumb(c)} alt={c ? displayCardName(c) : g.id} />
                                {g.n > 1 && <b>{g.n}×</b>}
                              </span>
                            )
                          })}
                          <span className="copy-share">{[l.from, l.at && dayText(lang, l.at)].filter(Boolean).join(' · ')}</span>
                        </button>
                      )}
                      {l.pulled && (
                        <>
                          <select
                            className="select copy-select"
                            aria-label={t(lang, 'copies.packKind')}
                            title={t(lang, 'copies.packKind')}
                            value={l.pack?.kind ?? 'booster'}
                            onChange={(e) => setPack(l, { kind: e.target.value as PackSource['kind'] })}
                          >
                            {PACK_KINDS.map((k) => <option key={k} value={k}>{t(lang, `copies.pack.${k}`)}</option>)}
                          </select>
                          <MoneyInput lang={lang} value={l.pack?.eur ?? null} label={t(lang, 'copies.packPrice')} placeholder={t(lang, 'copies.packPh')} onChange={(eur) => setPack(l, { eur })} />
                          {share != null && (
                            <span className="copy-share" title={t(lang, 'copies.packHelp')}>{t(lang, 'copies.perCard', { eur: fmtEur(lang, share) ?? '' })}</span>
                          )}
                        </>
                      )}
                      {l.n > 1 && !l.traded && (
                        <button
                          type="button"
                          className="btn small ghost"
                          title={t(lang, 'copies.split')}
                          onClick={() => change(splitLot(fitted, l.id, crypto.randomUUID()))}
                        >{t(lang, 'copies.splitOne')}</button>
                      )}
                      </div>
                    </div>
                  ) : (
                    <div className="copy-lines copy-free">
                      <div className="copy-line">
                        <b className="copy-one">{g.n}×</b>
                        <span className={`copy-tag${g.foil ? '' : ' plain'}`}>{t(lang, g.foil ? 'qty.foil' : 'qty.normal')}</span>
                        <span className="copy-share">{t(lang, 'sales.noDetails')}</span>
                        {worth}
                      </div>
                      <div className="copy-line">
                        {sourceButtons((s) => { setAll(false); addCopies(g.foil, all ? g.n : 1, s, false) }, t(lang, 'copies.assign'))}
                        {g.n > 1 && (
                          <div className="copy-source copy-many" role="group" aria-label={t(lang, 'copies.howMany')}>
                            <button type="button" className={all ? '' : 'on'} aria-pressed={!all} onClick={() => setAll(false)}>1×</button>
                            <button type="button" className={all ? 'on' : ''} aria-pressed={all} onClick={() => setAll(true)}>{t(lang, 'copies.all', { n: g.n })}</button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
      )}
      {onAdd && (
        <div data-row="new" className="copy-row copy-row-new">
          <span>{t(lang, total ? 'copies.new' : 'copies.first')}</span>
          {!foilOnly && (
            <select className="select copy-select" aria-label={t(lang, 'qty.foil')} value={newFoil ? 'foil' : 'normal'} onChange={(e) => setNewFoil(e.target.value === 'foil')}>
              <option value="normal">{t(lang, 'qty.normal')}</option>
              <option value="foil">{t(lang, 'qty.foil')}</option>
            </select>
          )}
          {sourceButtons((s) => addCopies(foilOnly || newFoil, 1, s, true), t(lang, 'copies.newHint'))}
        </div>
      )}
    </div>
  )
}
