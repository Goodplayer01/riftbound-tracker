import { Fragment, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode, type SetStateAction } from 'react'
import { flushSync } from 'react-dom'
import { parseBackup } from './backup'
import { CardFinder } from './CardFinder'
import { cardThumb } from './cardImages'
import { nearestCard, type ListItem } from './cardList'
import { readFiles, type FilePart } from './cardTable'
import { isFoilOnly, ownedQty } from './collection'
import { unitEur } from './copies'
import { displayCardName } from './deckHelpers'
import { Glide } from './Glide'
import { cardWord, fmtEur, t, type Lang } from './i18n'
import { Icon, type IconName } from './Icon'
import { forCollection, keyOf, LINES, listCard, useDeal } from './ListWindow'
import { dealAll, picsIn, RollingSum, spotOf, type Pic } from './motion'
import { peek } from './peek'
import { SetEmblem } from './SetEmblem'
import { setFaces } from './SetsView'
import type { Collection } from './storage'
import type { Card, PriceBook } from './types'

/** What a list can say about its cards besides how many there are. */
const DETAILS = ['foil', 'lang', 'cond', 'paid'] as const
type Detail = (typeof DETAILS)[number]
/** `how`: the way to its export, `import.how.*` in i18n.ts. */
type Source = { id: string; name?: string; sign: ReactNode; kind: string; brings: readonly Detail[]; how: string }

/** Where collections come from. The names are the ones cardTable.ts finds out by the columns. */
const APPS: Source[] = [
  { id: 'piltover', name: 'Piltover Archive', sign: 'PA', kind: 'CSV', brings: ['foil', 'lang', 'cond'], how: 'piltover' },
  { id: 'rgg', name: 'riftbound.gg', sign: 'gg', kind: 'CSV', brings: ['foil'], how: 'plain' },
  { id: 'riftmana', name: 'RiftMana', sign: 'RM', kind: 'CSV', brings: ['foil', 'lang', 'cond'], how: 'plain' },
  { id: 'cardnexus', name: 'CardNexus', sign: 'CN', kind: 'CSV', brings: ['foil', 'lang', 'cond'], how: 'cardnexus' },
  { id: 'collectr', name: 'Collectr', sign: 'Co', kind: 'CSV', brings: ['foil', 'cond', 'paid'], how: 'collectr' },
  { id: 'tcgplayer', name: 'TCGplayer', sign: 'TCG', kind: 'CSV', brings: ['foil', 'lang', 'cond'], how: 'tcgplayer' },
  { id: 'riftcore', name: 'RiftCore', sign: 'RC', kind: 'CSV', brings: ['foil'], how: 'plain' },
  { id: 'openrift', name: 'OpenRift', sign: 'OR', kind: 'CSV', brings: ['foil', 'lang', 'cond'], how: 'openrift' },
  { id: 'srd', name: 'Super Rift Deck', sign: 'SRD', kind: 'CSV', brings: ['foil'], how: 'plain' },
]
const sign = (name: IconName) => <Icon name={name} size={18} />
const OWN: Source[] = [
  { id: 'sheet', sign: sign('table'), kind: 'Excel · Google Sheets', brings: DETAILS, how: 'sheet' },
  { id: 'other', sign: sign('globe'), kind: 'CSV', brings: DETAILS, how: 'other' },
  { id: 'text', sign: sign('list-plus'), kind: 'import.textKind', brings: ['foil'], how: 'text' },
]
const TEXT = '3 Inferna\n2x Traveling Merchant\n1 Vex, Gloomist foil\nOGN-111'

/** What the page holds. App.tsx keeps it, so nothing is lost in another tab. */
export type Importing = {
  /** The picked source. */
  source: string | null
  /** What was opened, null before that. */
  file: string | null
  parts: FilePart[]
  /** Cards picked for rows nobody could read, by `rowKey`. */
  picked: Record<string, Card>
  /** Instead of the collection, not on top of it. */
  instead: boolean
}
export const NO_IMPORT: Importing = { source: null, file: null, parts: [], picked: {}, instead: false }

const rowKey = (i: ListItem) => `${i.code ?? ''} ${i.name}`
const windowOpen = () => !!document.querySelector('.card-lightbox:not(.leaving)')

/** "*Inventory* > select all cards": between the stars stands what is on the buttons over there. The arrow never starts a
 *  line (word joiner). */
