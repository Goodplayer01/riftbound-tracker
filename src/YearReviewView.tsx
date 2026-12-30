/** The year page by page: one number each, lit by the user's own cards, and a picture to share at the end. */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { cardThumb, layeredArtBackground, preloadArt } from './cardImages'
import { fmtSignedEur } from './CopyEditor'
import { displayCardName } from './deckHelpers'
import { downloadSharePng } from './deckScreenshot'
import type { GameRecord } from './games'
import { Icon } from './Icon'
import { fmtEur, t, type Lang } from './i18n'
import { Thumb, pct } from './MatchupView'
import type { Card } from './types'
import type { Moved, YearPage, YearReview } from './yearReview'
import { factText, longDay, placeText, renderYearImage } from './yearReviewImage'

const vars = (v: Record<`--${string}`, string | number>) => v as CSSProperties
const localeOf = (lang: Lang) => (lang === 'de' ? 'de-DE' : 'en-GB')
const num = (lang: Lang, n: number) => n.toLocaleString(localeOf(lang))
/** "24. Dezember" from a day or a time stamp, never broken over two lines. */
const dayText = (lang: Lang, at: string) => new Date(at.length === 10 ? `${at}T12:00:00` : at).toLocaleDateString(localeOf(lang), { day: 'numeric', month: 'long' }).replace(' ', '\u00a0')
const monthText = (lang: Lang, month: number, style: 'long' | 'short') => new Date(2000, month).toLocaleDateString(localeOf(lang), { month: style })
const listText = (lang: Lang, parts: string[]) => new Intl.ListFormat(localeOf(lang)).format(parts)
/** "1 Sieg", "3 Siege": one of something has its own text. */
const countText = (lang: Lang, key: string, n: number, more = {}) => t(lang, n === 1 ? `${key}.1` : key, { n: num(lang, n), ...more })
const recordWords = (lang: Lang, r: GameRecord) => listText(lang, (['wins', 'losses', 'draws'] as const).flatMap((k) => (r[k] ? countText(lang, `year.${k}`, r[k]) : [])))

/** The year with every digit as a window onto one of the cards. */
function YearDigits({ year, cards, artOf }: { year: number; cards: Card[]; artOf: (c?: Card) => string | undefined }) {
  return (
    <span className="yr-digits" aria-hidden>
      {[...String(year)].map((d, i) => <span key={i} style={vars({ '--art': artOf(cards[i % cards.length]) ?? 'none' })}>{d}</span>)}
    </span>
  )
}

