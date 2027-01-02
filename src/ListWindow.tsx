import { useDeferredValue, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { cardThumb } from './cardImages'
import { copiesOf, nearestCard, type ListItem } from './cardList'
import { readCards } from './cardTable'
import { isFoilOnly, isPlainRune } from './collection'
import { displayCardName } from './deckHelpers'
import { Glide } from './Glide'
import { cardWord, fmtEur, t, type Lang } from './i18n'
import { Icon } from './Icon'
import { Count, picsIn, RollingSum, type Pic } from './motion'
import { peek } from './peek'
import type { Card } from './types'
import { EntryWindow } from './windows'

export type ListCard = { card: Card; n: number; foil?: boolean }
/** `of`: how many cards it takes. */
type Part = { id: string; title?: string; of?: number; cards: ListCard[] }

/** What a place makes of a list: what gets in, and what does not with the reason as its title. */
export type ListPlan = { parts: Part[]; out: Part[]; eur?: number }

/** A place in the app a list can go to: the collection, the cards for sale, a deck, somebody's entry. */
export type ListPlace = {
  name: string
  example: string
  plan: (items: ListItem[]) => ListPlan
  /** `pics`: what could be seen of the cards, because they fly to their place. */
  take: (items: ListItem[], text: string, pics: Pic[]) => void
  /** A deck: the cards whose place the list takes, and the reader for pictures of decks. */
  deck?: { cards: number; read: (picture: Blob) => Promise<{ text: string; unsure: string[] } | null> }
}

/** How many unknown lines are shown one by one. */
export const LINES = 30
export const keyOf = ({ card, foil }: ListCard) => `${card.id}${foil ? ' foil' : ''}`
/** A deck's Battlefields lie on their side here. The files of a few promos stand upright. */
const layDown = ({ currentTarget: img }: { currentTarget: HTMLImageElement }) => img.classList.toggle('bf-turned', img.naturalHeight > img.naturalWidth)

/** A list as the collection takes it: normal copies and foils of a card apart, and the plain runes it does not count. */
export function forCollection(items: ListItem[]) {
  const all = copiesOf(items)
  const cards: ListCard[] = all.filter((c) => !isPlainRune(c.card)).flatMap(({ card, qty, foil }) => (isFoilOnly(card) ? [{ card, n: qty + foil }] : [{ card, n: qty }, { card, n: foil, foil: true }]).filter((c) => c.n > 0))
  const runes: ListCard[] = all.filter((c) => isPlainRune(c.card)).map(({ card, qty, foil }) => ({ card, n: qty + foil }))
  return { cards, runes }
}

/** Cards that come together are dealt one after the other. The number stays with the card, or it would be dealt again. */
export function useDeal(keys: string[]) {
  const dealt = useRef(new Map<string, number>())
  const before = dealt.current
  let fresh = 0
  return (dealt.current = new Map(keys.map((key) => [key, before.get(key) ?? fresh++])))
}

/** A card of a list as a small picture with its count. `turn`: when it is dealt, `lies`: on its side. */
export const listCard = (lang: Lang, c: ListCard, { turn, unsure, lies, onClick }: { turn?: number; unsure?: boolean; lies?: boolean; onClick: () => void }) => (
  <button
    key={keyOf(c)}
    type="button"
    className={`list-card${unsure ? ' unsure' : ''}`}
    style={{ '--i': turn } as CSSProperties}
    data-card-id={c.card.id}
    aria-label={`${c.n}× ${displayCardName(c.card)}`}
    {...peek(c.card)}
    onClick={onClick}
  >
    <img src={cardThumb(c.card)} alt="" loading="lazy" decoding="async" draggable={false} onLoad={lies ? layDown : undefined} />
    {c.foil && <span className="flag foil-flag">{t(lang, 'qty.foil')}</span>}
    {c.n > 1 && <Count className="list-n" n={c.n}>×</Count>}
  </button>
)

/**
 * "Paste a list", the same window wherever cards can be added: the text on the left, what it is taken for on the right,
 * while somebody types. A line nobody can read is marked in both, and a click puts the card in its place that was most
 * likely meant. The cells of a table are read as well (cardTable.ts).
 */
export function ListWindow({ lang, cards, place, onClose }: { lang: Lang; cards: Card[]; place: ListPlace; onClose: () => void }) {
  const [text, setText] = useState('')
  const late = useDeferredValue(text)
  const items = useMemo(() => readCards(late, cards).items, [late, cards])
  const plan = useMemo(() => place.plan(items), [place, items])
  const n = plan.parts.reduce((sum, p) => sum + p.cards.reduce((s, c) => s + c.n, 0), 0)
  const field = useRef<HTMLTextAreaElement>(null)
  const marks = useRef<HTMLDivElement>(null)
  const found = useRef<HTMLDivElement>(null)

  // A line is not wrong as long as somebody is still typing it.
  const [caret, setCaret] = useState(-1)
  useEffect(() => {
    if (caret < 0) return
    const timer = window.setTimeout(() => setCaret(-1), 900)
    return () => window.clearTimeout(timer)
  }, [caret, text])
  // A row of a table can stand for normal copies and foils: it is one line all the same.
  const unknown = items.filter((i, k) => !i.card && i.from !== items[k - 1]?.from && !(caret >= i.from && !late.slice(i.from, caret).includes('\n')))
  /** What has to be put right of it: the line, in a table the cell with the name. */
  const placeOf = (i: ListItem) => i.cell ?? [i.from, i.to]

  const guesses = useRef(new Map<string, Card | undefined>())
  function guess({ name, section }: ListItem) {
    const key = `${section} ${name}`
    if (!guesses.current.has(key)) guesses.current.set(key, nearestCard(cards, name, section))
    return guesses.current.get(key)
  }
  // The same words twice are two lines.
  const names = new Map<string, number>()
  const lines = unknown.slice(0, LINES).map((item) => {
    const nth = names.get(item.name) ?? 0
    names.set(item.name, nth + 1)
    return { item, key: `${item.name} ${nth}`, meant: guess(item) }
  })
  const clear = lines.filter((l) => l.meant)

  /** Puts the meant cards into the text, through the field, so Ctrl+Z takes them out again. */
  function swap(all: typeof lines) {
    field.current!.focus()
    for (const { item, meant } of [...all].reverse()) {
      const [from, to] = placeOf(item)
      field.current!.setSelectionRange(from, to)
      document.execCommand('insertText', false, item.cell ? `"${displayCardName(meant!)}"` : `${item.qty} ${displayCardName(meant!)}${item.foil ? ' foil' : ''}`)
    }
    setCaret(-1)
  }

  /** Marks the place of a card in the text. */
  function show(item: ListItem) {
    const [from, to] = placeOf(item)
    const el = field.current!
    el.focus({ preventScroll: true })
    el.setSelectionRange(from, to)
    // The layer behind the field holds the same text in the same places, and there one can ask where it is.
    const walk = document.createTreeWalker(marks.current!, NodeFilter.SHOW_TEXT)
    let left = from
    while (walk.nextNode() && left > walk.currentNode.nodeValue!.length) left -= walk.currentNode.nodeValue!.length
    const range = new Range()
    range.setStart(walk.currentNode, left)
    el.scrollTop += range.getBoundingClientRect().top - el.getBoundingClientRect().top - el.clientHeight / 2
  }

  const [reading, setReading] = useState(false)
  const [failed, setFailed] = useState(false)
  const [unsure, setUnsure] = useState<string[]>([])
  const picture = useRef<HTMLInputElement>(null)
  async function read(file: Blob) {
    setReading(true)
    setFailed(false)
    const res = await place.deck!.read(file).catch(() => null)
    setReading(false)
    setFailed(!res)
    if (res) { setText(res.text); setUnsure(res.unsure) }
  }

  function take() {
    const now = text === late ? items : readCards(text, cards).items
    if (place.plan(now).parts.length) place.take(now, text, [...found.current!.querySelectorAll('.list-part:not(.out)')].flatMap(picsIn))
  }

  const turns = useDeal([...plan.parts, ...plan.out].flatMap((p) => p.cards.map((c) => `${p.id} ${keyOf(c)}`)))

  const part = ({ id, title, of, cards }: Part, out = false) => {
    const has = cards.reduce((sum, c) => sum + c.n, 0)
    return (
    <section key={id} className={`list-part${out ? ' out' : ''}`} data-part={id}>
      {title && <h3>{title}<small className={has === of ? 'full' : undefined}>{of ? <><Count n={has} />/{of}</> : <Count n={has} />}</small></h3>}
      <Glide className="list-cards" grow>{!cards.length ? <i key="slot" className="list-slot" /> : cards.map((c) => listCard(lang, c, {
        turn: turns.get(`${id} ${keyOf(c)}`),
        unsure: unsure.includes(displayCardName(c.card)),
        lies: id === 'battlefield',
        onClick: () => { const item = items.find((i) => i.card === c.card); if (item) show(item) },
      }))}</Glide>
    </section>
    )
  }

  return (
    <EntryWindow
      lang={lang}
      titleId="list-title"
      className="list-box"
      entered={text}
      onClose={onClose}
      actions={(
        <>
          <p className="list-sum">
            {n > 0 && <b><Count n={n} /> {cardWord(lang, n)}</b>}
            {n > 0 && !!plan.eur && <>· <RollingSum value={plan.eur} format={(eur) => `~${fmtEur(lang, eur)}`} /></>}
            {n > 0 && !!place.deck?.cards && <small>{t(lang, 'list.replaces', { n: place.deck.cards, cardWord: cardWord(lang, place.deck.cards) })}</small>}
          </p>
          <button type="button" className="btn small" onClick={onClose}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
          <button type="button" className="btn small primary" disabled={!n} title={t(lang, 'list.keys')} onClick={take}>
            <Icon name={place.deck ? 'check' : 'plus'} />
            {place.deck ? t(lang, place.deck.cards ? 'list.deckReplace' : 'list.deckNew') : t(lang, 'list.add')}
          </button>
        </>
      )}
    >
      <h2 id="list-title">{t(lang, 'list.title')} <small>{place.name}</small></h2>
      <div className="list-body" onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); take() } }}>
        <div className="list-in">
          <div className="list-text">
            <div ref={marks} className="list-marks" aria-hidden>
              {unknown.map(placeOf).map(([from, to], k) => [late.slice(k ? placeOf(unknown[k - 1])[1] : 0, from), <mark key={k}>{late.slice(from, to)}</mark>])}
              {late.slice(unknown.length ? placeOf(unknown.at(-1)!)[1] : 0)}{'\n'}
            </div>
            <textarea
              ref={field}
              autoFocus
              spellCheck={false}
              aria-label={t(lang, 'list.title')}
              placeholder={place.example}
              value={text}
              onChange={(e) => {
                const typed = /^(insertText|deleteContent)/.test((e.nativeEvent as InputEvent).inputType)
                setCaret(typed ? e.target.selectionStart : -1)
                setText(e.target.value)
              }}
              onScroll={(e) => { marks.current!.scrollTop = e.currentTarget.scrollTop }}
              onPaste={(e) => {
                const file = place.deck && [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
                if (!file) return
                e.preventDefault()
                void read(file)
              }}
            />
          </div>
          {place.deck && (
            <>
              <button type="button" className="btn small" disabled={reading} title={t(lang, 'decks.imageHint')} onClick={() => picture.current?.click()}>
                <Icon name="image" />{t(lang, reading ? 'decks.imageBusy' : 'decks.imageBtn')}
              </button>
              <input ref={picture} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void read(file) }} />
              {failed && <p className="list-note" role="status">{t(lang, 'decks.imageFail')}</p>}
            </>
          )}
        </div>
        <div ref={found} className="list-found">
          <Glide grow className="list-lost">{unknown.length > 0 && (
            <section key="lost" className="list-miss">
              <h3>{t(lang, 'list.unknown')}<small>{unknown.length}</small>{clear.length > 1 && <button type="button" className="btn small" onClick={() => swap(clear)}><Icon name="check" />{t(lang, 'list.all', { n: clear.length })}</button>}</h3>
              <Glide as="ul" grow>{lines.map((l) => (
                <li key={l.key}>
                  <button type="button" className="list-line" title={t(lang, 'list.show')} onClick={() => show(l.item)}>{l.item.name}</button>
                  {l.meant && (
                    <button type="button" className="list-meant" aria-label={t(lang, 'list.instead', { name: displayCardName(l.meant) })} {...peek(l.meant)} onClick={() => swap([l])}>
                      <img src={cardThumb(l.meant)} alt="" decoding="async" />{displayCardName(l.meant)}<Icon name="check" size={14} />
                    </button>
                  )}
                </li>
              ))}</Glide>
              {unknown.length > LINES && <p>{t(lang, 'list.more', { n: unknown.length - LINES })}</p>}
            </section>
          )}</Glide>
          {plan.parts.map((p) => part(p))}
          {plan.out.map((p) => part(p, true))}
          {!n && !unknown.length && !plan.out.length && (
            <div className={`list-none${reading ? ' busy' : ''}`}>
              <span aria-hidden><i /><i /><i /></span>
              <p>{t(lang, reading ? 'decks.imageBusy' : 'list.empty')}</p>
            </div>
          )}
        </div>
      </div>
    </EntryWindow>
  )
}