const Way = ({ text }: { text: string }) => <span>{text.split(' > ').map((part, i) => <Fragment key={i}>{i > 0 && <>{'\u2060'}<Icon name="chevron-right" size={12} /></>}{part.split('*').map((x, k) => (k % 2 ? <b key={k}>{x}</b> : x))}</Fragment>)}</span>

/**
 * "Import collection", for everybody who already keeps the collection somewhere else. On the left stands where it is, on
 * the right the place for its file, with the way to it once an app is picked. Nobody has to pick one: whose file it is
 * shows in its columns. Once it is read its cards lie on the left, dealt out of that place, and on the right stands what
 * becomes of them. Nothing is kept before the button there.
 */
export function ImportView({ lang, cards, prices, sets, collection, now, set, findCards, onOpenCard, onPaste, onBackup, onTake }: {
  lang: Lang
  cards: Card[]
  prices?: PriceBook['cards']
  /** All sets in their order. */
  sets: { id: string; name: string }[]
  collection: Collection
  now: Importing
  set: Dispatch<SetStateAction<Importing>>
  findCards: (q: string) => Card[]
  onOpenCard: (c: Card) => void
  /** The window for pasted lists. */
  onPaste: () => void
  onBackup: () => void
  /** `pics`: what could be seen of the cards, because they fly to their sets. */
  onTake: (items: ListItem[], instead: boolean, pics: Pic[]) => void
}) {
  const { file, parts, picked, instead } = now
  const source = [...APPS, ...OWN].find((s) => s.id === now.source)
  const nameOf = (s: Source) => s.name ?? t(lang, `import.${s.id}`)
  const byProduct = useMemo(() => new Map(cards.flatMap((c) => { const id = prices?.[c.id]?.cmId; return id ? [[String(id), c] as const] : [] })), [cards, prices])
  const faces = useMemo(() => setFaces(cards, 'OGN').slice(0, 3), [cards])

  const [over, setOver] = useState(false)
  const reading = useRef(false)
  const [trouble, setTrouble] = useState<'badFile' | 'noCards' | 'isBackup' | null>(null)
  const fan = useRef<HTMLSpanElement>(null)
  const found = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const search = useRef<HTMLInputElement>(null)

  async function open(files: { name: string; data: Blob }[]) {
    if (reading.current || !files.length) return
    reading.current = true
    setTrouble(null)
    const res = await readFiles(files, cards, byProduct)
    const backup = !res.parts.length && files.length === 1 && /\.json$/i.test(files[0].name) && typeof parseBackup(await files[0].data.text()) !== 'string'
    reading.current = false
    if (!res.parts.length) return setTrouble(backup ? 'isBackup' : res.readable ? 'noCards' : 'badFile')
    const from = [...(fan.current?.children ?? [])].map(spotOf)
    flushSync(() => set((prev) => ({ ...prev, file: files.length > 1 ? t(lang, 'import.files', { n: files.length }) : files[0].name, parts: res.parts, picked: {}, instead: false })))
    document.querySelector('.main')?.scrollTo(0, 0)
    if (!from.length) return
    const tiles = [...found.current!.querySelectorAll<HTMLElement>('.list-card')].slice(0, 16)
    const pics = new Map(tiles.map((el, i) => [{ id: '', src: el.querySelector('img')!.src, from: from[i % from.length] }, el]))
    void dealAll([...pics.keys()], (pic) => pics.get(pic)!)
  }

  // The whole window takes a file, and so does Ctrl+V, also for cells copied out of a table.
  const take = useRef(open)
  take.current = open
  useEffect(() => {
    const brings = (e: DragEvent) => !!e.dataTransfer?.types.includes('Files') && !windowOpen()
    const onOver = (e: DragEvent) => {
      if (!brings(e)) return
      e.preventDefault()
      e.dataTransfer!.dropEffect = 'copy'
      setOver(true)
    }
    const onLeave = (e: DragEvent) => { if (!e.relatedTarget) setOver(false) }
    const onDrop = (e: DragEvent) => {
      if (!brings(e)) return
      e.preventDefault()
      setOver(false)
      void take.current([...e.dataTransfer!.files].map((data) => ({ name: data.name, data })))
    }
    const onPasted = (e: ClipboardEvent) => {
      if (windowOpen() || (e.target as Element).closest('input, textarea')) return
      // Excel puts a picture of the cells beside them.
      const text = e.clipboardData?.getData('text/plain')
      const files = [...(e.clipboardData?.files ?? [])].map((data) => ({ name: data.name, data: data as Blob }))
      void take.current(text?.trim() ? [{ name: t(lang, 'import.clipboard'), data: new Blob([text]) }] : files)
    }
    const all = { dragenter: onOver, dragover: onOver, dragleave: onLeave, drop: onDrop, paste: onPasted } as Record<string, (e: never) => void>
    for (const [name, on] of Object.entries(all)) window.addEventListener(name, on as EventListener)
    return () => { for (const [name, on] of Object.entries(all)) window.removeEventListener(name, on as EventListener) }
  }, [lang])

  const items = useMemo(() => parts.flatMap((p) => (p.on ? p.read.items : [])).map((i) => (i.card || !picked[rowKey(i)] ? i : { ...i, card: picked[rowKey(i)] })), [parts, picked])
  const { shown, runes } = useMemo(() => { const { cards, runes } = forCollection(items); return { shown: cards, runes } }, [items])
  const lost = useMemo(() => {
    const rows = new Map<string, { key: string; item: ListItem; n: number }>()
    for (const item of items) if (!item.card) { const key = rowKey(item); rows.set(key, { key, item, n: (rows.get(key)?.n ?? 0) + item.qty }) }
    return [...rows.values()]
  }, [items])
  const groups = useMemo(() => sets.map((s) => ({ ...s, cards: shown.filter((c) => c.card.set === s.id).sort((a, b) => a.card.cn - b.card.cn || a.card.code.localeCompare(b.card.code)) })).filter((g) => g.cards.length), [shown, sets])
  const turns = useDeal(groups.flatMap((g) => g.cards.map(keyOf)))

  const sum = (list: { n: number }[]) => list.reduce((n, c) => n + c.n, 0)
  const n = sum(shown)
  const kinds = new Set(shown.map((c) => c.card.id))
  const eur = shown.reduce((s, { card, n, foil }) => s + (unitEur(prices?.[card.id], !!foil || isFoilOnly(card)) ?? 0) * n, 0)
  const mine = Object.values(collection).reduce((s, o) => s + ownedQty(o), 0)
  /** As many of it as in the file, or more: the same collection once more, most likely. */
  const there = [...kinds].filter((id) => ownedQty(collection[id]) >= sum(shown.filter((c) => c.card.id === id))).length
  const other = parts.reduce((s, p) => s + (p.on ? p.read.other : 0), 0)
  const apps = [...new Set(parts.map((p) => p.read.app))]
  const app = apps.length === 1 ? APPS.find((a) => a.name === apps[0]) : undefined
  const brings = DETAILS.filter((d) => items.some((i) => i[({ foil: 'foil', lang: 'lang', cond: 'cond', paid: 'buy' } as const)[d]]))

  /** The row whose card is being looked for by hand. */
  const [finding, setFinding] = useState<string | null>(null)
  const guesses = useRef(new Map<string, Card | undefined>())
  const guess = (name: string) => {
    if (!guesses.current.has(name)) guesses.current.set(name, nearestCard(cards, name))
    return guesses.current.get(name)
  }
  const rows = lost.slice(0, LINES).map((row) => ({ ...row, meant: guess(row.item.name) }))
  const clear = rows.filter((r) => r.meant)
  const pick = (all: [key: string, card: Card][]) => {
    setFinding(null)
    set((prev) => ({ ...prev, picked: { ...prev.picked, ...Object.fromEntries(all) } }))
  }

  const number = (x: number) => Math.round(x).toLocaleString(lang)
  const steps = source ? t(lang, `import.how.${source.how}`).split('\n') : []
  const choose = <input ref={input} type="file" multiple hidden accept=".csv,.tsv,.txt,.xlsx,.json" onChange={(e) => { const files = [...(e.target.files ?? [])].map((data) => ({ name: data.name, data })); e.target.value = ''; void open(files) }} />

  const tiles = (list: Source[]) => (
    <div className="imp-tiles">
      {list.map((s) => (
        <button key={s.id} type="button" className="imp-tile" aria-pressed={s === source} onClick={() => set((prev) => ({ ...prev, source: prev.source === s.id ? null : s.id }))}>
          <span className="imp-mark" aria-hidden>{s.sign}</span>
          <span><b>{nameOf(s)}</b><small>{s.kind.startsWith('import.') ? t(lang, s.kind) : s.kind}</small></span>
        </button>
      ))}
    </div>
  )

  return (
    <div className="imp-page">
      <div className="toolbar">
        <div className="grow">
          <h2 className="section-title">{t(lang, 'tab.import')}</h2>
          <p className="help" style={{ margin: 0 }}>{t(lang, 'import.sub')}</p>
        </div>
      </div>
      {file == null ? (
        <div key="from" className="imp sub-view">
          <div className="imp-from">
            <h3>{t(lang, 'import.apps')}</h3>
            {tiles(APPS)}
            <h3>{t(lang, 'import.own')}</h3>
            {tiles(OWN)}
          </div>
          <section className={`panel imp-drop${over ? ' over' : ''}`}>
            <Glide grow className="imp-hows">{source && (
              <div key={source.id} className="imp-how">
                <header>
                  <h3>{nameOf(source)}</h3>
                  <ul className="imp-brings">{DETAILS.map((d) => { const has = source.brings.includes(d); return <li key={d} className={has ? 'has' : undefined}><Icon name={has ? 'check' : 'minus'} size={11} />{t(lang, `import.brings.${d}`)}</li> })}</ul>
                </header>
                {(source.id === 'sheet' || source.id === 'other') && <Example lang={lang} />}
                {source.id === 'text' && <pre className="imp-text">{TEXT}</pre>}
                <ol>{steps.map((text, i) => <li key={text}><i className="imp-no">{i + 1}</i><Way text={text} /></li>)}</ol>
              </div>
            )}</Glide>
            <div className="imp-zone" onClick={(e) => { if (!(e.target as Element).closest('button')) input.current?.click() }}>
              <span ref={fan} className="imp-fan" aria-hidden>{faces.map((c) => <img key={c.id} src={cardThumb(c)} alt="" draggable={false} />)}</span>
              <b>{source && <i className="imp-no">{steps.length + 1}</i>}{t(lang, over ? 'import.letGo' : 'import.drop')}</b>
              {trouble ? (
                <p className="imp-trouble" role="alert">
                  <Icon name="alert" size={15} /><span>{t(lang, `import.${trouble}`)}</span>
                  {trouble === 'isBackup' && <button type="button" className="btn small" onClick={onBackup}>{t(lang, 'import.toBackup')}</button>}
                </p>
              ) : <span className="imp-kinds">{['CSV', 'Excel', 'TXT'].map((kind) => <kbd key={kind}>{kind}</kbd>)}</span>}
              <div>
                <button type="button" className={`btn${source?.id === 'text' ? '' : ' primary'}`} onClick={() => input.current?.click()}><Icon name="folder-open" />{t(lang, 'import.choose')}</button>
                <button type="button" className={`btn${source?.id === 'text' ? ' primary' : ''}`} onClick={onPaste}><Icon name="list-plus" />{t(lang, 'list.title')}</button>
              </div>
            </div>
          </section>
        </div>
      ) : (
        <div key="read" className="imp read">
          <div ref={found} className="imp-found">
            <Glide grow className="list-lost">{rows.length > 0 && (
              <section key="lost" className="list-miss">
                <h3>{t(lang, 'list.unknown')}<small>{lost.length}</small>{clear.length > 1 && <button type="button" className="btn small" onClick={() => pick(clear.map((r) => [r.key, r.meant!]))}><Icon name="check" />{t(lang, 'list.all', { n: clear.length })}</button>}</h3>
                <Glide as="ul" grow>{rows.map(({ key, item, n, meant }) => (
                  <li key={key} onKeyDown={(e) => { if (e.key === 'Escape') setFinding(null) }}>
                    <span className="imp-row"><span>{item.name}</span><small>{[`${n}×`, item.code].filter(Boolean).join(' · ')}</small></span>
                    {finding === key ? (
                      <CardFinder
                        lang={lang}
                        label={t(lang, 'import.find')}
                        field={search}
                        autoFocus
                        find={(q) => findCards(q).map((c) => ({ key: c.id, card: c, name: displayCardName(c), note: `${c.code} · ${c.setName}`, eur: unitEur(prices?.[c.id], isFoilOnly(c)) }))}
                        onPick={({ card }) => pick([[key, card]])}
                      />
                    ) : (
                      <span className="imp-fix">
                        {meant && (
                          <button type="button" className="list-meant" aria-label={t(lang, 'list.instead', { name: displayCardName(meant) })} {...peek(meant)} onClick={() => pick([[key, meant]])}>
                            <img src={cardThumb(meant)} alt="" decoding="async" /><span>{displayCardName(meant)}</span><Icon name="check" size={14} />
                          </button>
                        )}
                        <button type="button" className="btn small" aria-label={t(lang, 'import.find')} title={t(lang, 'import.find')} onClick={() => setFinding(key)}><Icon name="search" size={14} /></button>
                      </span>
                    )}
                  </li>
                ))}</Glide>
                {lost.length > LINES && <p>{t(lang, 'list.more', { n: lost.length - LINES })}</p>}
              </section>
            )}</Glide>
            {groups.map((g) => (
              <section key={g.id} className="imp-set">
                <h3><SetEmblem setId={g.id} />{g.name}<small>{sum(g.cards)}</small></h3>
                <Glide className="list-cards" grow>{g.cards.map((c) => listCard(lang, c, { turn: turns.get(keyOf(c)), onClick: () => onOpenCard(c.card) }))}</Glide>
              </section>
            ))}
          </div>
          <aside className={`panel imp-sum${over ? ' over' : ''}`}>
            <header>
              <span className="imp-mark" aria-hidden>{app?.sign ?? sign('table')}</span>
              <span><b>{app?.name ?? file}</b>{app && <small>{file}</small>}</span>
              <button type="button" className="btn small" onClick={() => { setFinding(null); set((prev) => ({ ...NO_IMPORT, source: prev.source })) }}>{t(lang, 'import.again')}</button>
            </header>
            {parts.length > 1 && <div className="imp-parts">{parts.map((p, i) => <button key={i} type="button" className={`chip ${p.on ? 'active' : ''}`} aria-pressed={p.on} onClick={() => set((prev) => ({ ...prev, parts: prev.parts.map((x, k) => (k === i ? { ...x, on: !x.on } : x)) }))}>{p.name}</button>)}</div>}
            <div className="imp-total">
              <p><b><RollingSum value={n} format={number} /></b> {cardWord(lang, n)}</p>
              {eur > 0 && <em><RollingSum value={eur} format={(x) => `~${fmtEur(lang, x)}`} /></em>}
              {kinds.size < n && <small>{t(lang, 'list.kinds', { n: number(kinds.size) })}</small>}
            </div>
            {brings.length > 0 && <ul className="imp-brings">{brings.map((d) => <li key={d} className="has"><Icon name="check" size={11} />{t(lang, `import.brings.${d}`)}</li>)}</ul>}
            <Glide as="ul" grow className="imp-notes">{[
              lost.length > 0 && <li key="lost" className="lost"><Icon name="alert" size={14} /><button type="button" onClick={() => document.querySelector('.main')?.scrollTo({ top: 0, behavior: 'smooth' })}>{t(lang, 'list.lost', { n: lost.length })}</button></li>,
              !instead && there > kinds.size / 2 && <li key="there" className="warn"><Icon name="alert" size={14} />{t(lang, 'import.have', { n: there })}</li>,
              runes.length > 0 && <li key="runes"><Icon name="minus" size={14} />{t(lang, 'import.runes', { n: sum(runes) })}</li>,
              other > 0 && <li key="other"><Icon name="minus" size={14} />{t(lang, 'import.else', { n: other })}</li>,
            ].filter(Boolean)}</Glide>
            {mine > 0 && (
              <div className="imp-mode">
                <div className="hand-seg" role="group">
                  {[false, true].map((x) => <button key={String(x)} type="button" className={x === instead ? 'active' : ''} aria-pressed={x === instead} onClick={() => set((prev) => ({ ...prev, instead: x }))}>{t(lang, x ? 'import.instead' : 'import.add')}</button>)}
                </div>
                <p><span>{t(lang, 'import.mine')}</span>{number(mine)}<Icon name="chevron-right" size={13} /><b><RollingSum value={instead ? n : mine + n} format={number} /></b></p>
              </div>
            )}
            <button type="button" className={`btn ${instead ? 'danger' : 'primary'}`} disabled={!n} onClick={() => onTake(items, instead, picsIn(found.current!))}>
              <Icon name={instead ? 'swap' : 'card-in'} />{instead ? t(lang, 'import.replace') : t(lang, 'import.take', { n: number(n), cardWord: cardWord(lang, n) })}
            </button>
          </aside>
        </div>
      )}
      {choose}
    </div>
  )
}

/** A table as the app reads it, with the headings it knows. */
function Example({ lang }: { lang: Lang }) {
  const [head, ...rows] = t(lang, 'import.example').split('\n').map((row) => row.split(';'))
  return (
    <figure className="imp-table">
      <table>
        <thead><tr>{head.map((x) => <th key={x}>{x}</th>)}</tr></thead>
        <tbody>{rows.map((row) => <tr key={row[0]}>{row.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
      </table>
      <figcaption>{t(lang, 'import.needs')}</figcaption>
    </figure>
  )
}
