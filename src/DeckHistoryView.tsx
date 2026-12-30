import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { displayCardName, groupPrints, SECTION_LABEL, SECTION_ORDER } from './deckHelpers'
import { diffLists, MAX_LABEL, MAX_VERSIONS, sameList, unpackList, versionRecords, type DeckVersion, type DiffLine } from './deckHistory'
import type { GameEntry, GameRecord } from './games'
import { recordText } from './GamesView'
import { Icon } from './Icon'
import { t, type Lang } from './i18n'
import { FEW_GAMES, pct, Thumb, wrClass } from './MatchupView'
import type { Card, Deck } from './types'

const PARTS = ['changed', 'since', 'all'] as const
const copies = (lines: { n: number }[]) => lines.reduce((sum, l) => sum + l.n, 0)

/** A deck's earlier lists: what changed when, how each did in the match log, and back to one of them. */
export function DeckHistoryView({ lang, deck, versions, byId, games, onRestore, onCopy, onLabel, onOpenCard, onClose }: {
  lang: Lang
  deck: Deck
  /** oldest first */
  versions: DeckVersion[]
  byId: Map<string, Card>
  /** the deck's matches in the own log */
  games: GameEntry[]
  /** makes this list the deck's current one */
  onRestore: (v: DeckVersion) => void
  /** a new deck with this list */
  onCopy: (v: DeckVersion) => void
  onLabel: (v: DeckVersion, label: string) => void
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  /** The picked version by its `from`; the current one when null. */
  const [picked, setPicked] = useState<string | null>(null)
  const [part, setPart] = useState<(typeof PARTS)[number]>('changed')
  const [restored, setRestored] = useState<string | null>(null)
  const row = useRef<HTMLButtonElement>(null)

  const newest = versions.length - 1
  const found = versions.findIndex((v) => v.from === picked)
  const at = found < 0 ? newest : found
  /** What each version changed against the one before. */
  const changes = useMemo(() => versions.map((v, i) => (i ? diffLists(versions[i - 1].cards, v.cards, byId) : null)), [versions, byId])
  const records = versionRecords(versions, games)
  const older = games.length - [...records.values()].reduce((sum, r) => sum + r.n, 0)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && document.querySelectorAll('.card-lightbox:not(.leaving)').length <= 1) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // The keyboard starts at the picked version, also after a restore, which takes its own button away.
  useEffect(() => row.current?.focus(), [versions[at]?.from])

  const v = versions[at]
  if (!v) return null
  const current = versions[newest]

  const date = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', o)
  const day = (iso: string) => date(iso, { weekday: 'short', day: 'numeric', month: 'short', year: new Date(iso).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
  const time = (iso: string) => date(iso, { hour: '2-digit', minute: '2-digit' })
  const when = (iso: string) => `${day(iso)}, ${time(iso)}`

  const ownRecord = (r: GameRecord) => t(lang, 'mu.own', { w: r.wins, l: r.losses, d: r.draws, wr: pct(r.wr) })

  const pick = (from: string) => { setPicked(from); setRestored(null) }
  const restore = () => {
    onRestore(v)
    setPicked(null)
    const list = v.label ? t(lang, 'hist.named', { name: v.label.trim() }) : t(lang, 'hist.on', { date: when(v.at) })
    setRestored(`${t(lang, 'hist.restored', { list })}${current.cards ? ` ${t(lang, 'hist.kept')}` : ''}`)
  }

  const renderVersion = (x: DeckVersion, i: number) => {
    const d = changes[i]
    const r = records.get(x.from)
    const plus = d ? copies(d.added) : 0
    const minus = d ? copies(d.removed) : 0
    return (
      <li key={x.from} className={`mu-row${i === at ? ' active' : ''}`}>
        <button ref={i === at ? row : undefined} type="button" className="mu-row-btn hist-row" aria-pressed={i === at} onClick={() => pick(x.from)}>
          <span className="mu-row-name">
            <b>{i === newest ? t(lang, 'hist.current') : x.label ?? day(x.at)}</b>
            <small>{i === newest ? `${x.label ? `${x.label} · ` : ''}${when(x.at)}` : x.label ? when(x.at) : time(x.at)}</small>
          </span>
          <span className="hist-delta">
            {!d ? t(lang, 'hist.first') : !plus && !minus && !d.moved.length && !sameList(versions[i - 1].cards, x.cards) && t(lang, 'hist.prints')}
            {plus > 0 && <span className="hist-plus">+{plus}</span>}
            {minus > 0 && <span className="hist-minus">−{minus}</span>}
            {d && d.moved.length > 0 && <span title={t(lang, 'hist.moved')}><Icon name="swap" size={12} />{copies(d.moved)}</span>}
          </span>
          <span className="hist-record" title={r && `${ownRecord(r)}\n${t(lang, 'hist.recordHint')}`}>
            {r && <><span className={`mu-wr${r.n < FEW_GAMES ? ' few' : wrClass(r.wr)}`}>{pct(r.wr)}</span><small>{recordText(r)}</small></>}
          </span>
        </button>
      </li>
    )
  }

  const nameOf = (id: string) => { const c = byId.get(id); return c ? displayCardName(c) : id }

  const renderCard = (id: string, n: number, end: ReactNode, key: string) => {
    const c = byId.get(id)
    return (
      <li key={key}>
        <button type="button" className="mu-card hist-card" disabled={!c} onClick={() => c && onOpenCard(c)}>
          <Thumb c={c} />
          <span className="mu-row-name"><b title={nameOf(id)}>{n}× {nameOf(id)}</b></span>
          {end}
        </button>
      </li>
    )
  }
  const renderLine = (l: DiffLine) => renderCard(l.id, l.n, (
    <span className="hist-place">
      {l.from && <><span className="mu-tag">{SECTION_LABEL[l.from]}</span><Icon name="chevron-right" size={12} /></>}
      <span className="mu-tag">{SECTION_LABEL[l.section]}</span>
    </span>
  ), `${l.section}${l.from}${l.id}`)

  const renderDiff = (a: string, b: string) => {
    const d = diffLists(a, b, byId)
    const same = !d.added.length && !d.removed.length
    return (
      <>
        {same && !d.moved.length && <p className="empty">{t(lang, sameList(a, b) ? 'hist.same' : 'hist.onlyPrints')}</p>}
        {!same && (
          <div className="mu-swaps">
            {(['added', 'removed'] as const).map((side) => (
              <section key={side} className="mu-swap">
                <h4>{t(lang, `hist.${side}`)} {d[side].length > 0 && <span className={side === 'added' ? 'hist-plus' : 'hist-minus'}>{side === 'added' ? '+' : '−'}{copies(d[side])}</span>}</h4>
                {d[side].length ? <ul className="mu-cards">{d[side].map(renderLine)}</ul> : <p className="sub">{t(lang, 'hist.none')}</p>}
              </section>
            ))}
          </div>
        )}
        {d.moved.length > 0 && (
          <section className="mu-swap">
            <h4>{t(lang, 'hist.moved')}</h4>
            <ul className="mu-cards">{d.moved.map(renderLine)}</ul>
          </section>
        )}
        {d.prints.map((p) => (
          <p key={p.from + p.to} className="sub">{t(lang, 'hist.print', { n: p.n, card: nameOf(p.to), to: byId.get(p.to)?.code ?? p.to, from: byId.get(p.from)?.code ?? p.from })}</p>
        ))}
      </>
    )
  }

  const possible = { changed: at > 0, since: at < newest, all: true }
  const shown = possible[part] ? part : PARTS.find((p) => possible[p])!
  const lines = unpackList(v.cards)
  const record = records.get(v.from)

  return (
    <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="hist-title" onClick={onClose}>
      <div className="panel mu-box hist-box" onClick={(e) => e.stopPropagation()}>
        <div className="mu-head">
          <div className="grow">
            <h2 id="hist-title">{t(lang, 'hist.title', { deck: deck.name })}</h2>
            <p className="sub">{t(lang, 'hist.help', { n: MAX_VERSIONS })}</p>
          </div>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
        </div>

        <div className="mu-body">
          <div className="mu-lists">
            <ul className="mu-list">{versions.map(renderVersion).reverse()}</ul>
            {older > 0 && <p className="sub" title={t(lang, 'hist.recordHint')}>{t(lang, 'hist.older', { n: older })}</p>}
          </div>

          <div className="mu-detail">
            {restored && <p className="deck-notice" role="status">{restored}</p>}
            <div className="mu-detail-head">
              <div className="grow">
                <h3>{at === newest ? t(lang, 'hist.current') : when(v.at)}</h3>
                <p className="sub" title={t(lang, 'hist.recordHint')}>
                  {at === newest && `${when(v.at)} · `}
                  {record ? ownRecord(record) : t(lang, 'hist.noGames')}
                </p>
              </div>
              {at < newest && (
                <>
                  <button type="button" className="btn small" onClick={() => onCopy(v)}><Icon name="plus" />{t(lang, 'hist.copy')}</button>
                  {!sameList(v.cards, current.cards) && <button type="button" className="btn small primary" onClick={restore}><Icon name="undo" />{t(lang, 'hist.restore')}</button>}
                </>
              )}
            </div>
            <input className="field hist-name" value={v.label ?? ''} maxLength={MAX_LABEL} placeholder={t(lang, 'hist.namePh')} aria-label={t(lang, 'hist.name')} onChange={(e) => onLabel(v, e.target.value)} />

            <div className="hand-seg mu-parts" role="group" aria-label={t(lang, 'hist.show')}>
              {PARTS.map((p) => (
                <button key={p} type="button" className={shown === p ? 'active' : ''} aria-pressed={shown === p} disabled={!possible[p]} onClick={() => setPart(p)}>{t(lang, `hist.${p}`)}</button>
              ))}
            </div>
            {shown === 'changed' && renderDiff(versions[at - 1].cards, v.cards)}
            {shown === 'since' && renderDiff(v.cards, current.cards)}
            {shown === 'all' && (lines.length ? (
              <div className="hist-list">
                {SECTION_ORDER.map((s) => {
                  const own = groupPrints(lines.filter((l) => l.section === s), byId)
                  return own.length > 0 && (
                    <section key={s} className="mu-swap">
                      <h4>{SECTION_LABEL[s]} <small>{own.reduce((sum, l) => sum + l.qty, 0)}</small></h4>
                      <ul className="mu-cards">{own.map((l) => renderCard(l.id, l.qty, <small className="sub">{byId.get(l.id)?.code}</small>, l.id))}</ul>
                    </section>
                  )
                })}
              </div>
            ) : <p className="empty">{t(lang, 'hist.empty')}</p>)}
          </div>
        </div>
      </div>
    </div>
  )
}