/** The big number of a page. It shrinks with its length (dots, commas and spaces count half), so it always fits. */
function Big({ text }: { text: string }) {
  return <span className="yr-big" style={vars({ '--len': Math.max(3, text.length - (text.match(/[.,'’\s]/g)?.length ?? 0) / 2) })}>{text}</span>
}

function ArtCard({ c, onOpen, at = 0 }: { c: Card; onOpen: (c: Card) => void; at?: number }) {
  const name = displayCardName(c)
  return <button type="button" className="yr-card" style={{ backgroundImage: layeredArtBackground(c), ...vars({ '--x': at }) }} title={name} aria-label={name} onClick={() => onOpen(c)} />
}

/** The first card in the middle, the next ones to its right and left behind it. */
function Fan({ cards, onOpen, small }: { cards: Card[]; onOpen: (c: Card) => void; small?: boolean }) {
  const half = cards.length % 2 ? 0 : 0.5
  return (
    <div className={`yr-fan${small ? ' small' : ''}`}>
      {cards.map((c, i) => <ArtCard key={c.id} c={c} onOpen={onOpen} at={(i % 2 ? 1 : -1) * (half ? Math.floor(i / 2) + half : Math.ceil(i / 2))} />)}
    </div>
  )
}

/** Every match as a dot in the order they were played, the longest run of wins on one band. */
function Results({ lang, page }: { lang: Lang; page: Extract<YearPage, { kind: 'record' }> }) {
  const { results, run, record } = page
  const cols = Math.max(5, Math.ceil(Math.sqrt(results.length * 1.3)))
  const end = run ? run.start + run.n - 1 : -1
  const inRun = (i: number) => !!run && i >= run.start && i <= end
  const rows = Math.ceil(results.length / cols)
  return (
    <div className="yr-results" style={vars({ '--cols': cols, '--rows': rows })}>
      <svg viewBox={`0 0 ${cols} ${rows}`} aria-hidden>
        {run && Array.from({ length: rows }, (_, y) => {
          const a = Math.max(run.start, y * cols)
          const b = Math.min(end, y * cols + cols - 1)
          return a <= b && <line key={y} className="yr-run" x1={a - y * cols + 0.5} x2={b - y * cols + 0.501} y1={y + 0.5} y2={y + 0.5} />
        })}
        {results.map((r, i) => (
          <circle key={i} className={`${r}${inRun(i) ? ' run' : ''}`} cx={(i % cols) + 0.5} cy={Math.floor(i / cols) + 0.5} r={r === 'draw' ? 0.11 : 0.27} style={vars({ '--i': i / results.length })} />
        ))}
      </svg>
      <p className="yr-key">
        {(['win', 'loss', 'draw'] as const).map((r) => record[({ win: 'wins', loss: 'losses', draw: 'draws' } as const)[r]] > 0 && <span key={r}><i className={r} />{t(lang, `games.${r}`)}</span>)}
        {run && <span><i className="run" />{t(lang, 'year.runKey')}</span>}
      </p>
    </div>
  )
}

/** Everybody at the event in rings around the first place, the better ones further in; the user is the lit one. */
function Field({ rank, of }: { rank: number; of: number }) {
  const rings = Math.ceil(Math.sqrt((of - 1) / 3 + 0.25) - 0.5)
  const spots = [{ cx: 0, cy: 0 }]
  for (let ring = 1; ring <= rings; ring++) {
    // Each ring gets its share by length, the last one what is left.
    const n = ring < rings ? Math.round(((of - 1) * 2 * ring) / (rings * (rings + 1))) : of - spots.length
    for (let i = 0; i < n; i++) {
      const a = (i / n + ring * 0.13) * 2 * Math.PI
      spots.push({ cx: ring * 1.8 * Math.sin(a), cy: ring * -1.8 * Math.cos(a) })
    }
  }
  const me = spots[rank - 1]
  const r = rings * 1.8 + 0.6
  return (
    <svg className="yr-field" viewBox={`${-r} ${-r} ${2 * r} ${2 * r}`} aria-hidden>
      <defs><radialGradient id="yr-halo"><stop stopColor="var(--primary)" stopOpacity=".7" /><stop offset="1" stopColor="var(--primary)" stopOpacity="0" /></radialGradient></defs>
      {Array.from({ length: rings }, (_, i) => <circle key={i} className="ring" r={(i + 1) * 1.8} />)}
      {spots.map((s, i) => i !== rank - 1 && <circle key={i} className="other" {...s} r={0.42} style={vars({ '--i': i / of })} />)}
      <circle {...me} r={1.7} fill="url(#yr-halo)" />
      <circle className="me" {...me} r={0.6} />
    </svg>
  )
}

/** What today's cards cost over the year, stretched to its box. */
function PriceLine({ lang, line }: { lang: Lang; line: { at: string; eur: number }[] }) {
  const last = line[line.length - 1]
  const from = Date.parse(line[0].at)
  const lo = Math.min(...line.map((p) => p.eur))
  const span = Math.max(...line.map((p) => p.eur)) - lo || 1
  const y = (eur: number) => 92 - ((eur - lo) / span) * 80
  const path = line.map((p, i) => `${i ? 'L' : 'M'}${(((Date.parse(p.at) - from) / (Date.parse(last.at) - from)) * 100).toFixed(2)},${y(p.eur).toFixed(2)}`).join(' ')
  return (
    <div className="yr-chart">
      <div className="yr-chart-box">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <path d={`${path} L100,100 L0,100 Z`} className="value-area" />
          <path d={path} className="value-line" />
        </svg>
        <i style={{ top: `${y(last.eur)}%` }} />
      </div>
      <p>{[line[0], last].map((p) => <span key={p.at}><b>{fmtEur(lang, p.eur)}</b>{dayText(lang, p.at)}</span>)}</p>
    </div>
  )
}

type PageText = { title: string; big?: string; body: ReactNode; note?: string; art?: ReactNode }

/** A page of two halves. One alone is the whole page, so its title is the page's. */
function halves(title: string, sides: ({ title: string; body: ReactNode } | null)[]): PageText {
  const there = sides.flatMap((s) => s ?? [])
  const both = there.length > 1
  return {
    title: both ? title : there[0].title,
    body: <div className="yr-two">{there.map((s) => <div key={s.title}>{both && <h3>{s.title}</h3>}{s.body}</div>)}</div>,
  }
}

/** What a page says and what it shows beside it. */
function pageText(lang: Lang, p: YearPage, onOpen: (c: Card) => void): PageText {
  switch (p.kind) {
    case 'matches': {
      const { busiest: { months, n, all } } = p
      const month = listText(lang, months.map((m) => monthText(lang, m, 'long')))
      return {
        title: t(lang, 'year.matches'),
        big: num(lang, p.n),
        body: (
          <>
            <p>{p.official ? countText(lang, 'year.official', p.events) : t(lang, 'year.logged')}</p>
            {months.length < 3 && <p>{t(lang, all ? 'year.busyAll' : months.length > 1 ? 'year.busy2' : 'year.busy', { month, n: num(lang, n) })}</p>}
          </>
        ),
        note: p.official ? t(lang, p.since ? 'year.sourceSince' : 'year.source', { date: longDay(lang, '2026-09-26') }) : undefined,
        art: p.months.length > 1 && (
          <div className="yr-months" aria-hidden>
            {p.months.map((m, i) => (
              <div key={m.month} className={m.n === n ? 'on' : undefined} style={vars({ '--h': m.n / n, '--i': i })}>
                <b>{m.n > 0 && num(lang, m.n)}</b><i /><span>{monthText(lang, m.month, 'short')}</span>
              </div>
            ))}
          </div>
        ),
      }
    }
    case 'record':
      return {
        title: t(lang, 'games.winRate'),
        big: pct(p.record.wr),
        body: (
          <>
            <p>{recordWords(lang, p.record)}.</p>
            {p.run && <p>{t(lang, p.run.from === p.run.to ? 'year.runDay' : 'year.run', { n: num(lang, p.run.n), from: dayText(lang, p.run.from), to: dayText(lang, p.run.to) })}</p>}
          </>
        ),
        note: p.record.draws ? t(lang, 'year.drawNote') : undefined,
        art: <Results lang={lang} page={p} />,
      }
    case 'finish':
      return {
        title: t(lang, 'year.finish'),
        big: placeText(lang, p.rank),
        body: (
          <>
            <p>{t(lang, 'year.placeOf', { n: num(lang, p.of) })}</p>
            <p>{[p.name, p.store, dayText(lang, p.at)].filter(Boolean).join(' · ')}</p>
          </>
        ),
        note: p.times > 1 ? t(lang, 'year.placeTimes', { n: p.times }) : undefined,
        art: <Field rank={p.rank} of={p.of} />,
      }
    case 'people': {
      // Both names in one size: by the longest word, or half of a long name, which then takes two lines.
      const len = Math.max(8, ...[p.store?.name, p.opp?.name].flatMap((x) => (x ? [x.length / 2, ...x.split(' ').map((w) => w.length)] : [])))
      const side = (title: string, name: string, line: string) => ({ title, body: <><span className="yr-big name" style={vars({ '--len': len })}>{name}</span><p>{line}</p></> })
      return halves(t(lang, 'year.people'), [
        p.store && side(t(lang, 'year.store'), p.store.name, t(lang, 'year.storeLine', { n: num(lang, p.store.n) })),
        p.opp && side(t(lang, 'year.opp'), p.opp.name, t(lang, 'year.oppLine', { n: num(lang, p.opp.record.n), record: recordWords(lang, p.opp.record) })),
      ])
    }
    case 'legend': {
      const [name, ...title] = p.name.split(', ')
      return {
        title: t(lang, 'year.legend'),
        big: name,
        body: (
          <>
            {title.length > 0 && <p className="yr-sub">{title.join(', ')}</p>}
            <p>{t(lang, p.n === p.of ? 'year.legendAll' : 'year.legendOf', { n: num(lang, p.n), of: num(lang, p.of) })}</p>
            {p.deck && <p>{t(lang, p.deck.always ? 'year.deck' : 'year.deckMost', { deck: p.deck.name })}</p>}
            {p.best && <p>{t(lang, 'year.best', { opp: p.best.opp, record: recordWords(lang, p.best.record) })}</p>}
          </>
        ),
        art: p.card && <Fan cards={[p.card]} onOpen={onOpen} />,
      }
    }
    case 'collection':
      return {
        title: t(lang, 'year.cards'),
        big: num(lang, p.copies),
        body: (
          <>
            <p>{t(lang, p.prints < p.copies ? 'year.cardsLine' : 'year.cardsAll', { n: num(lang, p.prints) })}</p>
            {p.eur > 0 && <p>{t(lang, 'year.cardsEur', { eur: fmtEur(lang, p.eur)! })}</p>}
            {p.top[0] && <p>{t(lang, 'year.cardsTop', { card: displayCardName(p.top[0].card), eur: fmtEur(lang, p.top[0].eur)! })}</p>}
          </>
        ),
        art: p.top.length > 0 && <Fan cards={p.top.map((w) => w.card)} onOpen={onOpen} />,
      }
    case 'prices': {
      const [first, last] = [p.line[0], p.line[p.line.length - 1]]
      const { riser } = p
      const some = p.counted < p.copies
      return {
        title: t(lang, 'year.prices'),
        big: fmtSignedEur(lang, last.eur - first.eur),
        body: (
          <p>{t(lang, some ? 'year.pricesLineSome' : 'year.pricesLine', {
            n: num(lang, p.counted), of: num(lang, p.copies), from: dayText(lang, first.at), before: fmtEur(lang, first.eur)!, to: dayText(lang, last.at), after: fmtEur(lang, last.eur)!,
          })}</p>
        ),
        note: `${t(lang, 'year.pricesNote')}${some ? ` ${t(lang, p.rest >= 1 ? 'year.pricesRestEur' : 'year.pricesRest', { eur: fmtEur(lang, p.rest)! })}` : ''}`,
        art: (
          <div className="yr-prices">
            <PriceLine lang={lang} line={p.line} />
            {riser && (
              <button type="button" className="yr-riser" onClick={() => onOpen(riser.card)}>
                <Thumb c={riser.card} />
                <span><small>{t(lang, 'year.riser')}</small><b>{displayCardName(riser.card)}{riser.foil && ' (Foil)'}</b><span>{t(lang, 'year.riserLine', { from: fmtEur(lang, riser.from)!, to: fmtEur(lang, riser.eur)! })}</span></span>
              </button>
            )}
          </div>
        ),
      }
    }
    case 'moves': {
      const side = (title: string, m: Moved, note: string) => ({
        title,
        body: (
          <>
            <Big text={num(lang, m.n)} />
            <p>{countText(lang, m.eur > 0 ? 'year.movesFor' : 'year.movesPlain', m.n, { eur: fmtEur(lang, m.eur)! })}</p>
            {m.cards.length > 0 && <Fan cards={m.cards} onOpen={onOpen} small />}
            <p className="yr-note">{note}{m.open > 0 && ` ${t(lang, 'year.movesOpen', { n: num(lang, m.open) })}`}</p>
          </>
        ),
      })
      return halves(t(lang, 'year.moves'), [p.bought && side(t(lang, 'year.in'), p.bought, t(lang, 'year.inNote')), p.sold && side(t(lang, 'year.out'), p.sold, t(lang, 'year.outNote'))])
    }
  }
}

/** The card whose art lights a page: the one it is about, else the next of the user's cards. */
function lightOf(review: YearReview, i: number): Card | undefined {
  const p = review.pages[i - 1]
  const own = p?.kind === 'legend' ? p.card : p?.kind === 'collection' ? p.top[0]?.card : p?.kind === 'prices' ? p.riser?.card : p?.kind === 'moves' ? (p.bought ?? p.sold)?.cards[0] : undefined
  return own ?? (i > review.pages.length ? review.top : review.lights[i % review.lights.length])
}

export function YearReviewView({ lang, review, onOpenCard, onClose }: {
  lang: Lang
  review: YearReview
  onOpenCard: (c: Card) => void
  onClose: () => void
}) {
  const [at, setAt] = useState(0)
  const [image, setImage] = useState<string | null>()
  const [copied, setCopied] = useState<boolean>()
  const stage = useRef<HTMLDivElement>(null)
  const last = review.pages.length + 1
  const here = Math.min(at, last)
  const lights = useMemo(() => Array.from({ length: last + 1 }, (_, i) => lightOf(review, i)), [review, last])

  useEffect(() => stage.current?.focus(), [])

  // The art of every page in advance, so none of them comes up empty.
  useEffect(() => {
    for (const c of [...review.lights.slice(0, 4), ...lights]) preloadArt(c?.image)
  }, [review, lights])

  // The picture is drawn after the opening animation: it takes a moment and should not stutter into it.
  useEffect(() => {
    let alive = true
    const timer = window.setTimeout(() => {
      renderYearImage(review, lang).catch(() => null).then((url) => { if (alive) setImage(url) })
    }, 1500)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [review, lang])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelectorAll('.card-lightbox:not(.leaving)').length > 1) return
      const step = { ArrowRight: 1, d: 1, ArrowLeft: -1, a: -1 }[e.key.length === 1 ? e.key.toLowerCase() : e.key]
      if (e.key === 'Escape') onClose()
      else if (step) setAt(Math.max(0, Math.min(last, here + step)))
    }
    // Capturing: the card detail on top closes with the same Escape, and this has to look before it is gone.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [here, last, onClose])

  async function copy() {
    if (!image) return
    try {
      setCopied((await window.riftbound?.copyImage(image))?.ok === true)
    } catch {
      setCopied(false)
    }
  }

  function start() {
    setAt(1)
    // Its button is gone with the cover: keep the focus in the dialog.
    stage.current?.focus()
  }

  const page = here > 0 && here < last ? pageText(lang, review.pages[here - 1], onOpenCard) : null
  return (
    <div className="card-lightbox yr-stage" role="dialog" aria-modal="true" aria-labelledby="yr-title" tabIndex={-1} ref={stage}>
      {lights.map((c, i) => c && <div key={i} className={`yr-light${i === here ? ' on' : ''} ${i === 0 ? 'cover' : review.pages[i - 1]?.kind ?? 'share'}`} style={{ backgroundImage: `url("${cardThumb(c)}")` }} aria-hidden />)}

      <div aria-live="polite">
        <div className={`yr-page${here === 0 ? ' yr-cover' : page && !page.art ? ' yr-solo' : ''}`} key={here}>
          {here === 0 && (
            <>
              <p className="yr-kicker">{t(lang, 'year.title')}</p>
              <h2 id="yr-title" aria-label={`${t(lang, 'year.title')} ${review.year}`}><YearDigits year={review.year} cards={review.lights} artOf={layeredArtBackground} /></h2>
              <p className="yr-intro">{t(lang, 'year.intro')}{review.running && ` ${t(lang, 'year.asOf', { date: longDay(lang, review.today) })}.`}</p>
              <button type="button" className="btn primary yr-start" onClick={start}>{t(lang, 'year.start')}<Icon name="chevron-right" /></button>
              <p className="yr-note">{t(lang, 'year.private')}</p>
            </>
          )}
          {page && (
            <>
              <div className="yr-text">
                <h2 id="yr-title" className="yr-kicker">{page.title}</h2>
                {page.big && <Big text={page.big} />}
                <div className="yr-say">{page.body}</div>
                {page.note && <p className="yr-note">{page.note}</p>}
              </div>
              {page.art && <div className="yr-art">{page.art}</div>}
            </>
          )}
          {here === last && (
            <>
              <div className="yr-text">
                <p className="yr-kicker">{t(lang, 'year.share')}</p>
                <h2 id="yr-title" className="yr-big words">{t(lang, 'year.shareTitle')}</h2>
                <div className="yr-say"><p>{t(lang, 'year.shareHelp')}</p></div>
                <div className="yr-actions">
                  <button type="button" className="btn primary" disabled={!image} onClick={() => void copy()}><Icon name="copy" />{t(lang, 'year.copy')}</button>
                  <button type="button" className="btn" disabled={!image} onClick={() => downloadSharePng(image!, `riftbound-${review.year}.png`)}><Icon name="download" />{t(lang, 'decks.shareSave')}</button>
                </div>
                <div role="status">
                  {(copied != null || image === null) && (
                    <p className={`deck-share-status ${copied ? 'ok' : 'fail'}`}><Icon name={copied ? 'check' : 'x'} size={14} />{t(lang, image === null ? 'decks.shareFail' : copied ? 'decks.shareCopied' : 'decks.shareCopyFail')}</p>
                  )}
                </div>
              </div>
              <div className="yr-art"><div className="yr-picture">{image && <img src={image} alt={t(lang, 'year.shareTitle')} />}</div></div>
            </>
          )}
        </div>
      </div>

      <button type="button" className="yr-round yr-close no-drag" aria-label={t(lang, 'decks.shareClose')} title={t(lang, 'decks.shareClose')} onClick={onClose}><Icon name="x" /></button>
      <nav className="yr-nav" aria-label={t(lang, 'year.title')}>
        <button type="button" className="yr-round" aria-label={t(lang, 'year.prev')} disabled={here === 0} onClick={() => setAt(here - 1)}><Icon name="chevron-left" size={18} /></button>
        <span className="yr-dots">
          {lights.map((_, i) => <button key={i} type="button" aria-label={t(lang, 'year.pageOf', { n: i + 1, of: last + 1 })} aria-current={i === here ? 'page' : undefined} onClick={() => setAt(i)} />)}
        </span>
        <button type="button" className="yr-round" aria-label={t(lang, 'year.next')} disabled={here === last} onClick={() => setAt(here + 1)}><Icon name="chevron-right" size={18} /></button>
      </nav>
    </div>
  )
}

/** Overview banner around the turn of the year. */
export function YearBanner({ lang, review, onOpen, onDismiss }: { lang: Lang; review: YearReview; onOpen: () => void; onDismiss: () => void }) {
  // The full art would only flicker at this size.
  const thumb = (c?: Card) => c && `url("${cardThumb(c)}")`
  return (
    <section className="panel yr-banner" aria-label={`${t(lang, 'year.title')} ${review.year}`}>
      {review.lights[0] && <span className="ambient" aria-hidden style={{ backgroundImage: thumb(review.lights[0]) }} />}
      <YearDigits year={review.year} cards={review.lights} artOf={thumb} />
      <div className="grow">
        <b>{t(lang, 'year.title')}</b>
        <span className="sub">{review.facts.slice(0, 3).map((f) => factText(lang, f).join(' ')).join(' · ')}</span>
      </div>
      <button type="button" className="btn" onClick={onOpen}>{t(lang, 'year.start')}<Icon name="chevron-right" /></button>
      <button type="button" className="btn ghost icon" aria-label={t(lang, 'year.dismiss')} title={t(lang, 'year.dismiss')} onClick={onDismiss}><Icon name="x" /></button>
    </section>
  )
}
