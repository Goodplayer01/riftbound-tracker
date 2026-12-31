import { memo, useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent as ReactDragEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode, type RefObject } from 'react'
import { fetchRemotePrices, loadBundledPrices, loadCachedPrices, newerPriceBook } from './prices'
import type { BorrowedCard, BorrowedGroup, Card, Catalog, Deck, DeckSection, Owned, PriceBook, PriceEntry, SidePlan } from './types'
import { flushSync } from 'react-dom'
import { backupOnce, loadAlertsSeen, loadBorrowed, loadCollection, loadCopies, loadDeckGifts, loadBanner, loadDecks, loadDeckGroups, loadDeckVersions, loadMyEventsFile, loadNoted, loadOfficialFile, loadOldEvents, loadRecordsFile, saveRecordsFile, loadPlayer, loadRulingsFile, oldPlayerName, loadSaleAsks, loadSales, loadSoldLog, loadWish, loadWishTargets, saveAlertsSeen, saveBanner, saveBorrowed, saveCollection, saveCopies, saveDeckGifts, saveDeckGroups, saveDecks, saveDeckVersions, saveMyEventsFile, saveNoted, saveOfficialFile, savePlayer, saveRulingsFile, saveSaleAsks, saveSales, saveSoldLog, saveWish, saveWishTargets, type Collection } from './storage'
import { ownedQty, saleSplit } from './collection'
import { fmtEur, loadLang, saveLang, t, type Lang } from './i18n'
import { autoBackup, BackupView, importJustDone } from './BackupView'
import { RulesView } from './RulesView'
import { publicAsset, powerText, RulesText, RUNE_ICON } from './RulesText'
import { MatchupView } from './MatchupView'
import { isEmptyPlan, swapLines } from './sideboard'
import { HomeView, type HomeTarget } from './HomeView'
import type { BannerLegend, OfficialState } from './HomeHero'
import { bannerFor, bannerPrints } from './bannerArt'
import { BannerPicker } from './BannerPicker'
import { HomeSetup, type SetupAim } from './HomeSetup'
import { Ambient } from './Ambient'
import { DeckLine, type DeckInfo } from './DeckLine'
import { LegendArt } from './LegendArt'
import { RIOT_START, allMatches, loadOfficial, type OfficialFile, type OfficialPlayer } from './official'
import { ReleaseNotes } from './ReleaseNotesDialog'
import { DeckStatsView } from './DeckStatsView'
import { recordsBy } from './games'
import { SearchInput } from './SearchInput'
import { SET_RGB, SetEmblem } from './SetEmblem'
import { raritySlug, SetCounts, setRest, SetRings, SetShelf, type RarityProgress, type SetProgress } from './SetsView'
import {
  detectKeywordsInText,
  keywordsForCard,
  setCardKeywordBook,
  type CardKeywordBook,
} from './keywords'
import { parseBulkTokens, resolveToken } from './parseBulk'
import { formatBorrowList, isLentList, parseBorrowList, settleBorrowed } from './borrowList'
import {
  SECTION_CAPS,
  SECTION_LABEL,
  SPLIT_SECTIONS,
  copiesBySection,
  copyName,
  SECTION_ORDER,
  isDeckComplete,
  canAddToSection,
  cardFitsSection,
  cardMatchesLegendDomains,
  deckTotalQtyById,
  coverDeckLines,
  displayCardName,
  getLegendDomains,
  hasLegend,
  inferSection,
  isLegendSwapState,
  isSingleSlotSection,
  legendCoversRequiredDomains,
  matchCardByName,
  migrateDeck,
  parseDeckImport,
  requiredDomainsFromDeck,
  sanitizeDeckCards,
  sectionCount,
  sectionNeedsLegend,
  sectionOf,
  cardKey,
  groupPrints,
  swapPrint,
  copiesToMove,
  givenCopies,
  type DeckGift,
  startSection,
} from './deckHelpers'
import { banStatus, type BanStatus } from './banlist'
import { cardMatchesDomains, moveDeckTo } from './domainMatch.ts'
import { dropDeck, groupDecks, inListOrder, withGroup, type DeckGroup } from './deckGroups'
import { Grip, GroupHead, GroupMenu } from './GroupHead'
import { HoverPop } from './HoverPop'
import { dragRow } from './rowDrag'
import { watchSections } from './sectionSpy'
import { fromTally, legendsByPrint, recordOf, toTally } from './playerRecords'
import {
  STORE_LOCATOR_URL,
  STORE_RADIUS_KM_DEFAULT,
  STORE_RADIUS_KM_MAX,
  STORE_RADIUS_KM_MIN,
  clampStoreRadiusKm,
  GERMANY_CENTER,
  geocodeQuery,
  mapsUrl,
  EventSearchError,
  searchStoresInGermany,
  searchStoresNear,
  type StoreEvent,
  websiteUrl,
  type StoreHit,
  type StoreSearch,
  formatEntryFee,
  inEventWindow,
  eventKindMatches,
  type EventKind,
  type EventWhen,
} from './stores'
import { StoresMap, type MapCenter } from './StoresMap'
import { RoadmapView } from './RoadmapView'
import { cardMatchesQuery } from './search'
import {
  MULLIGAN_MAX,
  OPENING_HAND_SIZE,
  applyMulligan,
  canPay,
  dealOpeningHand,
  drawPoolSize,
  playTurn,
  type HandState,
} from './handTester'
import { downloadSharePng, renderDeckShareCanvas, safeFileName } from './deckScreenshot'
import { renderEventSheet, sheetText, type EventSheet } from './eventSheet'
import { deckFromImage } from './deckFromImage'
import { Icon, type IconName } from './Icon'
import { loadRules, type RulesFile } from './rules'
import { keywordRules, loadRulings, type RulesTarget, type RulingsFile } from './rulings'
import { CardRules, RuleRef } from './CardRules'
import { CardTilt } from './CardTilt'
import { artOnPage, calm, canFly, Count, fly, glideRows, land, RollingSum, spotOf, type Spot } from './motion'
import { carryPeek, hidePeek, hushPeek, peek, peekSpot } from './peek'
import { SantaHat } from './SantaHat'
import { Spotlight } from './Spotlight'
import type { SpotAction } from './quickSearch'
import { keepCurrent, labelVersion, recordVersions, unpackList, type DeckVersion, type DeckVersions } from './deckHistory'
import { DeckHistoryView } from './DeckHistoryView'
import { PlaceNotFound, loadMyEvents, riotKey, type MyEvent, type MyEventsFile, type MyEventsState } from './myEvents'
import { NextEvents } from './NextEvents'
import { DayLeaf } from './RecordMarks'
import { EventView } from './EventView'
import { DeckSheetDialog } from './DeckSheetDialog'
import { sellText, stockCsv, wantsText, type CmLine } from './cardmarket'
import { historyPoints, loadPriceHistory, type PriceHistoryFile } from './priceHistory'
import { ValueHistory, type InvestRow, type ValueRange } from './ValueHistory'
import { CONDITION_FACTOR, cardEur, cardInvest, copyGroups, fitCopyBook, lotCost, lotSource, PACK_KINDS, soldGroups, unitEur, unsourcedCopies, type CopyBook, type CopyGroup, type CopyLot, type PackSource } from './copies'
import { purchaseCosts, purchaseLots, type BuyLine } from './purchase'
import { CM_FEE_PCT, defaultPicks, entryProfit, feeFor, groupKey, localDay, postageKey, saleEntries, soldTotals, takeCopies, type Postage, type SaleItem, type SoldEntry } from './soldLog'
import { CopyEditor, MoneyInput, fmtSignedEur } from './CopyEditor'
import { EntryWindow } from './windows'
import { cardArt, cardThumb, layeredArtBackground, loadThumbIndex, preloadArt, thumbForImage } from './cardImages'

type Tab = 'home' | 'collection' | 'catalog' | 'sales' | 'decks' | 'borrowed' | 'stores' | 'rules' | 'backup'

/** Sidebar: tabs with their icon, a single entry is a heading. */
const SIDEBAR = [
  ['home', 'tab.home', 'house', 'start startseite übersicht overview matches spiele games ergebnisse results winrate gegner riot'],
  ['nav.collection'],
  ['collection', 'tab.collection', 'binder', 'sammlung collection binder ordner'],
  ['catalog', 'tab.catalog', 'cards-grid', 'karten cards'],
  ['sales', 'tab.sales', 'card-coin', 'verkaufen sell warenkorb cart cardmarket gewinn profit'],
  ['borrowed', 'tab.borrowed', 'lend', 'verliehen verleihen ausleihen geliehen lent lend'],
  ['nav.play'],
  ['decks', 'tab.decks', 'deck', 'deckbuilder import export matchup'],
  ['stores', 'tab.stores', 'calendar', 'läden stores shops turniere tournaments nexus night'],
  ['nav.more'],
  ['rules', 'tab.rules', 'book-open', 'regeln regelwerk rules rulebook faq'],
  ['backup', 'tab.backup', 'database', 'export import wiederherstellen restore'],
] as const

/** One sale line in the "mark as sold?" dialog: `n` copies of a card for `price` each. Import rows carry their own
 *  date, Cardmarket shipment and `ref` (so a row is never booked twice). */
type SoldItem = { id: string; n: number; price: number | null; at?: string; ref?: string; shipment?: string }
type SoldAsk = {
  items: SoldItem[]
  picks: Record<string, number>[]
  gone: number[]
  source: 'cart' | 'manual' | 'import'
  at: string
  /** cash or swapped: no commission and no postage, whatever the fields held before */
  inPerson: boolean
  feePct: number
  postage: Record<string, Postage>
  dupes: number
  unmatched: string[]
}

function uid() {
  return crypto.randomUUID()
}

/** Rare and up (plus alt, overnumbered, signed) only exist as foil: one counter, stored as foil. */
const FOIL_ONLY_RARITIES = new Set(['Rare', 'Epic', 'Showcase', 'Ultimate Rare'])
/** Invisible native drag image: search cards draw their own big preview while dragged. */
const EMPTY_DRAG_IMAGE = Object.assign(new Image(), { src: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' })

function isFoilOnly(c: Card) {
  return FOIL_ONLY_RARITIES.has(c.rarity || '') || !!(c.altArt || c.signed || c.overnumbered)
}

/** Plain runes (not alt art) are bulk: no foil version, worth 0 €. */
function isPlainRune(c: Card) {
  return (c.types || []).includes('Rune') && !isFoilOnly(c)
}

/** The collection without plain runes (nobody tracks them). Same object when there are none. */
function withoutPlainRunes(col: Collection, byId: Map<string, Card>): Collection {
  let out = col
  for (const id of Object.keys(col)) {
    const c = byId.get(id)
    if (!c || !isPlainRune(c)) continue
    if (out === col) out = { ...col }
    delete out[id]
  }
  return out
}

/** Plain rune prices as 0 € (no foil price), so every value and total ignores them. */
function zeroPlainRunes(book: PriceBook | null, cards: Card[]): PriceBook | null {
  if (!book) return book
  const out = { ...book.cards }
  for (const c of cards) {
    const p = out[c.id]
    if (p && isPlainRune(c)) out[c.id] = { ...p, low: 0, trend: 0, high: null, avg30: null, foilLow: null, foilTrend: null }
  }
  return { ...book, cards: out }
}

/** At least one foil copy (every copy of a foil only card is foil). */
function hasFoilCopy(c: Card, o?: { qty: number; foil: number }) {
  return (o?.foil || 0) > 0 || (isFoilOnly(c) && ownedQty(o) > 0)
}

/** Moves normal copies of foil only cards to foil, and foil plain runes to normal. Returns the same object when nothing changes. */
function foldFoilOnly(col: Collection, byId: Map<string, Card>): Collection {
  let out = col
  for (const [id, o] of Object.entries(col)) {
    const c = byId.get(id)
    if (!c) continue
    if (o.qty && isFoilOnly(c)) {
      if (out === col) out = { ...col }
      out[id] = { ...o, qty: 0, foil: (o.foil || 0) + o.qty }
    } else if (o.foil && isPlainRune(c)) {
      if (out === col) out = { ...col }
      out[id] = { ...o, qty: (o.qty || 0) + o.foil, foil: 0 }
    }
  }
  return out
}

/** Total copies per card across the lent groups, or across the borrowed-from groups with `from`. */
function borrowedQtyById(groups: BorrowedGroup[], from = false): Map<string, number> {
  const m = new Map<string, number>()
  for (const g of groups) {
    if ((g.direction === 'from') !== from) continue
    for (const c of g.cards) {
      m.set(c.id, (m.get(c.id) || 0) + c.qty)
    }
  }
  return m
}

/** Per card: who you borrowed copies from and how many each (borrowed-from groups only). */
function borrowedFromById(groups: BorrowedGroup[]): Map<string, { name: string; n: number }[]> {
  const m = new Map<string, { name: string; n: number }[]>()
  for (const g of groups) {
    if (g.direction !== 'from') continue
    for (const c of g.cards) {
      if (c.qty > 0) m.set(c.id, [...(m.get(c.id) || []), { name: g.name.trim() || '?', n: c.qty }])
    }
  }
  return m
}

/** Flatten deck-import result into a flat id+qty list (merge duplicates). */
function flattenImportCards(cards: { id: string; qty: number }[]): BorrowedCard[] {
  const m = new Map<string, number>()
  for (const c of cards) {
    m.set(c.id, (m.get(c.id) || 0) + c.qty)
  }
  return [...m.entries()].map(([id, qty]) => ({ id, qty }))
}



function BanBadge({ status, lang }: { status: BanStatus; lang: Lang }) {
  if (!status) return null
  const key = status === 'banned2v2' ? 'decks.banned2v2' : 'decks.banned'
  return (
    <span className={`ban-badge${status === 'banned2v2' ? ' ban-2v2' : ''}`}>
      {t(lang, key)}
    </span>
  )
}

/** Same pill as the ban badge, one per person you borrowed copies from. */
function BorrowedBadge({ from, lang }: { from?: { name: string; n: number }[]; lang: Lang }) {
  if (!from?.length) return null
  // When space runs out the "Borrowed from" prefix is cut first, the name and count stay visible.
  const prefix = t(lang, 'borrowed.badge')
  return <>{from.map((b, i) => (
    <span key={i} className="ban-badge borrowed-badge" title={`${prefix} ${b.name} ×${b.n}`}>
      <span className="borrowed-prefix">{prefix}</span>&nbsp;<span className="borrowed-who">{b.name}&nbsp;×{b.n}</span>
    </span>
  ))}</>
}

/** Same pill as the ban badge, for cards with official errata. */
function ErrataBadge({ show, lang }: { show: boolean; lang: Lang }) {
  if (!show) return null
  return <span className="ban-badge errata-badge" title={t(lang, 'card.errataHint')}>{t(lang, 'card.errata')}</span>
}

/** A row or tile click opens the card detail, except on the row's own buttons and inputs. */
function isControlClick(e: ReactMouseEvent) {
  return !!(e.target as HTMLElement).closest('button, input, select, textarea, a, [role="button"]')
}


/** Set code pill next to the card name; full set name on hover. */
function SetBadge({ c }: { c: Card }) {
  if (!c.set) return null
  const tones = SET_RGB[c.set.split('-')[0]]
  const style = tones ? ({ '--set-rgb': tones[0], '--set-rgb2': tones[1] ?? tones[0] } as CSSProperties) : undefined
  return (
    <span className={`ban-badge set-badge${tones ? ' set-tinted' : ''}`} style={style} title={c.setName || c.set}>
      {c.set}
    </span>
  )
}

function cardWord(lang: Lang, n: number) {
  return lang === 'de' ? (n === 1 ? 'Karte' : 'Karten') : (n === 1 ? 'card' : 'cards')
}

function copyWord(lang: Lang, n: number) {
  return lang === 'de' ? (n === 1 ? 'Kopie' : 'Kopien') : (n === 1 ? 'copy' : 'copies')
}

function priceLabel(lang: Lang, p?: PriceEntry) {
  if (!p) return null
  const low = fmtEur(lang, p.low)
  const high = fmtEur(lang, p.high ?? null)
  const avg30 = fmtEur(lang, p.avg30 ?? null)
  const foil = fmtEur(lang, p.foilLow) || fmtEur(lang, p.foilTrend)
  return { low, high, avg30, foil, cmId: p.cmId || null, cmUrl: p.cmUrl || null }
}

/** Prices as small label-over-value boxes, like the price tiles in the card detail. Foil only cards show one foil box. */
function PriceBits({ entry, lang, foilOnly = false }: { entry?: PriceEntry; lang: Lang; foilOnly?: boolean }) {
  const pl = priceLabel(lang, entry)
  if (!pl || (!pl.low && !pl.avg30 && !pl.high && !pl.foil)) return null
  const p = foilOnly ? fmtEur(lang, entry?.foilLow || entry?.foilTrend || entry?.low || entry?.trend || null) : null
  const boxes = (foilOnly
    ? [{ k: 'Foil', v: p, title: 'price.foil', cls: 'foil' }]
    : [
        { k: t(lang, 'price.from'), v: pl.low, title: 'price.low', cls: '' },
        pl.avg30 && { k: 'Ø30', v: pl.avg30, title: 'price.avg30', cls: '' },
        pl.foil && { k: 'Foil', v: pl.foil, title: 'price.foil', cls: 'foil' },
      ]).filter(Boolean) as { k: string; v: string | null; title: string; cls: string }[]
  return (
    <div className="price-boxes">
      {boxes.map((b) => (
        <div key={b.title} className={`price-box ${b.cls}`} title={t(lang, b.title)}><span>{b.k}</span><b>{b.v || '–'}</b></div>
      ))}
    </div>
  )
}

function ZoomMark({ title, onOpen, tiny }: { title: string; onOpen: () => void; tiny?: boolean }) {
  return (
    <button
      type="button"
      className={`art-zoom-btn${tiny ? ' tiny' : ''}`}
      title={title}
      aria-label={title}
      onClick={(e) => { e.stopPropagation(); onOpen() }}
    >
      <Icon name={tiny ? 'search' : 'zoom-in'} size={tiny ? 11 : 15} />
    </button>
  )
}

function DeckThumb({ cardId, src, onOpen, openTitle, zoomIcon, lg }: { cardId?: string; src?: string | null; onOpen?: () => void; openTitle?: string; zoomIcon?: boolean; lg?: boolean }) {
  const zoom = onOpen ? ' art-zoomable' : ''
  const size = lg ? ' deck-thumb-lg' : ''
  const open = onOpen
    ? {
        role: 'button' as const,
        title: openTitle,
        'aria-label': openTitle,
        onClick: (e: ReactMouseEvent) => { e.stopPropagation(); onOpen() },
        'data-card-id': cardId,
      }
    : {}
  const node = src ? (
    <img
      className={`deck-thumb${size}${zoom}`}
      src={thumbForImage(src)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }}
      {...open}
    />
  ) : (
    <div className={`deck-thumb deck-thumb-empty${size}${zoom}`} {...(onOpen ? open : { 'aria-hidden': true as const })} />
  )
  if (!onOpen || !zoomIcon || !openTitle) return node
  return (
    <span className={`deck-thumb-wrap${size}`}>
      {node}
      <ZoomMark title={openTitle} onOpen={onOpen} tiny />
    </span>
  )
}

const RARITY_ORDER = ['Common', 'Uncommon', 'Rare', 'Epic', 'Showcase', 'Ultimate Rare'] as const
/** Booster rarities on top of the rarity filter; then Promo, Showcase, Overnumbered, Signed, Ultimate Rare (Stefan's order). */
const BASE_RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic'] as const


const DOMAINS = ['Fury', 'Calm', 'Mind', 'Body', 'Chaos', 'Order', 'Colorless'] as const

const DOMAIN_ICON: Record<(typeof DOMAINS)[number], string> = {
  Fury: publicAsset('domains/fury.svg'),
  Calm: publicAsset('domains/calm.svg'),
  Mind: publicAsset('domains/mind.svg'),
  Body: publicAsset('domains/body.svg'),
  Chaos: publicAsset('domains/chaos.svg'),
  Order: publicAsset('domains/order.svg'),
  Colorless: publicAsset('domains/colorless.svg'),
}

/** Fixed Sammlung binder tile order (no DnD). Unknown sets append after. */
const BINDER_SET_ORDER = [
  'OGS',
  'OGN',
  'OGN-NN',
  'SFD',
  'SFD-NN',
  'UNL',
  'UNL-NN',
  'VEN',
  'VEN-NN',
  'RAD',
  'RAD-NN',
  'LGC',
] as const



function ownedLineEur(o: { qty?: number; foil?: number } | undefined, p?: PriceEntry | null) {
  if (!o || !p) return 0
  const qty = o.qty || 0
  const foil = o.foil || 0
  if (qty <= 0 && foil <= 0) return 0
  const unit = unitEur(p, false)
  const foilUnit = unitEur(p, true)
  let add = 0
  if (qty > 0 && unit != null) add += qty * unit
  if (foil > 0 && foilUnit != null) add += foil * foilUnit
  return add
}

/** Official card errata, baked by scripts/bake_errata.mjs. */
type CardErrata = { newText: string; oldText: string; source: string }

/** Cardmarket page in the app language, filtered to English copies (language=1) from German sellers (sellerCountry=7). */
function cmLink(raw: string, lang: Lang) {
  try {
    const u = new URL(raw)
    const segs = u.pathname.split('/')
    if (segs[1]) segs[1] = lang
    u.pathname = segs.join('/')
    u.searchParams.set('sellerCountry', '7')
    u.searchParams.set('language', '1')
    return u.toString()
  } catch {
    return raw
  }
}

function openCm(p: PriceEntry | null | undefined, lang: Lang) {
  if (p?.cmUrl) openLink(cmLink(p.cmUrl, lang))
}

/** Opens in the system browser (or mail app) from Electron, a new tab in a plain browser. */
function openLink(url: string) {
  if (window.riftbound?.openExternal) void window.riftbound.openExternal(url)
  else window.open(url, '_blank', 'noopener,noreferrer')
}


/** Ability filter: add one line per keyword. Matches the keyword at line start, not prose mentions. */
const ABILITIES = [
  { id: 'hidden', label: 'Hidden', re: /(^|\n)\[?Hidden\]?(?=[\s(]|$)/ },
] as const

function AbilityMenu({ lang, open, setOpen, value, onChange, menuRef }: {
  lang: Lang
  open: boolean
  setOpen: (next: boolean | ((o: boolean) => boolean)) => void
  value: string[]
  onChange: (next: string[]) => void
  menuRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <div className={`lang-menu${open ? ' open' : ''}`} ref={menuRef}>
      <button
        type="button"
        className={`lang-trigger${open ? ' open' : ''}${value.length ? ' filtered' : ''}`}
        title={t(lang, 'filter.ability')}
        aria-label={t(lang, 'filter.ability')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {t(lang, 'filter.ability')}
        <Icon name="chevron-down" size={12} className="lang-caret" />
      </button>
      {open && (
        <div className="lang-dropdown" role="menu" aria-label={t(lang, 'filter.ability')} style={{ left: 0, right: 'auto' }}>
          {ABILITIES.map((a) => {
            const on = value.includes(a.id)
            return (
              <button
                key={a.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={on}
                className={`lang-option${on ? ' active' : ''}`}
                onClick={() => onChange(on ? value.filter((v) => v !== a.id) : [...value, a.id])}
              >
                <input type="checkbox" className="lang-check" checked={on} readOnly tabIndex={-1} />
                <span>{a.label}</span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function RarityMenu({
  lang,
  open,
  setOpen,
  signed,
  setSigned,
  over,
  setOver,
  promo,
  setPromo,
  ultimate,
  setUltimate,
  rarities,
  setRarities,
  menuRef,
}: {
  lang: Lang
  open: boolean
  setOpen: (next: boolean | ((o: boolean) => boolean)) => void
  signed: boolean
  setSigned: (next: boolean | ((v: boolean) => boolean)) => void
  over: boolean
  setOver: (next: boolean | ((v: boolean) => boolean)) => void
  promo: boolean
  setPromo: (next: boolean | ((v: boolean) => boolean)) => void
  ultimate: boolean
  setUltimate: (next: boolean | ((v: boolean) => boolean)) => void
  rarities: string[]
  setRarities: (next: string[] | ((v: string[]) => string[])) => void
  menuRef: RefObject<HTMLDivElement | null>
}) {
  return (
    <div className={`lang-menu${open ? ' open' : ''}`} ref={menuRef}>
      <button
        type="button"
        className={`lang-trigger${open ? ' open' : ''}${signed || over || promo || ultimate || rarities.length ? ' filtered' : ''}`}
        title={t(lang, 'filter.rarity')}
        aria-label={t(lang, 'filter.rarity')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        {t(lang, 'filter.rarity')}
        <Icon name="chevron-down" size={12} className="lang-caret" />
      </button>
      {open && (
        <div className="lang-dropdown" role="menu" aria-label={t(lang, 'filter.rarity')} style={{ left: 0, right: 'auto' }}>
          {[
            ...BASE_RARITIES.map((r) => ({
              key: r,
              slug: raritySlug(r),
              label: r as string,
              on: rarities.includes(r),
              toggle: () => setRarities((v) => (v.includes(r) ? v.filter((x) => x !== r) : [...v, r])),
            })),
            { key: 'promo', slug: 'rar-promo', label: t(lang, 'filter.promo'), on: promo, toggle: () => setPromo((v) => !v) },
            {
              key: 'Showcase',
              slug: 'rar-showcase',
              label: 'Showcase',
              on: rarities.includes('Showcase'),
              toggle: () => setRarities((v) => (v.includes('Showcase') ? v.filter((x) => x !== 'Showcase') : [...v, 'Showcase'])),
            },
            { key: 'over', slug: 'rar-overnumbered', label: t(lang, 'filter.overnumbered'), on: over, toggle: () => setOver((v) => !v) },
            { key: 'signed', slug: 'rar-signed', label: t(lang, 'filter.signed'), on: signed, toggle: () => setSigned((v) => !v) },
            { key: 'ultimate', slug: 'rar-ultimate-rare', label: t(lang, 'filter.ultimate'), on: ultimate, toggle: () => setUltimate((v) => !v) },
          ].map((o) => (
            <button
              key={o.key}
              type="button"
              role="menuitemcheckbox"
              aria-checked={o.on}
              className={`lang-option rarity-option ${o.slug}${o.on ? ' active' : ''}`}
              onClick={o.toggle}
            >
              <input type="checkbox" className="lang-check" checked={o.on} readOnly tabIndex={-1} />
              <span className="rarity-dot" aria-hidden="true" />
              <span className="rarity-label">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function DomainFilterRow({
  value,
  onChange,
  lang,
}: {
  value: string[]
  onChange: (next: string[]) => void
  lang: Lang
}) {
  return (
    <div className="domain-row" role="group" aria-label={t(lang, 'collection.domainFilter')}>
      {DOMAINS.map((d) => {
        const active = value.includes(d)
        return (
          <button
            key={d}
            type="button"
            className={`domain-btn${active ? ' active' : ''}`}
            title={active ? t(lang, 'collection.domainClear', { domain: d }) : t(lang, 'collection.domainTitle', { domain: d })}
            aria-pressed={active}
            onClick={() => onChange(active ? value.filter((x) => x !== d) : [...value, d])}
          >
            <img src={DOMAIN_ICON[d]} alt={d} draggable={false} />
          </button>
        )
      })}
    </div>
  )
}

/** Highest Energy chip; it stands for that cost and everything above. */
const COST_MAX = 7

/** Cards without an Energy cost (Legends, Battlefields, Runes) drop out while a cost is picked. */
function costMatches(energy: number | null | undefined, picked: number[]) {
  if (!picked.length) return true
  if (energy == null) return false
  return picked.includes(Math.min(energy, COST_MAX))
}

function CostFilterRow({ value, onChange, lang }: { value: number[]; onChange: (next: number[]) => void; lang: Lang }) {
  return (
    <div className="domain-row cost-row" role="group" aria-label={t(lang, 'filter.cost')} title={t(lang, 'filter.costHint')}>
      {Array.from({ length: COST_MAX + 1 }, (_, n) => {
        const active = value.includes(n)
        const label = n === COST_MAX ? `${n}+` : String(n)
        return (
          <button
            key={n}
            type="button"
            className={`cost-btn${active ? ' active' : ''}`}
            aria-pressed={active}
            aria-label={t(lang, 'filter.costOne', { n: label })}
            onClick={() => onChange(active ? value.filter((x) => x !== n) : [...value, n])}
          >{label}</button>
        )
      })}
    </div>
  )
}

/** Card art inside an .art box: loads lazily and fades in over the placeholder. */
function ArtImg({ src }: { src?: string }) {
  if (!src) return null
  return (
    <img
      className="art-img"
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      draggable={false}
      onLoad={(e) => e.currentTarget.classList.add('loaded')}
      onError={(e) => { e.currentTarget.style.visibility = 'hidden' }}
    />
  )
}

/** A deck that uses a card, with the number of copies in it. */
type DeckUse = { id: string; name: string; qty: number }

/** "Deck name ×2" pills; a click opens that deck. Same on card tiles and in the card detail. */
function DeckUses({ uses, lang, onOpenDeck }: { uses?: DeckUse[]; lang: Lang; onOpenDeck?: (deckId: string) => void }) {
  if (!uses?.length) return null
  return (
    <div className="in-decks" aria-label={t(lang, 'collection.inDecks')}>
      <Icon name="deck" size={13} />
      {uses.map((u) => (
        <button
          key={u.id}
          type="button"
          className="deck-use"
          title={t(lang, 'collection.openDeck', { deck: u.name })}
          onClick={() => onOpenDeck?.(u.id)}
        >{u.name} <b>×{u.qty}</b></button>
      ))}
    </div>
  )
}

/** Not owned: one object for all, so a tile that did not change is not drawn again. */
const NONE: Owned = { qty: 0, foil: 0 }

/** A list, or what to say when there is nothing in it. */
const orElse = (rows: ReactNode[], none: ReactNode) => (rows.length ? rows : none)

/** The same function on every render, always running the newest code. Keeps memoized tiles from drawing again. */
function useStable<A extends unknown[]>(fn: (...args: A) => void) {
  const newest = useRef(fn)
  newest.current = fn
  return useCallback((...args: A) => newest.current(...args), [])
}

/** Memoized: the catalogue holds every card, and a click on + changes one of them. */
const CardTile = memo(function CardTile({
  c,
  o,
  lang,
  priceEntry,
  variant,
  onOpen,
  onBump,
  children,
  errata,
  inDecks,
  onOpenDeck,
  spare,
  dragProps,
  borrowedFrom,
}: {
  children?: ReactNode
  /** Copies no deck needs (shown with the Not needed in decks filter). */
  spare?: number
  /** Jumps to a deck from the deck pills or the deck badge on the art. */
  onOpenDeck?: (deckId: string) => void
  /** Copies borrowed from someone (one borrowed pill per person). */
  borrowedFrom?: { name: string; n: number }[]
  /** Makes the tile draggable (drag out of a list to remove one copy). */
  dragProps?: { draggable: boolean; onDragStart: (e: ReactDragEvent) => void; onDragEnd: (e: ReactDragEvent) => void }
  /** Decks that use this card, with copies per deck. */
  inDecks?: DeckUse[]
  /** Card has official errata (shows the errata pill next to the name). */
  errata?: boolean
  c: Card
  o: { qty: number; foil: number }
  lang: Lang
  priceEntry?: PriceEntry
  variant: 'binder' | 'catalog'
  onOpen: (c: Card) => void
  onBump: (id: string, field: 'qty' | 'foil', delta: number) => void
}) {
  const n = ownedQty(o)
  const foilOnly = isFoilOnly(c)
  const ownedClass = variant === 'binder' ? (n ? 'owned' : 'missing') : (n ? 'owned' : '')
  return (
    <article
      className={`card ${ownedClass}${c.signed || c.overnumbered ? ' shimmer' : ''}`}
      data-card-id={c.id}
      onClick={(e) => { if (!isControlClick(e)) onOpen(c) }}
      {...dragProps}
    >
      <div
        className="art art-zoomable"
        role="button"
        tabIndex={0}
        title={t(lang, 'card.enlarge')}
        onClick={() => onOpen(c)}
        onMouseEnter={() => preloadArt(c.image)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault()
            onOpen(c)
          }
        }}
      >
        <ArtImg src={cardThumb(c)} />
        {n > 0 && <div className="badge">×<Count n={n} /></div>}
        <div className="flags">
          {/* Rift Atlas style marker: this print only exists as a foil. */}
          {foilOnly && <span className="flag foil-flag" title={t(lang, 'card.foilOnlyHint')}>Foil</span>}
          {/* One badge per deck, stacked: deck name and copies, click opens that deck. More than three decks:
              two badges and "+N decks", which opens the card detail with every deck. */}
          {(inDecks && inDecks.length > 3 ? inDecks.slice(0, 2) : inDecks)?.map((u) => (
            <button
              key={u.id}
              type="button"
              className="flag in-deck-flag"
              title={t(lang, 'collection.openDeck', { deck: u.name })}
              aria-label={t(lang, 'collection.openDeck', { deck: u.name })}
              onClick={(e) => { e.stopPropagation(); onOpenDeck?.(u.id) }}
            >
              <Icon name="deck" size={12} /><span className="in-deck-name">{u.name}</span><b>×{u.qty}</b>
            </button>
          ))}
          {inDecks && inDecks.length > 3 && (
            <button
              type="button"
              className="flag in-deck-flag"
              title={inDecks.slice(2).map((u) => `${u.name} ×${u.qty}`).join('\n')}
              onClick={(e) => { e.stopPropagation(); onOpen(c) }}
            >
              <Icon name="deck" size={12} /><span className="in-deck-name">{t(lang, 'stores.moreDecks', { n: inDecks.length - 2 })}</span>
            </button>
          )}
          {c.signed ? <span className="flag signed">Signed</span> : null}
          {c.overnumbered && !c.signed ? <span className="flag over">ON</span> : null}
          {c.altArt ? <span className="flag alt">Alt</span> : null}
        </div>
        <ZoomMark title={t(lang, 'card.enlarge')} onOpen={() => onOpen(c)} />
      </div>
      <div className="meta">
        <div className="name-with-ban">
          <button
            type="button"
            className="name name-link"
            title={t(lang, 'price.openCm')}
            disabled={!priceEntry?.cmUrl}
            onClick={() => openCm(priceEntry, lang)}
          >{displayCardName(c)}</button>
        </div>
        {/* Tags on their own line, so long names never push them around. */}
        <div className="card-tags">
          <SetBadge c={c} /><BanBadge status={banStatus(c)} lang={lang} />
          <ErrataBadge show={!!errata} lang={lang} />
        </div>
        {borrowedFrom?.length ? <div className="borrowed-tags"><BorrowedBadge from={borrowedFrom} lang={lang} /></div> : null}
        <div className="sub">{c.code} · {(c.types || []).join('/') || '-'} · {(c.domains || []).join('/') || '-'}</div>
        {spare != null && spare > 0 && <div className="spare-tag">{t(lang, 'owned.spare', { n: spare })}</div>}
        {/* Prices and counters sit at the bottom, so they line up across a grid row. */}
        <div className="tile-foot">
        <PriceBits entry={priceEntry} lang={lang} foilOnly={foilOnly} />
        {foilOnly ? (
          <div className="qty-group qty-group-single">
            <div className="qty-col">
              <span className="qty-label">{t(lang, 'qty.foil')}<Icon name="sparkle" size={10} className="foil-star" /></span>
              <div className="qty">
                <button aria-label={`${t(lang, 'qty.foil')} −1`} onClick={() => onBump(c.id, 'foil', -1)}>−</button>
                <Count n={o.foil + o.qty} className={o.foil + o.qty > 0 ? 'have' : undefined} />
                <button aria-label={`${t(lang, 'qty.foil')} +1`} onClick={() => onBump(c.id, 'foil', 1)}>+</button>
              </div>
            </div>
          </div>
        ) : isPlainRune(c) ? (
          // Plain runes are bulk nobody tracks: no counters (alt art runes keep theirs).
          <div className="untracked-note">{t(lang, 'runes.untracked')}</div>
        ) : (
        <div className="qty-group">
          <div className="qty-col">
            <span className="qty-label">{t(lang, 'qty.normal')}</span>
            <div className="qty">
              <button aria-label={`${t(lang, 'qty.normal')} −1`} onClick={() => onBump(c.id, 'qty', -1)}>−</button>
              <Count n={o.qty} className={o.qty > 0 ? 'have' : undefined} />
              <button aria-label={`${t(lang, 'qty.normal')} +1`} onClick={() => onBump(c.id, 'qty', 1)}>+</button>
            </div>
          </div>
          <div className="qty-col">
            <span className="qty-label">{t(lang, 'qty.foil')}</span>
            <div className="qty">
              <button aria-label={`${t(lang, 'qty.foil')} −1`} onClick={() => onBump(c.id, 'foil', -1)}>−</button>
              <Count n={o.foil} className={o.foil > 0 ? 'have' : undefined} />
              <button aria-label={`${t(lang, 'qty.foil')} +1`} onClick={() => onBump(c.id, 'foil', 1)}>+</button>
            </div>
          </div>
        </div>
        )}
        {children}
        </div>
      </div>
    </article>
  )
})

/** NEXUS_NIGHT -> Nexus Night (event types from the official event search). */
function prettyEventType(type: string | null) {
  return (type || '').toLowerCase().split('_').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ')
}

const HIDE_NN_KEY = 'riftbound-hide-nexus-night'
const STORE_HOME_KEY = 'rb.storeHome.v1'
/** Source review skips copies cheaper than this: nobody sorts bulk. */
const REVIEW_MIN_EUR = 1

/** Last list wiped by delete all. Module scope: gone when the app process exits. */
let deckListUndo: { decks: Deck[]; versions: DeckVersions } | null = null
let borrowedListUndo: BorrowedGroup[] | null = null

function loadFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

function saveFlag(key: string, v: boolean) {
  try {
    localStorage.setItem(key, v ? '1' : '0')
  } catch {
    /* ignore */
  }
}

export default function App() {
  const [tab, setTab] = useState<Tab>(() => (importJustDone() ? 'backup' : 'home'))
  const [lang, setLang] = useState<Lang>(() => loadLang())
  const [langMenuOpen, setLangMenuOpen] = useState(false)
  const langMenuRef = useRef<HTMLDivElement | null>(null)
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState<string | null>(null)
  /** Collection as stored. Use `collection` (plain runes left out) everywhere else. */
  const [rawCollection, setCollection] = useState<Collection>(() => { backupOnce(); return loadCollection() })
  const [copies, setCopies] = useState<CopyBook>(loadCopies)
  const [wishTargets, setWishTargets] = useState<Record<string, number>>(loadWishTargets)
  const [alertsSeen, setAlertsSeen] = useState<Record<string, number>>(loadAlertsSeen)
  const [decks, setDecks] = useState<Deck[]>(loadDecks)
  const [borrowed, setBorrowed] = useState<BorrowedGroup[]>(loadBorrowed)
  const [activeBorrowedId, setActiveBorrowedId] = useState<string | null>(() => borrowed[0]?.id ?? null)
  const [wish, setWish] = useState<Collection>(() => loadWish())
  const [wishOpen, setWishOpen] = useState(false)
  /** The value history with the range it opens with. */
  const [valueOpen, setValueOpen] = useState<ValueRange | null>(null)
  const [priceHistory, setPriceHistory] = useState<PriceHistoryFile | null>(null)
  /** Cardmarket export dialog (wishlist wants text, sales list + CSV). */
  const [cmExport, setCmExport] = useState<{ title: string; help: string; text: string; csv?: string; wants?: CmLine[] } | null>(null)
  const [cmCopied, setCmCopied] = useState(false)
  const [borrowImportText, setBorrowImportText] = useState('')
  const [borrowImportOpen, setBorrowImportOpen] = useState(false)
  const [borrowNotice, setBorrowNotice] = useState<string | null>(null)
  /** Store tab: display price comparison or the store locator. */
  const [storeView, setStoreView] = useState<'stores' | 'roadmap'>('stores')
  /** Saved home location for the store search (rb.storeHome.v1), searched when the store view opens. */
  const [storeHome, setStoreHome] = useState(() => { try { return localStorage.getItem(STORE_HOME_KEY) || '' } catch { return '' } })
  const [storeQuery, setStoreQuery] = useState(storeHome)
  const [storeKm, setStoreKm] = useState(STORE_RADIUS_KM_DEFAULT)
  const [storeHits, setStoreHits] = useState<StoreHit[]>([])
  const [storeCenter, setStoreCenter] = useState<MapCenter | null>(null)
  const [storeFetchedKm, setStoreFetchedKm] = useState(STORE_RADIUS_KM_DEFAULT)
  const [storeLabel, setStoreLabel] = useState<string | null>(null)
  const [storeBusy, setStoreBusy] = useState(false)
  const [storeError, setStoreError] = useState<string | null>(null)
  const [storeAllGermany, setStoreAllGermany] = useState(false)
  /** Only stores with an event today, and only today's events. */
  const [storeWhen, setStoreWhen] = useState<EventWhen>('all')
  const [storeKind, setStoreKind] = useState<EventKind>('all')
  /** Store card under the pointer: its pin stands out on the map. */
  const [storeHoverId, setStoreHoverId] = useState<string | null>(null)
  /** Event ids whose player list is open, and the loaded lists (kept while a reopen refreshes them). */
  const [eventOpen, setEventOpen] = useState<MyEvent | null>(null)
  const [storeEventsOpen, setStoreEventsOpen] = useState<Record<string, boolean>>({})
  const [storeTruncated, setStoreTruncated] = useState(false)
  /** Only the newest store search may show its result; an older, slower one is dropped. */
  const storeSearchSeq = useRef(0)
  const [q, setQ] = useState('')
  const [setFilter, setSetFilter] = useState('')
  const [ownedOnly, setOwnedOnly] = useState(false)
  const [typeFilter, setTypeFilter] = useState('')
  const [raritySigned, setRaritySigned] = useState(false)
  const [rarityOver, setRarityOver] = useState(false)
  const [rarityPromo, setRarityPromo] = useState(false)
  const [rarityUltimate, setRarityUltimate] = useState(false)
  const [rarityPick, setRarityPick] = useState<string[]>([])
  const [rarityMenuOpen, setRarityMenuOpen] = useState(false)
  const rarityMenuRef = useRef<HTMLDivElement | null>(null)
  const [abilityFilter, setAbilityFilter] = useState<string[]>([])
  const [abilityMenuOpen, setAbilityMenuOpen] = useState(false)
  const abilityMenuRef = useRef<HTMLDivElement | null>(null)
  const [bulkText, setBulkText] = useState('')
  const [quickOpen, setQuickOpen] = useState(false)
  const [quickMode, setQuickMode] = useState<'codes' | 'list'>('codes')
  const [bulkReport, setBulkReport] = useState<string | null>(null)
  const [saleList, setSaleList] = useState<Record<string, number>>(loadSales)
  /** Cardmarket listing price per copy of a cart card, as entered by the user. */
  const [saleAsks, setSaleAsks] = useState<Record<string, number>>(loadSaleAsks)
  /** Sales search: all catalogue cards, or only owned ones. */
  const [saleOwnedOnly, setSaleOwnedOnly] = useState(true)
  /** Sales waiting for the "mark as sold?" confirmation: from the cart, one card from the search or a Cardmarket
   *  import. Per item the copies picked from the collection (`groupKey` → count) and the copies logged without
   *  touching it (`gone`, e.g. already removed by hand); commission and shipping apply to the whole batch. */
  const [soldAsk, setSoldAsk] = useState<SoldAsk | null>(null)
  /** How the last sale from the cart was made, for the next one (this session). */
  const soldInPerson = useRef(false)
  /** Every sale with price, cost, commission and shipping (`rb.soldLog.v1`). */
  const [soldLog, setSoldLog] = useState<SoldEntry[]>(loadSoldLog)
  /** Cart cards picked for one sale ("Mark selected as sold"), session only. */
  const [saleSel, setSaleSel] = useState<string[]>([])
  /** "Add a purchase": one order (seller, day, shipping) with its card lines; null while closed. */
  const [buyAsk, setBuyAsk] = useState<{ lines: (BuyLine & { key: string })[]; from: string; at: string; ship: number | null } | null>(null)
  const [buyQ, setBuyQ] = useState('')
  /** The hit Enter takes. */
  const [buyAt, setBuyAt] = useState(0)
  /** The hits lie over the window (popover), so it does not jump while somebody types; gone once the field is left. */
  const [buyOpen, setBuyOpen] = useState(true)
  const buySearch = useRef<HTMLInputElement>(null)
  const showHits = useCallback((el: HTMLElement | null) => { if (el && !el.matches(':popover-open')) el.showPopover() }, [])
  /** The last deleted log entry, for "Undo" (session only). */
  const [soldUndo, setSoldUndo] = useState<SoldEntry | null>(null)
  const [saleQ, setSaleQ] = useState('')
  const [salePaste, setSalePaste] = useState('')
  const [saleReport, setSaleReport] = useState<string | null>(null)
  /** Sales tab: cards for sale, the sold list, or the source review stack (bought or pulled, one card at a time). */
  const [salesView, setSalesView] = useState<'cart' | 'sold' | 'review'>('cart')
  /** The hint about copies without a source over the Sales tab: until it is closed, once per start. */
  const [sourceHint, setSourceHint] = useState(true)
  /** The user's Riot ID and the official matches found so far. */
  const [player, setPlayer] = useState<OfficialPlayer | null>(loadPlayer)
  const [official, setOfficial] = useState<OfficialFile | null>(loadOfficialFile)
  /** Everybody's record, counted along with the own matches. */
  const [records, setRecords] = useState(loadRecordsFile)
  const [officialState, setOfficialState] = useState<OfficialState>('idle')
  const [officialProgress, setOfficialProgress] = useState<{ done: number; total: number } | null>(null)
  const officialSeq = useRef(0)
  const [notesOpen, setNotesOpen] = useState(false)
  const [statsDeckId, setStatsDeckId] = useState<string | null>(null)
  /** Quick search (Ctrl+K). */
  const [spotOpen, setSpotOpen] = useState(false)
  /** The official rules and Riot's FAQ answers, shared by Da Rules, the card detail and the quick search. */
  const [rulesFile, setRulesFile] = useState<RulesFile | null>(null)
  const [rulesFailed, setRulesFailed] = useState(false)
  const [rulings, setRulings] = useState<RulingsFile | null>(loadRulingsFile)
  const [rulingsFailed, setRulingsFailed] = useState(false)
  const [rulesTarget, setRulesTarget] = useState<RulesTarget | null>(null)
  const kwRules = useMemo(() => keywordRules(rulesFile), [rulesFile])
  /** Every deck's earlier lists; the deck whose history is open. */
  const [deckVersions, setDeckVersions] = useState<DeckVersions>(loadDeckVersions)
  const [historyDeckId, setHistoryDeckId] = useState<string | null>(null)
  /** Events the user is signed up for. */
  const [myEvents, setMyEvents] = useState<MyEventsFile | null>(loadMyEventsFile)
  const [myEventsState, setMyEventsState] = useState<MyEventsState>('idle')
  const myEventsSeq = useRef(0)
  /** When the last search for them began, 0 when nothing holds back the next one. */
  const myEventsTried = useRef(0)
  /** Tournament deck list: for which deck, and the event it is for. */
  const [sheetFor, setSheetFor] = useState<{ deckId: string; event?: string; date?: string } | null>(null)
  const [noted, setNoted] = useState(loadNoted)
  /** The print the home page's banner wears, null for the Legend played last; and the window to pick it. */
  const [banner, setBanner] = useState(loadBanner)
  const [bannerOpen, setBannerOpen] = useState(false)
  /** The setup of the home page: opens by itself once while no Riot ID is known. */
  const [setup, setSetup] = useState<SetupAim | null>(() => (player || noted.setup || importJustDone() ? null : 'welcome'))
  const officialMatches = useMemo(() => (player && official ? allMatches(official.events) : null), [player, official])
  /** Review card being edited: stays on screen until "Next", even once its copies are done. */
  const [reviewId, setReviewId] = useState<string | null>(null)
  const [reviewSkipped, setReviewSkipped] = useState<string[]>([])
  const [reviewDone, setReviewDone] = useState(0)
  /** What "+ Pulled" fills in during the review, so a whole display is one price entry. */
  const [reviewPack, setReviewPack] = useState<PackSource>({ kind: 'display', eur: null })
  const [deckGroups, setDeckGroups] = useState<DeckGroup[]>(loadDeckGroups)
  /** The deck whose category menu is open. */
  const [groupMenu, setGroupMenu] = useState<string | null>(null)
  // The first deck in sight, not one in a folded category.
  const [activeDeckId, setActiveDeckId] = useState<string | null>(() => groupDecks(decks, deckGroups).find((s) => !s.group?.closed && s.decks.length)?.decks[0].id ?? null)
  const [deckOwnedOnly, setDeckOwnedOnly] = useState(false)
  const [activeSection, setActiveSection] = useState<DeckSection>('main')
  const [deckImportText, setDeckImportText] = useState('')
  const [deckImportOpen, setDeckImportOpen] = useState(false)
  const [deckImageBusy, setDeckImageBusy] = useState(false)
  const [deckImageNote, setDeckImageNote] = useState<string | null>(null)
  const deckImageInput = useRef<HTMLInputElement>(null)
  const [deckExportText, setDeckExportText] = useState<string | null>(null)
  /** i18n key of the export dialog title (deck list or borrowed list). */
  const [exportTitleKey, setExportTitleKey] = useState('decks.exportTitle')
  const [deckExportCopied, setDeckExportCopied] = useState(false)
  /** Deck header Export menu (Wallpaper / Copy deck list) and the short "copied" note on its button. */
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const exportMenuRef = useRef<HTMLDivElement | null>(null)
  const [deckListCopied, setDeckListCopied] = useState(false)
  const [deckShotBusy, setDeckShotBusy] = useState(false)
  /** `copied`: the image is in the clipboard (copied right when the preview opens). */
  const [sharePreview, setSharePreview] = useState<{ dataUrl: string; fileName: string; exportText: string; copied: boolean; event?: boolean } | null>(null)
  /** Deck whose Matchup view is open. */
  const [matchupDeckId, setMatchupDeckId] = useState<string | null>(null)
  const [missingExpanded, setMissingExpanded] = useState(false)
  const [cardLightbox, setCardLightbox] = useState<Card | null>(null)
  const [bfTurn, setBfTurn] = useState(false)
  /** Lightbox art is hidden until fully loaded, so a half drawn PNG never shows. */
  const [artReady, setArtReady] = useState(false)
  const [lbNav, setLbNav] = useState<{ prev?: Card; next?: Card }>({})
  /** How the open card came: out of its picture on the page, or as the one before / after. */
  const [lbFrom, setLbFrom] = useState<'tile' | 'prev' | 'next' | null>(null)
  const lbTake = useRef<Spot | null>(null)
  const [clearSec, setClearSec] = useState<DeckSection | null>(null)
  const [deckUndoOn, setDeckUndoOn] = useState(false)
  const [borrowUndoOn, setBorrowUndoOn] = useState(false)
  const [deckConfirm, setDeckConfirm] = useState<null | { kind: 'all' } | { kind: 'one'; id: string; name: string } | { kind: 'group'; id: string; name: string } | { kind: 'borrow'; id: string; name: string } | { kind: 'borrowAll' } | { kind: 'wish'; id: string; name: string } | { kind: 'settle'; id: string; what: string; ids: string[]; from: boolean }>(null)
  /** Official errata by lower case "name" or "name, subtitle" (public/card-errata.json). */
  const [errata, setErrata] = useState<Record<string, CardErrata>>({})
  const [appVersion, setAppVersion] = useState('')
  const [updateInfo, setUpdateInfo] = useState<{ status: string; version?: string; message?: string; percent?: number } | null>(null)
  const [isFullScreen, setIsFullScreen] = useState(false)
  const [rawPriceBook, setPriceBook] = useState<PriceBook | null>(null)
  // null = binder dashboard; set code = that set binder
  const [binderView, setBinderView] = useState<string | null>(null)
  const [hideNexusNight, setHideNexusNight] = useState<boolean>(() => loadFlag(HIDE_NN_KEY))
  const [binderOwnedOnly, setBinderOwnedOnly] = useState(false)
  /** Catalogue order: as listed, or by the price of one copy. */
  const [ownedSort, setOwnedSort] = useState<'set' | 'price-desc' | 'price-asc'>('set')
  /** Sales search order: catalogue, recently added to the collection, or by the value of one copy. */
  const [saleSort, setSaleSort] = useState<'default' | 'new' | 'price-asc' | 'price-desc'>('default')
  const [ownedBorrowedOnly, setOwnedBorrowedOnly] = useState(false)
  /** Catalogue: only cards with copies no deck needs (with Borrowed only: borrowed cards you can give back). */
  const [ownedNotInDeck, setOwnedNotInDeck] = useState(false)
  const [binderMissing, setBinderMissing] = useState(false)
  const [binderMissingFoil, setBinderMissingFoil] = useState(false)
  const [binderRarity, setBinderRarity] = useState<string | null>(null)
  const [domainFilter, setDomainFilter] = useState<string[]>([])
  /** Energy costs to show (`COST_MAX` stands for "7 and more"); empty = all. */
  const [costFilter, setCostFilter] = useState<number[]>([])
  const [dragOverSection, setDragOverSection] = useState<DeckSection | null>(null)
  const [dragRejectSection, setDragRejectSection] = useState<DeckSection | null>(null)
  const [draggingCardId, setDraggingCardId] = useState<string | null>(null)
  /** Dragging a card out of a list (deck, wishlist, cart, borrowed): dropping it outside that list removes one copy. */
  const removeDrag = useRef<{ zone: string; remove: () => void } | null>(null)
  const [removing, setRemoving] = useState(false)
  useEffect(() => {
    if (!removing) return
    const inSource = (e: DragEvent) =>
      !!(e.target instanceof Element && e.target.closest(`[data-remove-src="${removeDrag.current?.zone}"]`))
    const over = (e: DragEvent) => {
      if (inSource(e)) return
      e.preventDefault()
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'move'
    }
    // Removing the last copy unmounts the dragged row, so its own dragend never fires: end the drag here too.
    const finish = () => {
      removeDrag.current = null
      setRemoving(false)
    }
    const drop = (e: DragEvent) => {
      if (inSource(e)) return
      e.preventDefault()
      removeDrag.current?.remove()
      finish()
    }
    window.addEventListener('dragover', over)
    window.addEventListener('drop', drop)
    window.addEventListener('dragend', finish, true)
    document.body.dataset.removing = removeDrag.current?.zone || ''
    return () => {
      window.removeEventListener('dragover', over)
      window.removeEventListener('drop', drop)
      window.removeEventListener('dragend', finish, true)
      delete document.body.dataset.removing
    }
  }, [removing])
  const [dragOverCart, setDragOverCart] = useState<'sale' | 'wish' | null>(null)
  const [dragRejectCart, setDragRejectCart] = useState<'sale' | 'wish' | null>(null)
  const [poolHidden, setPoolHidden] = useState(() => localStorage.getItem('rb.poolHidden') === '1')
  const [dragOverBorrow, setDragOverBorrow] = useState(false)
  const [dragRejectBorrow, setDragRejectBorrow] = useState(false)
  const [deckNotice, setDeckNotice] = useState<string | null>(null)
  /** Imported cards other decks already use: the dialog asks whether to move them here. */
  const [importMove, setImportMove] = useState<null | DeckGift[]>(null)
  const [deckGifts, setDeckGifts] = useState<DeckGift[]>(loadDeckGifts)
  const deckDragged = useRef(false)

  function restoreDecks() {
    const saved = deckListUndo
    if (!saved) return
    deckListUndo = null
    setDeckUndoOn(false)
    // Decks made since then stay.
    setDecks((prev) => [...prev, ...saved.decks])
    setDeckVersions((prev) => ({ ...saved.versions, ...prev }))
    setActiveDeckId(saved.decks[0]?.id ?? null)
    setActiveSection(startSection(saved.decks[0]?.cards ?? []))
  }

  function restoreBorrowed() {
    const saved = borrowedListUndo
    if (!saved) return
    borrowedListUndo = null
    setBorrowUndoOn(false)
    setBorrowed(saved)
    setActiveBorrowedId(saved[0]?.id ?? null)
  }

  function applyDeckConfirm() {
    const pending = deckConfirm
    setDeckConfirm(null)
    if (!pending) return
    if (pending.kind === 'all') {
      if (decks.length === 0) return
      deckListUndo = { decks, versions: deckVersions }
      setDeckUndoOn(true)
      setDecks([])
      setActiveDeckId(null)
      return
    }
    if (pending.kind === 'borrowAll') {
      if (borrowed.length === 0) return
      borrowedListUndo = borrowed.slice()
      setBorrowUndoOn(true)
      setBorrowed([])
      setActiveBorrowedId(null)
      return
    }
    if (pending.kind === 'wish') {
      setWish((prev) => { const n = { ...prev }; delete n[pending.id]; return n })
      dropWishTarget(pending.id)
      return
    }
    if (pending.kind === 'settle') {
      const r = settleBorrowed(borrowed, pending.id, pending.ids, rawCollection)
      setBorrowed(r.groups)
      setCollection(r.collection)
      setBorrowNotice(t(lang, pending.from ? 'borrowed.keptDone' : 'borrowed.gaveDone', { n: r.copies }))
      return
    }
    if (pending.kind === 'borrow') {
      setBorrowed((prev) => prev.filter((x) => x.id !== pending.id))
      setActiveBorrowedId(null)
      return
    }
    if (pending.kind === 'group') return dropGroup(pending.id)
    setDecks((prev) => prev.filter((x) => x.id !== pending.id))
    setActiveDeckId((id) => (id === pending.id ? null : id))
  }

  /** Sorting by hand at the grip: a deck (also into another category), a whole category or a borrowed entry. What is open
   *  in the list folds up first, so there is something to sort between. */
  function sortByHand(e: ReactPointerEvent<HTMLElement>, id: string, kind: 'deck' | 'group' | 'borrow') {
    deckDragged.current = true
    dragRow(e.currentTarget, e, {
      row: kind === 'group' ? '.deck-group' : '.deck-acc-item',
      rows: kind === 'group' ? '.deck-group' : kind === 'deck' ? '.deck-group-head, .deck-acc-item' : '.deck-acc-item',
      heads: kind === 'deck' && deckGroups.length ? '.deck-group-head' : undefined,
      lift: () => flushSync(() => (kind === 'borrow' ? setActiveBorrowedId(null) : setActiveDeckId(null))),
      drop: (to) => {
        if (kind === 'borrow') setBorrowed((prev) => moveDeckTo(prev, id, to))
        else if (kind === 'group') setDeckGroups((prev) => moveDeckTo(prev, id, to))
        else setDecks((prev) => dropDeck(prev, deckGroups, id, to))
      },
      // The click at the end of a drag comes after this and must not open the row.
      done: () => window.setTimeout(() => { deckDragged.current = false }, 0),
    })
  }

  /** A change of the deck list in which the rows slide to their new places. */
  function glideDecks(change: () => void, then?: () => void) {
    const list = document.querySelector('.deck-list-panel .deck-accordion')
    if (list) glideRows(list, change, { then })
    else change()
  }

  /** Puts a deck into a category (null: none), `made` is one that starts with it. The category opens, and an open deck
   *  stays in sight. */
  function moveToGroup(deckId: string, group: string | null, made?: DeckGroup) {
    setGroupMenu(null)
    glideDecks(() => {
      setDeckGroups((prev) => [...prev.map((g) => (g.id === group ? { id: g.id, name: g.name } : g)), ...(made ? [made] : [])])
      setDecks((prev) => prev.map((d) => (d.id === deckId ? withGroup(d, group) : d)))
    }, () => { if (deckId === activeDeckId) document.querySelector(`[data-deck-id="${deckId}"]`)?.scrollIntoView({ block: 'start' }) })
  }

  function toggleGroup(group: DeckGroup) {
    glideDecks(() => {
      setDeckGroups((prev) => prev.map((g) => (g.id !== group.id ? g : { id: g.id, name: g.name, ...(g.closed ? {} : { closed: true }) })))
      if (!group.closed && decks.find((d) => d.id === activeDeckId)?.group === group.id) setActiveDeckId(null)
    })
  }

  function dropGroup(id: string) {
    glideDecks(() => {
      setDeckGroups((prev) => prev.filter((g) => g.id !== id))
      setDecks((prev) => prev.map((d) => (d.group === id ? withGroup(d, null) : d)))
    })
  }

  /** Deck the hand tester window is open for, and the deck whose "test your hand?" prompt shows. */
  const [handDeckId, setHandDeckId] = useState<string | null>(null)
  const [handPromptDeckId, setHandPromptDeckId] = useState<string | null>(null)
  const [hand, setHand] = useState<HandState | null>(null)
  const [handSelected, setHandSelected] = useState<number[]>([])
  const [handKept, setHandKept] = useState(false)
  /** Going first or second: in 1v1 the second player channels an extra rune on turn 1. */
  const [handFirst, setHandFirst] = useState(true)

  useEffect(() => {
    window.riftbound?.getVersion().then(setAppVersion).catch(() => {})
    void autoBackup()
    window.riftbound?.windowIsFullScreen?.().then(setIsFullScreen).catch(() => {})
    const offUpdater = window.riftbound?.onUpdater((p) => setUpdateInfo(p))
    const offFs = window.riftbound?.onFullscreen?.((v) => setIsFullScreen(v))
    return () => { offUpdater?.(); offFs?.() }
  }, [])

  async function onVersionClick() {
    const s = updateInfo?.status
    if (s === 'downloading' || s === 'checking') return
    if (s === 'available') {
      setUpdateInfo({ status: 'downloading', percent: 0, version: updateInfo?.version })
      try {
        await window.riftbound?.downloadUpdate?.()
      } catch (e) {
        setUpdateInfo({ status: 'error', message: String(e) })
      }
      return
    }
    if (s === 'downloaded') {
      try {
        await window.riftbound?.installUpdate?.()
      } catch (e) {
        setUpdateInfo({ status: 'error', message: String(e) })
      }
      return
    }
    setUpdateInfo({ status: 'checking' })
    try {
      await window.riftbound?.checkForUpdates?.()
    } catch (e) {
      setUpdateInfo({ status: 'error', message: String(e) })
    }
  }

  async function toggleFullscreen() {
    try {
      const next = await window.riftbound?.windowToggleFullscreen?.()
      if (typeof next === 'boolean') setIsFullScreen(next)
    } catch {}
  }

  function updateLabel() {
    const s = updateInfo?.status
    const ver = updateInfo?.version ? `v${updateInfo.version}` : (appVersion ? `v${appVersion}` : 'v?')
    if (s === 'checking') return t(lang, 'update.checking')
    if (s === 'available') return t(lang, 'update.available', { version: ver })
    if (s === 'downloading') return t(lang, 'update.downloading', { percent: updateInfo?.percent ?? 0 })
    if (s === 'downloaded') return t(lang, 'update.downloaded')
    if (s === 'not-available') return appVersion ? `v${appVersion}` : 'v?'
    if (s === 'error') return t(lang, 'update.error')
    return appVersion ? `v${appVersion}` : 'v?'
  }

  function updateTitle() {
    const s = updateInfo?.status
    const ver = updateInfo?.version ? `v${updateInfo.version}` : (appVersion ? `v${appVersion}` : 'v?')
    if (s === 'checking') return t(lang, 'update.titleChecking')
    if (s === 'available') return t(lang, 'update.titleAvailable', { version: ver })
    if (s === 'downloading') return t(lang, 'update.titleDownloading')
    if (s === 'downloaded') return t(lang, 'update.titleDownloaded')
    if (s === 'not-available') return t(lang, 'update.titleNotAvailable')
    if (s === 'error') return updateInfo?.message || t(lang, 'update.error')
    return t(lang, 'update.titleIdle')
  }

  useEffect(() => { document.documentElement.lang = lang }, [lang])

  function setAppLang(next: Lang) {
    setLang(next)
    saveLang(next)
    setLangMenuOpen(false)
  }

  /** Eats the click that follows this pointer press, so closing a menu does not also act on what is under it.
   *  Dropped at the next press if no click came (e.g. the press turned into a drag). */
  function swallowNextClick() {
    const stop = (e: Event) => {
      e.stopPropagation()
      e.preventDefault()
      done()
    }
    const done = () => {
      document.removeEventListener('click', stop, true)
      document.removeEventListener('pointerdown', done, true)
    }
    document.addEventListener('click', stop, true)
    setTimeout(() => document.addEventListener('pointerdown', done, true))
  }

  useEffect(() => {
    if (!langMenuOpen && !rarityMenuOpen && !abilityMenuOpen && !exportMenuOpen) return
    function onDocPointerDown(e: PointerEvent) {
      const t = e.target as Node
      if (langMenuOpen && langMenuRef.current && !langMenuRef.current.contains(t)) setLangMenuOpen(false)
      if (rarityMenuOpen && rarityMenuRef.current && !rarityMenuRef.current.contains(t)) setRarityMenuOpen(false)
      if (abilityMenuOpen && abilityMenuRef.current && !abilityMenuRef.current.contains(t)) setAbilityMenuOpen(false)
      if (exportMenuOpen && exportMenuRef.current && !exportMenuRef.current.contains(t)) {
        setExportMenuOpen(false)
        swallowNextClick()
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setLangMenuOpen(false)
        setRarityMenuOpen(false)
        setAbilityMenuOpen(false)
        setExportMenuOpen(false)
      }
    }
    document.addEventListener('pointerdown', onDocPointerDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDocPointerDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [langMenuOpen, rarityMenuOpen, abilityMenuOpen, exportMenuOpen])

  useEffect(() => {
    // The thumbnail index must be in before the first grid renders, or every tile would start on the full art.
    Promise.all([
      fetch(new URL('cards.json', window.location.href)).then((r) => {
        if (!r.ok) throw new Error('cards.json fehlt')
        return r.json()
      }),
      loadThumbIndex(),
    ])
      .then(([data]: [Catalog, void]) => setCatalog(data))
      .catch((e: Error) => setError(e.message))
    // Bundled prices.json first, then the live copy from GitHub; newest updatedAt wins.
    const keepNewer = (b: PriceBook | null) => { if (b) setPriceBook((prev) => newerPriceBook(prev, b)) }
    keepNewer(loadCachedPrices())
    loadBundledPrices().then(keepNewer)
    fetchRemotePrices().then(keepNewer)
    loadPriceHistory().then(setPriceHistory)
    fetch(new URL('card-keywords.json', window.location.href))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: CardKeywordBook | null) => { if (data?.byCardId) setCardKeywordBook(data) })
      .catch(() => {})
    fetch(new URL('card-errata.json', window.location.href))
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { byName?: Record<string, CardErrata> } | null) => { if (data?.byName) setErrata(data.byName) })
      .catch(() => {})
  }, [])

  useEffect(() => saveCollection(rawCollection), [rawCollection])
  useEffect(() => saveDecks(decks), [decks])
  useEffect(() => saveDeckGroups(deckGroups), [deckGroups])
  // Opened from elsewhere, a deck brings its folded category along.
  useEffect(() => {
    const group = decks.find((d) => d.id === activeDeckId)?.group
    setDeckGroups((prev) => (group && prev.some((g) => g.id === group && g.closed) ? prev.map((g) => (g.id === group ? { id: g.id, name: g.name } : g)) : prev))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when another deck opens
  }, [activeDeckId])
  useEffect(() => saveBorrowed(borrowed), [borrowed])
  useEffect(() => saveWish(wish), [wish])
  useEffect(() => saveSales(saleList), [saleList])
  useEffect(() => saveSaleAsks(saleAsks), [saleAsks])
  useEffect(() => saveSoldLog(soldLog), [soldLog])
  useEffect(() => saveDeckVersions(deckVersions), [deckVersions])
  useEffect(() => saveNoted(noted), [noted])
  useEffect(() => saveBanner(banner), [banner])
  // Every change of a deck lands in its history. Only once the catalogue is in, because loading it tidies the decks.
  useEffect(() => { if (catalog) setDeckVersions((prev) => recordVersions(prev, decks)) }, [decks, catalog])
  // Rules and FAQ load behind the catalogue, so the first screen never waits for them.
  useEffect(() => {
    if (!catalog) return
    void loadRules().then((f) => { setRulesFile(f); setRulesFailed(!f) })
    void loadRulings(rulings).then((f) => {
      setRulingsFailed(!f)
      if (f && f !== rulings) { setRulings(f); saveRulingsFile(f) }
    }).catch(() => setRulingsFailed(true))
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per start
  }, [catalog])
  // Ctrl+K opens the quick search, except over a dialog that holds unsaved input. In the capture phase, because some
  // fields (the deck name) keep their keys to themselves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'k') return
      e.preventDefault()
      if (e.repeat) return
      hushPeek()
      setSpotOpen((open) => !open && !soldAsk && !buyAsk && !importMove && !deckConfirm && !clearSec && !sheetFor)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [soldAsk, buyAsk, importMove, deckConfirm, clearSec, sheetFor])

  /** Adds new official matches; only the newest request may write its result. */
  async function refreshOfficial(p: OfficialPlayer, prev: OfficialFile | null) {
    const seq = ++officialSeq.current
    // Written together with the own file, so both always stand at the same event.
    const tally = toTally(records)
    const keep = (file: OfficialFile) => {
      setOfficial(file)
      saveOfficialFile(file)
      const counted = fromTally(tally)
      setRecords(counted)
      saveRecordsFile(counted)
    }
    setOfficialState('busy')
    setOfficialProgress(null)
    try {
      const file = await loadOfficial(p, prev, (done, total, soFar) => {
        if (seq !== officialSeq.current) return false
        if (done % 10 === 0 || done === total) setOfficialProgress({ done, total })
        // The first run takes minutes: show and keep what is there, so closing the app loses nothing.
        if (soFar) keep(soFar)
      }, undefined, tally)
      if (seq !== officialSeq.current) return
      keep(file)
      setOfficialState('idle')
    } catch {
      if (seq === officialSeq.current) setOfficialState('error')
    }
  }
  const totalOf = useCallback((id: string | null) => recordOf(records.players, id), [records])
  /** Sets the Riot ID. The same player keeps the matches found so far. */
  function linkPlayer(next: OfficialPlayer) {
    const keep = player && official && `${player.name}#${player.tag}`.toLowerCase() === `${next.name}#${next.tag}`.toLowerCase()
    const file: OfficialFile = keep ? official : { player: null, at: 0, from: RIOT_START, done: [], events: loadOldEvents(next.name) }
    setPlayer(next)
    savePlayer(next)
    setOfficial(file)
    saveOfficialFile(file)
    void refreshOfficial(next, file)
  }
  /** The events the user is signed up for around the home location; `all` reads every player list again. */
  async function refreshMyEvents(all: boolean) {
    if (!player || !storeHome) return
    const seq = ++myEventsSeq.current
    myEventsTried.current = Date.now()
    setMyEventsState('busy')
    try {
      const file = await loadMyEvents({ id: official?.player ?? null, ...player }, storeHome, myEvents, all, (soFar) => {
        if (seq !== myEventsSeq.current) return false
        if (soFar) setMyEvents(soFar)
      })
      if (seq !== myEventsSeq.current) return
      setMyEvents(file)
      setMyEventsState('idle')
    } catch (e) {
      if (seq === myEventsSeq.current) setMyEventsState(e instanceof PlaceNotFound ? 'noplace' : 'error')
    }
  }
  useEffect(() => { saveMyEventsFile(myEvents) }, [myEvents])
  // Another player or place: the search for the old one stops, and the new one need not wait.
  useEffect(() => {
    myEventsSeq.current++
    myEventsTried.current = 0
    setMyEventsState('idle')
  }, [player, storeHome])
  // On the home page, again after two hours or for another player or place, and 15 minutes after a search that failed.
  // A running one goes on while the user is in other tabs. The short delay lets the search for past matches start
  // first: while that one runs (minutes, the first time) this one waits.
  useEffect(() => {
    if (tab !== 'home' || !player || !storeHome || officialState === 'busy' || myEventsState === 'busy') return
    const fresh = myEvents?.who === riotKey(player) && myEvents.home === storeHome && Date.now() - myEvents.at < 2 * 3600000
    if (fresh || Date.now() - myEventsTried.current < 15 * 60000) return
    const timer = window.setTimeout(() => void refreshMyEvents(false), 1500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- myEvents is the result, not a reason to search again
  }, [tab, player, storeHome, officialState, myEventsState])
  /** The user's record against everybody met at official events, by lower case player name. */
  const rivals = useMemo(() => new Map(recordsBy(officialMatches ?? [], (m) => m.opp.toLowerCase()).map((r) => [r.key, r])), [officialMatches])

  /** Everybody's record is counted once; until then `from` stands at the platform's first day. */
  const counted = records.from > RIOT_START
  // At the start, at most once an hour, and at once while the records of all players are missing.
  useEffect(() => {
    if (player && !(counted && official && Date.now() - official.at < 3600000)) void refreshOfficial(player, official)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once at the start
  }, [])
  /** The sold list by month (YYYY-MM), newest first. */
  const soldMonths = useMemo(() => {
    const m = new Map<string, SoldEntry[]>()
    for (const e of [...soldLog].sort((a, b) => b.at.localeCompare(a.at))) m.set(e.at.slice(0, 7), [...(m.get(e.at.slice(0, 7)) || []), e])
    return [...m]
  }, [soldLog])
  // A card that leaves the cart (sold or removed) drops its listing price.
  useEffect(() => {
    setSaleAsks((prev) => {
      const gone = Object.keys(prev).filter((id) => !saleList[id])
      if (!gone.length) return prev
      const next = { ...prev }
      for (const id of gone) delete next[id]
      return next
    })
  }, [saleList])
  useEffect(() => saveCopies(copies), [copies])
  useEffect(() => saveWishTargets(wishTargets), [wishTargets])
  useEffect(() => saveAlertsSeen(alertsSeen), [alertsSeen])

  const cards = catalog?.cards || []
  const sets = catalog?.sets || {}
  const priceBook = useMemo(() => zeroPlainRunes(rawPriceBook, cards), [rawPriceBook, cards])
  // Units are errata'd as "Name, Subtitle"; spells carry a champion subtitle but are listed by name.
  const errataFor = (c: Card): CardErrata | undefined =>
    (c.subtitle ? errata[`${c.name}, ${c.subtitle}`.toLowerCase()] : undefined) || errata[c.name.toLowerCase()]
  const allTypes = useMemo(() => {
    const s = new Set<string>()
    for (const c of cards) for (const t of c.types || []) if (t) s.add(t)
    return [...s].sort((a, b) => a.localeCompare(b))
  }, [cards])

  function displayName(c: Card) {
    return displayCardName(c)
  }

  function isPromoCard(c: Card) {
    if ((c.tags || []).includes('promo')) return true
    return String(c.set || '').endsWith('-NN')
  }

  /** Domain, signed/over/promo, and search haystack. Set and type stay catalog-only. */
  function matchesSharedFilters(c: Card, query: string) {
    if (!cardMatchesDomains(c.domains, domainFilter)) return false
    if (!costMatches(c.energy, costFilter)) return false
    if (raritySigned || rarityOver || rarityPromo || rarityUltimate || rarityPick.length) {
      const hit =
        rarityPick.includes(c.rarity ?? '') ||
        (raritySigned && !!c.signed) ||
        (rarityOver && !!c.overnumbered) ||
        (rarityPromo && isPromoCard(c)) ||
        (rarityUltimate && c.rarity === 'Ultimate Rare')
      if (!hit) return false
    }
    if (!abilityFilter.every((id) => ABILITIES.find((a) => a.id === id)?.re.test(c.rulesText || ''))) return false
    return cardMatchesQuery(c, query)
  }

  function matchesFilters(c: Card, query: string) {
    if (setFilter && c.set !== setFilter) return false
    if (typeFilter && !(c.types || []).includes(typeFilter)) return false
    return matchesSharedFilters(c, query)
  }

  const legendNames = useMemo(() => legendsByPrint(cards), [cards])
  const byId = useMemo(() => {
    const m = new Map<string, Card>()
    for (const c of cards) m.set(c.id, c)
    return m
  }, [cards])

  /** The collection the app works with: plain runes are bulk nobody tracks, so their stored counts are
   *  left out of everything (value, progress, decks, sales). Nothing is deleted from storage;
   *  alt art runes stay tracked. */
  const collection = useMemo(() => withoutPlainRunes(rawCollection, byId), [rawCollection, byId])
  const isUntracked = useCallback((id: string) => { const c = byId.get(id); return !!c && isPlainRune(c) }, [byId])

  // One time fold (and after imports): normal copies of foil only cards become foil.
  useEffect(() => {
    if (!byId.size) return
    setCollection((prev) => foldFoilOnly(prev, byId))
    setWish((prev) => foldFoilOnly(prev, byId))
  }, [byId, rawCollection, wish])

  function foilOnlyId(id: string) {
    const c = byId.get(id)
    return c ? isFoilOnly(c) : false
  }

  // Copy details follow the counts: sold or removed copies drop their details too.
  // An empty collection is skipped so a failed load never wipes the details.
  useEffect(() => {
    if (!byId.size || Object.keys(rawCollection).length === 0) return
    setCopies((prev) => fitCopyBook(prev, rawCollection, foilOnlyId))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [byId, rawCollection])

  useEffect(() => {
    if (!cards.length) return
    setDecks((prev) => {
      let changed = false
      let notice: string | null = null
      const next = prev.map((d) => {
        const m = migrateDeck(d, byId)
        const s = sanitizeDeckCards(m.cards, byId)
        const cardsChanged = s.trimmed > 0 || s.copyRemoved > 0 || s.battlefieldRemoved > 0 || s.domainRemoved > 0 || m !== d
        if (cardsChanged) {
          changed = true
          if (d.id === activeDeckId && s.notice) notice = s.notice
          return { ...m, cards: s.cards }
        }
        return m
      })
      if (notice) {
        // Defer so we don't call setState of another hook inside this updater
        queueMicrotask(() => setDeckNotice(notice))
      }
      return changed ? next : prev
    })
    // activeDeckId intentionally omitted: only sanitize when catalog/byId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards, byId])

  // Filter on a deferred copy so typing stays responsive while 1600+ tiles re-render.
  const deferredQ = useDeferredValue(q)
  const filtered = useMemo(() => {
    const query = deferredQ.trim().toLowerCase()
    return cards.filter((c) => matchesFilters(c, query))
  }, [cards, deferredQ, setFilter, typeFilter, domainFilter, costFilter, raritySigned, rarityOver, rarityPromo, rarityUltimate, rarityPick, abilityFilter])

  const ownedCards = useMemo(
    () => cards.filter((c) => ownedQty(collection[c.id]) > 0),
    [cards, collection],
  )
  const borrowedTotals = useMemo(() => borrowedQtyById(borrowed), [borrowed])
  /** Copies borrowed from other people: shown in the catalogue's Owned only and usable in decks, but not part of the collection. */
  const borrowedInTotals = useMemo(() => borrowedQtyById(borrowed, true), [borrowed])
  const borrowedInFrom = useMemo(() => borrowedFromById(borrowed), [borrowed])

  const totals = useMemo(() => {
    let copies = 0
    let unique = 0
    for (const id of Object.keys(collection)) {
      const n = ownedQty(collection[id])
      if (n > 0) {
        unique += 1
        copies += n
      }
    }
    return { unique, copies, catalog: cards.length }
  }, [collection, cards.length])

  const collectionValue = useMemo(() => {
    if (!priceBook) return null
    let sum = 0
    let priced = 0
    for (const [id, o] of Object.entries(collection)) {
      const p = priceBook.cards[id]
      if (!p) continue
      const add = cardEur(copies[id], o, foilOnlyId(id), p)
      if (add > 0) {
        sum += add
        priced += 1
      }
    }
    return { sum, priced }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, copies, priceBook, byId])

  /** Collection with every copy weighted by its condition factor, for the value history line. */
  const weightedCollection = useMemo(() => {
    const out: Collection = {}
    for (const [id, o] of Object.entries(collection)) {
      if (!copies[id]) { out[id] = o; continue }
      const w = { qty: 0, foil: 0 }
      for (const g of copyGroups(copies[id], o, foilOnlyId(id))) w[g.foil ? 'foil' : 'qty'] += g.n * CONDITION_FACTOR[g.cond]
      out[id] = w
    }
    return out
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collection, copies, byId])

  /** Purchase price vs. worth today, for copies with a purchase price or a pack price. */
  const invest = useMemo(() => {
    let copiesN = 0
    let paid = 0
    let worth = 0
    const rows: InvestRow[] = []
    for (const [id, lots] of Object.entries(copies)) {
      const card = byId.get(id)
      if (!card || !lots.some((l) => lotCost(l) != null)) continue
      const r = cardInvest(lots, collection[id], isFoilOnly(card), priceBook?.cards[id])
      if (!r.copies) continue
      copiesN += r.copies
      paid += r.paid
      worth += r.worth
      rows.push({ card, ...r })
    }
    return { copies: copiesN, paid, worth, rows }
  }, [copies, collection, byId, priceBook])

  /** Owned cards with copies of REVIEW_MIN_EUR or more whose source is still open, most valuable first.
   *  Built from the data itself, so the review can stop any time and pick up where it left off. */
  const reviewStack = useMemo(() => {
    const out: { card: Card; n: number; eur: number }[] = []
    for (const [id, o] of Object.entries(collection)) {
      const card = byId.get(id)
      if (!card) continue
      const p = priceBook?.cards[id]
      const n = unsourcedCopies(copies[id], o, isFoilOnly(card), p, REVIEW_MIN_EUR)
      if (n) out.push({ card, n, eur: cardEur(copies[id], o, isFoilOnly(card), p) })
    }
    return out.sort((a, b) => b.eur - a.eur)
  }, [collection, copies, byId, priceBook])
  const reviewOpen = reviewStack.filter((r) => !reviewSkipped.includes(r.card.id))
  const reviewCard = (reviewId && ownedQty(collection[reviewId]) > 0 ? byId.get(reviewId) : undefined) ?? reviewOpen[0]?.card
  const reviewLeft = reviewStack.find((r) => r.card.id === reviewCard?.id)?.n ?? 0
  const reviewNextCard = reviewOpen.find((r) => r.card.id !== reviewCard?.id)?.card

  /** Done cards count, unfinished ones are skipped for this session. */
  function reviewNext() {
    if (!reviewCard) return
    if (reviewLeft > 0) setReviewSkipped((s) => [...s, reviewCard.id])
    else setReviewDone((d) => d + 1)
    setReviewId(null)
  }

  useEffect(() => { preloadArt(reviewNextCard?.image) }, [reviewNextCard])

  // → moves on, unless the user is typing a price.
  useEffect(() => {
    if (tab !== 'sales' || salesView !== 'review') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'ArrowRight' || cardLightbox || spotOpen || (e.target as HTMLElement)?.closest?.('input, select, textarea')) return
      e.preventDefault()
      reviewNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const pricePoints = useMemo(() => {
    const points = historyPoints(priceHistory, priceBook)
    // Older snapshots still carry rune prices; drop them so plain runes add nothing there too.
    for (const c of cards) {
      if (!isPlainRune(c)) continue
      for (const p of points) {
        delete p.n[c.id]
        delete p.f[c.id]
      }
    }
    return points
  }, [priceHistory, priceBook, cards])

  /** Copies decks handed to other decks by an import (`DeckGift`), as they still hold. */
  const gifts = useMemo(() => givenCopies(deckGifts, decks), [deckGifts, decks])
  useEffect(() => saveDeckGifts(deckGifts), [deckGifts])

  /** Per card: the decks that use it and how many copies each (all sections together), without copies a
   *  deck gave to another one. */
  const decksByCard = useMemo(() => {
    const m = new Map<string, DeckUse[]>()
    for (const d of decks) {
      for (const [id, all] of deckTotalQtyById(d.cards)) {
        const qty = all - gifts.reduce((s, g) => s + (g.from === d.id && g.id === id ? g.qty : 0), 0)
        if (qty > 0) m.set(id, [...(m.get(id) || []), { id: d.id, name: d.name, qty }])
      }
    }
    return m
  }, [decks, gifts])

  /** Every print of a card (alt art, overnumbered, signed, reprints in later sets) by `cardKey`. */
  const printsByKey = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const c of cards) {
      // Plain runes are not tracked: an alt art Fury Rune must not count as (or be covered by) a plain one.
      if (isPlainRune(c)) continue
      const k = cardKey(c)
      m.set(k, [...(m.get(k) || []), c.id])
    }
    return m
  }, [cards])

  function printsOf(id: string) {
    const c = byId.get(id)
    return c ? printsByKey.get(cardKey(c)) || [id] : [id]
  }

  /** Copies a deck can use of a card, counting every print of it (owning the alt art covers the base card). */
  function poolAvailable(id: string) {
    return printsOf(id).reduce((s, pid) => s + availableForDecks(pid), 0)
  }

  /** Copies of each card in a deck that the collection covers. A card's own print serves it first, then
   *  the spare copies of its other prints (alt arts, reprints) fill the gaps, so no copy counts twice.
   *  Other decks never take copies away here: a card another deck uses, or that an import moved there
   *  (`DeckGift`), only gets a tag (Stefan, Dec 2026). */
  function deckCoverage(d: Deck) {
    const lines: { id: string; key: string; need: number; own: number }[] = []
    const pool = new Map<string, number>()
    const untracked = new Map<string, number>()
    const free = availableForDecks
    for (const [id, need] of deckTotalQtyById(d.cards)) {
      const c = byId.get(id)
      // Plain runes are not tracked, so a deck never misses them.
      if (c && isPlainRune(c)) { untracked.set(id, need); continue }
      const key = c ? cardKey(c) : id
      lines.push({ id, key, need, own: free(id) })
      if (!pool.has(key)) pool.set(key, printsOf(id).reduce((s, pid) => s + free(pid), 0))
    }
    const out = coverDeckLines(lines, pool)
    for (const [id, need] of untracked) out.set(id, need)
    return out
  }

  /** Other decks that use this card in any print, with their copies, and whether the collection has
   *  enough copies for this deck and all of them together. */
  function otherDeckUses(id: string, deck: Deck) {
    const byDeck = new Map<string, DeckUse>()
    for (const pid of printsOf(id)) {
      for (const u of decksByCard.get(pid) || []) {
        if (u.id === deck.id) continue
        const cur = byDeck.get(u.id)
        byDeck.set(u.id, cur ? { ...cur, qty: cur.qty + u.qty } : { ...u })
      }
    }
    const uses = [...byDeck.values()]
    const own = new Set(printsOf(id))
    const here = deck.cards.filter((dc) => own.has(dc.id)).reduce((s, dc) => s + dc.qty, 0)
    const enough = poolAvailable(id) >= here + uses.reduce((s, u) => s + u.qty, 0)
    return { uses, enough }
  }

  /** "Also in Deck ×n" pills for the deck builder; orange when the copies do not cover every deck. */
  function otherDeckPills(id: string, deck: Deck) {
    const c = byId.get(id)
    if (c && isPlainRune(c)) return []
    const { uses, enough } = otherDeckUses(id, deck)
    return uses.map((u) => (
      <button
        key={u.id}
        type="button"
        className={`ban-badge other-deck-badge${enough ? '' : ' short'}`}
        title={enough ? t(lang, 'decks.alsoInHint', { deck: u.name }) : t(lang, 'decks.alsoInShort', { deck: u.name })}
        onClick={() => openDeck(u.id)}
      >{t(lang, 'decks.alsoIn', { deck: u.name, n: u.qty })}</button>
    ))
  }

  /** Copies no deck needs: what you can play with (owned + borrowed in − lent out) minus what all decks
   *  together use, so a card in two built decks needs both decks' copies. */
  function spareCopies(id: string) {
    const need = (decksByCard.get(id) || []).reduce((s, u) => s + u.qty, 0)
    return Math.max(0, availableForDecks(id) - need)
  }

  /** Sidebar tab change: every search and filter starts clean in the new tab (they are shared between tabs). */
  /** Searches and filters are shared by the tabs, so another tab or another set starts without them. */
  function resetFilters() {
    setQ('')
    setSetFilter('')
    setTypeFilter('')
    setOwnedOnly(false)
    setRaritySigned(false)
    setRarityOver(false)
    setRarityPromo(false)
    setRarityUltimate(false)
    setRarityPick([])
    setAbilityFilter([])
    setDomainFilter([])
    setCostFilter([])
    setBinderRarity(null)
    setBinderMissing(false)
    setBinderMissingFoil(false)
    setOwnedBorrowedOnly(false)
    setOwnedNotInDeck(false)
    setSaleQ('')
    setSaleOwnedOnly(true)
    setDeckOwnedOnly(false)
  }

  function switchTab(next: Tab) {
    if (next !== tab) resetFilters()
    // The open deck shows its top again.
    if (next === 'decks' && next !== tab && activeDeck) setActiveSection(startSection(activeDeck.cards))
    setTab(next)
  }

  /** The open tab's own entry leads back to its start: out of a binder to the sets, else to the top. */
  function clickTab(next: Tab) {
    if (next !== tab) return switchTab(next)
    if (inSets) return leaveSet()
    document.querySelector('.main')?.scrollTo({ top: 0, behavior: 'smooth' })
  }

  /** A binder, the wishlist or the value history is open over the list of sets. */
  const inSets = tab === 'collection' && (binderView != null || wishOpen || valueOpen != null)
  function leaveSet() {
    setBinderView(null)
    setWishOpen(false)
    setValueOpen(null)
    resetFilters()
  }

  /** Mouse back button: closes the window on top (as Escape does), leaves the binder, then goes to the tab before. */
  const trail = useRef<Tab[]>([])
  useEffect(() => { if (trail.current.at(-1) !== tab) trail.current = [...trail.current.slice(-19), tab] }, [tab])
  const goBack = useStable(() => {
    if (document.querySelector('.card-lightbox:not(.leaving)')) {
      (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    } else if (inSets) leaveSet()
    else if (trail.current.length > 1) {
      trail.current.pop()
      switchTab(trail.current.at(-1)!)
    }
  })
  /** Ctrl+F: into the search field of the open view; a view without one gets the quick search. */
  const findHere = useStable(() => {
    const field = [...document.querySelectorAll<HTMLInputElement>('.main .search-wrap input')].find((el) => el.getClientRects().length)
    if (!field) return setSpotOpen(true)
    field.focus()
    field.select()
  })
  useEffect(() => {
    const onMouse = (e: MouseEvent) => {
      if (e.button !== 3) return
      e.preventDefault()
      goBack()
    }
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 'f') return
      if (document.querySelector('.card-lightbox:not(.leaving)')) return
      e.preventDefault()
      if (!e.repeat) findHere()
    }
    window.addEventListener('mouseup', onMouse)
    window.addEventListener('keydown', onKey, true)
    return () => {
      window.removeEventListener('mouseup', onMouse)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [goBack, findHere])

  /** The list of sets keeps its place while a binder is open. */
  const setsAt = useRef(0)
  useLayoutEffect(() => {
    if (tab !== 'collection') setsAt.current = 0
    else if (!inSets) document.querySelector('.main')!.scrollTop = setsAt.current
  }, [tab, inSets])

  function openWish() { setTab('collection'); setBinderView(null); setValueOpen(null); setWishOpen(true) }
  function openValue(range: ValueRange = '90') { setTab('collection'); setBinderView(null); setWishOpen(false); setValueOpen(range) }
  function openSet(id: string | null) {
    switchTab('collection')
    setWishOpen(false)
    setValueOpen(null)
    setBinderView(id)
    // Also when another set was open with its filters on (quick search).
    resetFilters()
    setBinderOwnedOnly(false)
  }

  /** A set's binder from its tile, at one rarity when that was clicked. */
  function openBinder(id: string, rarity?: string) {
    setBinderView(id)
    setBinderRarity(rarity ?? null)
    setQ('')
    setBinderOwnedOnly(false)
    setBinderMissing(false)
    setBinderMissingFoil(false)
  }

  /** The tournament deck list for an event, with the open deck when it is complete. */
  const sheetForEvent = decks.length === 0 ? undefined : (ev: MyEvent) => {
    const deck = decks.find((d) => d.id === activeDeckId && isDeckComplete(d.cards)) ?? decks.find((d) => isDeckComplete(d.cards)) ?? decks[0]
    setSheetFor({ deckId: deck.id, event: ev.name, date: localDay(new Date(ev.startsAt)) })
  }

  /** Closes the windows over the tabs, before a jump to somewhere else. */
  function leaveDialogs() {
    setEventOpen(null)
    setCardLightbox(null)
    setMatchupDeckId(null)
    setStatsDeckId(null)
    setHandDeckId(null)
    setHistoryDeckId(null)
    setSheetFor(null)
    setBannerOpen(false)
    closeSetup()
    setNotesOpen(false)
    setSharePreview(null)
    setCmExport(null)
    setDeckExportText(null)
  }

  /** Da Rules at one rule or FAQ question. */
  function openRule(to: RulesTarget) {
    const card = cardLightbox ?? undefined
    leaveDialogs()
    switchTab('rules')
    setRulesTarget({ ...to, card })
  }

  /** What the quick search can do besides finding things. */
  function spotActions(): SpotAction[] {
    return [
      ...SIDEBAR.flatMap(([id, key, icon, words]) => (key === undefined ? [] : [{ id: `tab-${id}`, label: t(lang, key), icon, words: `${t(lang === 'de' ? 'en' : 'de', key)} ${words}`, run: () => switchTab(id) }])),
      { id: 'buy', label: t(lang, 'buy.open'), icon: 'card-plus', words: 'einkauf kaufen kauf purchase buy order', run: () => openBuyAsk([]) },
      { id: 'deck', label: t(lang, 'decks.new'), icon: 'plus', words: 'neues deck bauen erstellen new build create', run: () => { switchTab('decks'); newDeck() } },
      { id: 'wish', label: t(lang, 'wish.title'), icon: 'heart', words: 'wunschliste wishlist wish list preisalarm alert', run: openWish },
      { id: 'value', label: t(lang, 'value.open'), icon: 'trending-up', words: 'wert verlauf value history preise prices', run: () => openValue() },
      { id: 'review', label: t(lang, 'sales.viewReview'), icon: 'tag', words: 'herkunft quelle source', run: openReview },
      { id: 'banner', label: t(lang, 'banner.change'), icon: 'image', words: 'legend hintergrund titelbild background', run: () => { switchTab('home'); setBannerOpen(true) } },
      { id: 'setup', label: t(lang, 'setup.title'), icon: 'user', words: 'riot id einrichten konto account profil ort willkommen welcome setup', run: () => { switchTab('home'); setSetup('id') } },
      { id: 'dates', label: t(lang, 'home.dates'), icon: 'calendar', words: 'termine release dates roadmap', run: () => goFromHome('roadmap') },
      { id: 'notes', label: t(lang, 'notes.title'), icon: 'file-down', words: 'neu neuigkeiten changelog version update', run: () => setNotesOpen(true) },
      { id: 'lang', label: `${t(lang, 'lang.label')}: ${t(lang, lang === 'de' ? 'lang.en' : 'lang.de')}`, icon: 'globe', words: 'sprache language deutsch englisch english german', run: () => setAppLang(lang === 'de' ? 'en' : 'de') },
    ]
  }

  /** What the quick search shows about a card: prices, copies, and the decks that run any print of it. */
  function spotInfo(c: Card) {
    const prints = isPlainRune(c) ? [c.id] : printsOf(c.id)
    const n = ownedQty(collection[c.id])
    const others = prints.reduce((s, id) => s + ownedQty(collection[id]), 0) - n
    const uses = new Map<string, DeckUse>()
    for (const u of prints.flatMap((id) => decksByCard.get(id) ?? [])) uses.set(u.id, { ...u, qty: u.qty + (uses.get(u.id)?.qty ?? 0) })
    return (
      <>
        <PriceBits entry={priceBook?.cards[c.id]} lang={lang} foilOnly={isFoilOnly(c)} />
        <p className="sub">
          {isPlainRune(c) ? t(lang, 'runes.untracked') : <>{t(lang, 'decks.ownsLabel')}: <b>{n}</b></>}
          {others > 0 && ` · ${t(lang, 'decks.ownsAlt', { n: others })}`}
        </p>
        <DeckUses uses={[...uses.values()]} lang={lang} onOpenDeck={(id) => { setSpotOpen(false); openDeck(id) }} />
      </>
    )
  }

  /** Links of the home page into the other tabs. */
  function goFromHome(to: HomeTarget) {
    if (to === 'value') openValue()
    else if (to === 'week') openValue('7')
    else if (to === 'buy') openBuyAsk([])
    else if (to === 'roadmap') { switchTab('stores'); setStoreView('roadmap') }
    else switchTab(to)
  }

  /** The stack of cards whose copies lack a source. */
  function openReview() {
    switchTab('sales')
    setSalesView('review')
  }

  /** Closed is answered: the welcome screen does not come again. */
  function closeSetup() {
    setSetup(null)
    if (setup === 'welcome') setNoted((n) => ({ ...n, setup: true }))
  }

  function finishHomeSetup(id: { name: string; tag: string }, place: string) {
    closeSetup()
    if (place !== storeHome) {
      saveStoreHome(place)
      setStoreQuery(place)
      // Local Events searches the new place when it opens next.
      setStoreLabel(null)
      setStoreError(null)
    }
    if (id.name !== player?.name || id.tag !== player.tag) linkPlayer({ ...id })
  }

  /** Shows one card in the catalogue: the tab's filters reset, then the search holds its code. */
  function showInCatalog(c: Card) {
    setCardLightbox(null)
    switchTab('catalog')
    setQ(c.code)
  }

  /** Opens a deck in the Decks tab (from a card tile or the card detail). */
  function openDeck(deckId: string) {
    leaveDialogs()
    setTab('decks')
    unfoldDeck(deckId)
  }

  function unfoldDeck(deckId: string) {
    setActiveDeckId(deckId)
    setActiveSection(startSection(decks.find((d) => d.id === deckId)?.cards ?? []))
    scrollDeckToTop(deckId)
  }

  /** The deck list renders on the next frame (a deck open above it collapses); then the opened deck starts at
   *  the top of the list, so it never opens scrolled down into its sideboard. A jump, not a smooth scroll:
   *  the collapsing deck and the loading rows shift the layout and cut a smooth scroll short. */
  function scrollDeckToTop(deckId: string) {
    window.setTimeout(() => document.querySelector(`[data-deck-id="${deckId}"]`)?.scrollIntoView({ block: 'start' }), 60)
  }

  const setProgress = useMemo(() => {
    const known = BINDER_SET_ORDER.filter((id) => id in sets)
    const knownSet = new Set<string>(known)
    const rest = Object.keys(sets).filter((id) => !knownSet.has(id))
    let order = [...known, ...rest]
    if (hideNexusNight) order = order.filter((id) => !String(id).endsWith('-NN'))
    const out: SetProgress[] = []
    for (const id of order) {
      // Plain runes are not tracked, so they are not part of a set's progress either.
      const setCards = cards.filter((c) => c.set === id && !isPlainRune(c))
      let owned = 0
      let foilOwned = 0
      let eur = 0
      let eurAny = false
      let missingEur = 0
      let missingAny = false
      for (const c of setCards) {
        const o = collection[c.id]
        const n = ownedQty(o)
        if (hasFoilCopy(c, o)) foilOwned += 1
        if (n <= 0) {
          // What it costs to finish the set: one copy of every missing card.
          const u = unitEur(priceBook?.cards[c.id], isFoilOnly(c))
          if (u != null) { missingEur += u; missingAny = true }
          continue
        }
        owned += 1
        if (!priceBook) continue
        const add = cardEur(copies[c.id], o, isFoilOnly(c), priceBook.cards[c.id])
        if (add > 0) {
          eur += add
          eurAny = true
        }
      }
      const total = setCards.length
      out.push({
        id,
        name: sets[id] || id,
        total,
        owned,
        pct: total ? Math.round((owned / total) * 100) : 0,
        eur: eurAny ? eur : null,
        foilOwned,
        foilTotal: setCards.filter((c) => !isPlainRune(c)).length,
        missingEur: missingAny ? missingEur : null,
      })
    }
    return out
  }, [cards, sets, collection, copies, priceBook, hideNexusNight])

  // Rebuilt only when what the tiles show changes, not on every keystroke.
  // bump and openCardLightbox only call state setters, so the captured versions stay correct.
  /** The catalogue behind its owned filters (borrowed cards count as there) and its order. */
  const catalogCards = useMemo(() => {
    const list = filtered.filter((c) => (!ownedOnly || ownedQty(collection[c.id]) > 0 || borrowedInTotals.has(c.id))
      && (!ownedBorrowedOnly || borrowedInTotals.has(c.id))
      && (!ownedNotInDeck || (!isPlainRune(c) && spareCopies(c.id) > 0)))
    if (ownedSort === 'set') return list
    // Price of one copy: the foil price when you only have foils or the card only exists as foil.
    const price = new Map(list.map((c) => {
      const o = collection[c.id]
      return [c.id, unitEur(priceBook?.cards[c.id], isFoilOnly(c) || (!o?.qty && !!o?.foil))]
    }))
    const dir = ownedSort === 'price-asc' ? 1 : -1
    return list.sort((a, b) => {
      const pa = price.get(a.id), pb = price.get(b.id)
      return pa == null || pb == null ? (pa == null ? 1 : 0) - (pb == null ? 1 : 0) : dir * (pa - pb)
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps -- spareCopies reads the decks and the borrowed copies listed here
  }, [filtered, ownedOnly, ownedBorrowedOnly, ownedNotInDeck, ownedSort, collection, borrowedInTotals, borrowedTotals, decksByCard, priceBook])

  const openTile = useStable(openCardLightbox)
  const bumpTile = useStable((id: string, field: 'qty' | 'foil', delta: number) => bump(id, field, delta))
  const openTileDeck = useStable(openDeck)
  /** The catalogue opens with its first rows; the other tiles follow in the background, so the click never waits. */
  const catalogAll = useDeferredValue(tab === 'catalog')
  const catalogGrid = useMemo(() => catalogCards.map((c) => (
    <CardTile
      key={c.id}
      c={c}
      o={collection[c.id] || NONE}
      lang={lang}
      priceEntry={priceBook?.cards[c.id]}
      variant="catalog"
      errata={!!errataFor(c)}
      inDecks={decksByCard.get(c.id)}
      onOpenDeck={openTileDeck}
      // With Borrowed only, only borrowed copies can go back: never more than you borrowed.
      spare={ownedNotInDeck ? (ownedBorrowedOnly ? Math.min(spareCopies(c.id), borrowedInTotals.get(c.id) || 0) : spareCopies(c.id)) : undefined}
      borrowedFrom={borrowedInFrom.get(c.id)}
      onOpen={openTile}
      onBump={bumpTile}
    />
    // eslint-disable-next-line react-hooks/exhaustive-deps -- catalogCards already follows the owned filters
  )), [catalogCards, collection, lang, priceBook, errata, decksByCard, borrowedInFrom])

  const binderCards = useMemo(() => {
    if (binderView == null) return [] as Card[]
    const query = deferredQ.trim().toLowerCase()
    return cards.filter((c) => {
      if (c.set !== binderView || isPlainRune(c)) return false
      const n = ownedQty(collection[c.id])
      if (binderOwnedOnly && n <= 0) return false
      if (binderMissing && n > 0) return false
      if (binderMissingFoil && hasFoilCopy(c, collection[c.id])) return false
      if (binderRarity && (c.rarity || 'Other') !== binderRarity) return false
      return matchesSharedFilters(c, query)
    }).sort((a, b) => a.cn - b.cn || a.code.localeCompare(b.code))
  }, [binderView, cards, collection, deferredQ, binderOwnedOnly, binderMissing, binderMissingFoil, binderRarity, domainFilter, costFilter, raritySigned, rarityOver, rarityPromo, rarityUltimate, rarityPick, abilityFilter])


  const rarityBySet = useMemo(() => {
    const out: Record<string, RarityProgress[]> = {}
    for (const id of Object.keys(sets)) {
      const counts = new Map<string, { total: number; owned: number }>()
      for (const c of cards) {
        if (c.set !== id || isPlainRune(c)) continue
        const r = c.rarity || 'Other'
        const cur = counts.get(r) || { total: 0, owned: 0 }
        cur.total += 1
        if (ownedQty(collection[c.id]) > 0) cur.owned += 1
        counts.set(r, cur)
      }
      const rows: RarityProgress[] = RARITY_ORDER
        .filter((r) => counts.has(r))
        .map((r) => ({ rarity: r, total: counts.get(r)!.total, owned: counts.get(r)!.owned }))
      for (const [r, v] of counts) {
        if (!(RARITY_ORDER as readonly string[]).includes(r)) rows.push({ rarity: r, total: v.total, owned: v.owned })
      }
      out[id] = rows
    }
    return out
  }, [cards, sets, collection])

  const activeBinderProgress = useMemo(() => {
    if (!binderView) return null
    return setProgress.find((s) => s.id === binderView) || null
  }, [binderView, setProgress])

  function bumpWish(id: string, field: 'qty' | 'foil', delta: number) {
    bump(id, field, delta, setWish)
  }

  function dropWishTarget(id: string) {
    setWishTargets((prev) => { if (!(id in prev)) return prev; const n = { ...prev }; delete n[id]; return n })
  }

  function setWishTarget(id: string, eur: number | null) {
    if (eur == null || eur <= 0) dropWishTarget(id)
    else setWishTargets((prev) => ({ ...prev, [id]: eur }))
  }

  /** Price per copy the wishlist entry is about: foil when only foil is wanted (or the card is foil only). */
  function wishUnit(id: string) {
    const c = byId.get(id)
    const w = wish[id]
    if (!c || !w) return null
    return unitEur(priceBook?.cards[id], isFoilOnly(c) || ((w.foil || 0) > 0 && !(w.qty || 0)))
  }

  /** Wishlist cards at or below their target price, with the price now. */
  const wishHits = useMemo(() => {
    const m = new Map<string, number>()
    if (!priceBook) return m
    for (const [id, target] of Object.entries(wishTargets)) {
      const u = wishUnit(id)
      if (u != null && u <= target) m.set(id, u)
    }
    return m
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishTargets, wish, priceBook, byId])

  /** Hits the user has not seen yet, or that got cheaper since. */
  const newWishHits = useMemo(
    () => [...wishHits].filter(([id, u]) => alertsSeen[id] == null || u < alertsSeen[id]),
    [wishHits, alertsSeen],
  )

  // Seen prices of cards that went back above the target are forgotten, so the next drop alerts again.
  useEffect(() => {
    if (!priceBook || !byId.size) return
    setAlertsSeen((prev) => {
      const stale = Object.keys(prev).filter((id) => !wishHits.has(id))
      if (!stale.length) return prev
      const n = { ...prev }
      for (const id of stale) delete n[id]
      return n
    })
  }, [wishHits, priceBook, byId])

  function markAlertsSeen() {
    if (!newWishHits.length) return
    setAlertsSeen((prev) => {
      const n = { ...prev }
      for (const [id, u] of wishHits) n[id] = u
      return n
    })
  }

  // One desktop notification per new hit. Waits a moment so the live prices can replace the cached ones first.
  const notifiedRef = useRef(new Set<string>())
  useEffect(() => {
    const fresh = newWishHits.filter(([id, u]) => !notifiedRef.current.has(`${id}:${u}`))
    if (!fresh.length || typeof Notification === 'undefined') return
    const timer = window.setTimeout(() => {
      for (const [id, u] of fresh) notifiedRef.current.add(`${id}:${u}`)
      const names = fresh.map(([id]) => { const c = byId.get(id); return c ? displayCardName(c) : id })
      const body = fresh.length === 1
        ? t(lang, 'alert.notifyOne', { name: names[0], eur: fmtEur(lang, fresh[0][1]) ?? '' })
        : t(lang, 'alert.notifyMany', { n: fresh.length, names: names.slice(0, 3).join(', ') + (names.length > 3 ? ' …' : '') })
      try {
        const note = new Notification(t(lang, 'alert.notifyTitle'), { body, icon: publicAsset('icon.png'), silent: false })
        note.onclick = () => { window.focus(); openWish() }
      } catch {
        // No notifications (permission or platform): the in-app banner still shows.
      }
    }, 4000)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newWishHits])

  // Opening the wishlist counts as seeing its alerts.
  useEffect(() => {
    if (wishOpen) markAlertsSeen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wishOpen, newWishHits])

  /** Got it: wanted copies go into the collection, entry leaves the wishlist. */
  function gotWish(id: string) {
    const w = wish[id]
    if (!w) return
    bump(id, 'qty', w.qty || 0)
    bump(id, 'foil', w.foil || 0)
    setWish((prev) => { const n = { ...prev }; delete n[id]; return n })
    dropWishTarget(id)
  }

  function bump(id: string, field: 'qty' | 'foil', delta: number, set = setCollection) {
    set((prev) => {
      const cur = prev[id] || { qty: 0, foil: 0 }
      const next = { ...cur, [field]: Math.max(0, (cur[field] || 0) + delta) }
      const copy = { ...prev }
      if (next.qty === 0 && next.foil === 0) delete copy[id]
      else copy[id] = next
      return copy
    })
  }

  function addCollectionQty(entries: { id: string; qty: number }[]) {
    if (!entries.length) return
    setCollection((prev) => {
      const next = { ...prev }
      for (const { id, qty } of entries) {
        if (qty <= 0) continue
        const cur = next[id] || { qty: 0, foil: 0 }
        next[id] = { ...cur, qty: cur.qty + qty }
      }
      return next
    })
  }

  function runQuickImport() {
    const text = bulkText.trim()
    if (!text) return
    if (quickMode === 'codes') {
      const tokens = parseBulkTokens(text)
      const missing: string[] = []
      const tally = new Map<string, number>()
      for (const token of tokens) {
        const card = resolveToken(token, cards)
        if (!card) {
          missing.push(token)
          continue
        }
        tally.set(card.id, (tally.get(card.id) || 0) + 1)
      }
      addCollectionQty([...tally.entries()].map(([id, qty]) => ({ id, qty })))
      setBulkReport(
        t(lang, 'bulk.found', { ok: tokens.length - missing.length }) +
          (missing.length
            ? t(lang, 'bulk.missing', {
                miss: missing.length,
                list: `${missing.slice(0, 12).join(', ')}${missing.length > 12 ? '...' : ''}`,
              })
            : ''),
      )
      return
    }
    const result = parseDeckImport(text, cards)
    const flat = flattenImportCards(result.cards)
    addCollectionQty(flat)
    const copies = flat.reduce((sum, c) => sum + c.qty, 0)
    const parts = [t(lang, 'borrowed.importDone', { cards: flat.length, copies })]
    if (result.unmatched.length) {
      const shown = result.unmatched.slice(0, 8)
      const names = shown.map((u) => t(lang, 'decks.notFoundPrefix', { name: u })).join('; ')
      const more = result.unmatched.length > 8
        ? ` ${t(lang, 'decks.andMore', { n: result.unmatched.length - 8 })}`
        : ''
      parts.push(names + more)
    }
    setBulkReport(parts.join(' · '))
  }

  /** Value of n cart copies: your own price per copy when set (e.g. the cheapest German offer), else Cardmarket. */
  function saleLineEur(id: string, n: number) {
    const ask = saleAsks[id]
    return ask != null ? ask * n : ownedLineEur(saleSplit(collection[id], n), priceBook?.cards[id])
  }

  function saleRemaining(id: string) {
    const have = ownedQty(collection[id])
    const inSale = saleList[id] || 0
    return Math.max(0, have - inSale)
  }

  function addToSale(id: string, n = 1) {
    const add = Math.max(0, Math.floor(n) || 0)
    if (add <= 0) return
    setSaleList((prev) => {
      const have = ownedQty(collection[id])
      if (have <= 0) return prev
      const cur = prev[id] || 0
      const nextQty = Math.min(have, cur + add)
      if (nextQty <= 0) return prev
      return { ...prev, [id]: nextQty }
    })
    setSaleReport(null)
  }

  function bumpSale(id: string, delta: number) {
    setSaleList((prev) => {
      const have = ownedQty(collection[id])
      const cur = prev[id] || 0
      const nextQty = Math.max(0, Math.min(have, cur + delta))
      const copy = { ...prev }
      if (nextQty <= 0) delete copy[id]
      else copy[id] = nextQty
      return copy
    })
  }

  /** Selected cart cards that are still in the cart. */
  const saleSelected = saleSel.filter((id) => (saleList[id] || 0) > 0)
  const saleQuery = saleQ.trim().toLowerCase()
  // The whole catalogue by default (owned counts can be set right there); plain runes are not tracked.
  const saleMatches = (saleOwnedOnly ? ownedCards : cards.filter((c) => !isPlainRune(c))).filter((c) => !saleQuery || cardMatchesQuery(c, saleQuery))
  if (saleSort === 'new') {
    // rawCollection keeps the order cards first got a count in (a card at 0 and added again moves to the end).
    const at = new Map(Object.keys(rawCollection).map((id, i) => [id, i]))
    saleMatches.sort((a, b) => (at.get(b.id) ?? -1) - (at.get(a.id) ?? -1))
  } else if (saleSort !== 'default') {
    // One copy: your own price when set, else Cardmarket (foil when you only own foils); unpriced cards last.
    const price = (c: Card) => saleAsks[c.id] ?? unitEur(priceBook?.cards[c.id], isFoilOnly(c) || (!(collection[c.id]?.qty || 0) && (collection[c.id]?.foil || 0) > 0))
    const dir = saleSort === 'price-asc' ? 1 : -1
    saleMatches.sort((a, b) => {
      const pa = price(a), pb = price(b)
      if (pa == null || pb == null) return (pa == null ? 1 : 0) - (pb == null ? 1 : 0)
      return dir * (pa - pb)
    })
  }
  const saleHits = saleMatches.slice(0, 80)

  function applySalePaste() {
    const lines = salePaste.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    let added = 0
    let copies = 0
    const problems: string[] = []
    const next = { ...saleList }
    for (const line of lines) {
      const m = line.match(/^(\d+)\s*[xX]?\s+(.+)$/)
      const qty = m ? Math.max(1, Number(m[1]) || 1) : 1
      const token = (m ? m[2] : line).trim()
      const card = resolveToken(token, cards) || matchCardByName(cards, token)
      if (!card) {
        problems.push(t(lang, 'sales.notFound', { line }))
        continue
      }
      const have = ownedQty(collection[card.id])
      if (have <= 0) {
        problems.push(t(lang, 'sales.notOwned', { name: displayName(card) }))
        continue
      }
      const cur = next[card.id] || 0
      const room = Math.max(0, have - cur)
      if (room <= 0) {
        problems.push(t(lang, 'sales.limitReached', { name: displayName(card) }))
        continue
      }
      const take = Math.min(qty, room)
      next[card.id] = cur + take
      added += 1
      copies += take
      if (take < qty) problems.push(t(lang, 'sales.onlyPartial', { take, qty, name: displayName(card) }))
    }
    setSaleList(next)
    const ok = t(lang, 'sales.added', { copies, cards: added, copyWord: copyWord(lang, copies), cardWord: cardWord(lang, added) })
    setSaleReport(
      problems.length
        ? `${ok}. ${problems.slice(0, 8).join(' · ')}${problems.length > 8 ? '…' : ''}`
        : ok,
    )
  }

  /** Books the cart copies of these cards as sold: they leave the collection (normal first, then foil). */
  /** Walks the items in order and takes each one's picked copies, so two items of one card (two Cardmarket
   *  orders) never take the same copy. `step` sees every item with what it took. */
  function walkSoldItems(items: SoldItem[], pick: (i: number, before: { lots: CopyLot[] | undefined; owned: Owned | undefined }) => Record<string, number>, step: (i: number, before: { lots: CopyLot[] | undefined; owned: Owned | undefined }, r: ReturnType<typeof takeCopies>) => void) {
    const lots = new Map<string, CopyLot[] | undefined>()
    const owned = new Map<string, Owned | undefined>()
    items.forEach((it, i) => {
      const before = { lots: lots.has(it.id) ? lots.get(it.id) : copies[it.id], owned: owned.has(it.id) ? owned.get(it.id) : collection[it.id] }
      const r = takeCopies(before.lots, before.owned, foilOnlyId(it.id), pick(i, before))
      lots.set(it.id, r.lots)
      owned.set(it.id, r.owned)
      step(i, before, r)
    })
    return { lots, owned }
  }

  /** Adds a cart card to the open sale (its cart count), so cards one buyer took together share the postage. */
  function addToSoldAsk(id: string) {
    setSoldAsk((ask) => {
      if (!ask) return ask
      const n = Math.max(1, saleList[id] || 1)
      // Its default copies come from what the items already in this sale leave of that card.
      let before: { lots: CopyLot[] | undefined; owned: Owned | undefined } = { lots: copies[id], owned: collection[id] }
      walkSoldItems(ask.items, (i) => ask.picks[i] || {}, (i, _b, r) => { if (ask.items[i].id === id) before = { lots: r.lots, owned: r.owned } })
      const picks = defaultPicks(before.lots, before.owned, foilOnlyId(id), saleSplit(before.owned, n))
      const took = Object.values(picks).reduce((a, b) => a + b, 0)
      return { ...ask, items: [...ask.items, { id, n, price: saleAsks[id] ?? null }], picks: [...ask.picks, picks], gone: [...ask.gone, Math.max(0, n - took)] }
    })
  }

  /** Opens "Add a purchase", optionally with cards already in it (one copy each, normal unless foil only). */
  function openBuyAsk(ids: string[]) {
    setBuyQ('')
    setBuyAsk({ lines: ids.map(buyLine), from: '', at: localDay(), ship: null })
  }
  const buyLine = (id: string) => ({ key: uid(), id, n: 1, foil: foilOnlyId(id), price: null })

  /** Books the purchase: the copies join the collection and every line becomes a bought lot whose price
   *  holds its share of the order's shipping (`purchaseLots`). */
  function confirmPurchase(ask: NonNullable<typeof buyAsk>) {
    const made = purchaseLots(ask.lines, ask.ship, { from: ask.from, at: ask.at }, () => crypto.randomUUID())
    if (!made.length) return
    // Raw collection, so stored plain rune counts survive (the app only hides them).
    const next = { ...rawCollection }
    const nextCopies = { ...copies }
    for (const { cardId, lot } of made) {
      const o = next[cardId] || { qty: 0, foil: 0 }
      next[cardId] = lot.foil ? { ...o, foil: (o.foil || 0) + lot.n } : { ...o, qty: (o.qty || 0) + lot.n }
      nextCopies[cardId] = [...(nextCopies[cardId] || []), lot]
    }
    setCollection(next)
    setCopies(nextCopies)
  }

  /** Cards for the purchase search: owned ones first, a handful at most. */
  const buyHits = useMemo(() => {
    const q = buyQ.trim().toLowerCase()
    if (q.length < 2) return []
    return cards
      .filter((c) => !isPlainRune(c) && cardMatchesQuery(c, q))
      .sort((a, b) => ownedQty(collection[b.id]) - ownedQty(collection[a.id]))
      .slice(0, 6)
  }, [buyQ, cards, collection])

  function openSoldAsk(items: SoldItem[], source: SoldAsk['source'], extra?: { dupes?: number; unmatched?: string[] }) {
    // Default picks item by item on what the earlier items left, like the old rule (normal first, no details first).
    const picks: Record<string, number>[] = []
    const gone: number[] = []
    walkSoldItems(
      items,
      (i, before) => (picks[i] = defaultPicks(before.lots, before.owned, foilOnlyId(items[i].id), saleSplit(before.owned, items[i].n))),
      (i, _before, r) => { gone[i] = Math.max(0, items[i].n - r.taken.reduce((s, x) => s + x.n, 0)) },
    )
    setSoldAsk({
      items,
      picks,
      gone,
      source,
      at: localDay(),
      // A card logged from the search is usually sold outside Cardmarket.
      inPerson: source === 'manual' || (source === 'cart' && soldInPerson.current),
      feePct: CM_FEE_PCT,
      postage: {},
      dupes: extra?.dupes ?? 0,
      unmatched: extra?.unmatched ?? [],
    })
  }

  function confirmSale(ask: SoldAsk) {
    const items: SaleItem[] = []
    // Only cards that really lost copies get written back: the others (e.g. a plain rune, hidden from
    // `collection` but still counted in rawCollection) must keep their stored counts.
    const touched = new Set<string>()
    const nextLots = walkSoldItems(ask.items, (i) => ask.picks[i] || {}, (i, _before, r) => {
      const it = ask.items[i]
      const c = byId.get(it.id)
      if (r.taken.length) touched.add(it.id)
      items.push({
        cardId: it.id,
        name: c ? displayName(c) : it.id,
        at: it.at ?? ask.at,
        price: it.price,
        ref: it.ref,
        shipment: it.shipment,
        lines: [
          ...r.taken.map(({ g, n }) => ({ n, foil: g.foil, cost: g.buy, pulled: !!g.lot?.pulled, gifted: !!g.lot?.gifted })),
          { n: ask.gone[i], foil: c ? isFoilOnly(c) : false, cost: null },
        ],
      })
    })
    const logged = saleEntries(items, { feePct: ask.inPerson ? 0 : ask.feePct, postage: ask.inPerson ? {} : ask.postage, perShipment: ask.source === 'import', newId: () => crypto.randomUUID() })
    if (!logged.length) return
    const used = new Map<string, number>()
    for (const e of logged) used.set(e.cardId!, (used.get(e.cardId!) || 0) + e.n)
    const soldCopies = logged.reduce((s, e) => s + e.n, 0)
    const next = { ...rawCollection }
    const nextCopies = { ...copies }
    for (const id of touched) {
      const o = nextLots.owned.get(id)
      if (!o || (o.qty === 0 && o.foil === 0)) delete next[id]
      else next[id] = o
      const lots = nextLots.lots.get(id)
      if (lots?.length) nextCopies[id] = lots
      else delete nextCopies[id]
    }
    setCopies(nextCopies)
    setCollection(next)
    setSoldLog((prev) => [...logged, ...prev])
    // Sold copies leave the cart too, whichever way they were booked.
    setSaleList((prev) => {
      const copy = { ...prev }
      for (const [id, n] of used) {
        const left = (copy[id] || 0) - n
        if (ask.source === 'cart' || left <= 0) delete copy[id]
        else copy[id] = left
      }
      return copy
    })
    const cards = used.size
    setSaleReport(t(lang, 'sales.sold', { cards, copies: soldCopies, cardWord: cardWord(lang, cards), copyWord: copyWord(lang, soldCopies) }))
  }

  function openWantsExport() {
    const lines: CmLine[] = Object.entries(wish).flatMap(([id, o]) => {
      const card = byId.get(id)
      return card ? [{ card, qty: o.qty || 0, foil: o.foil || 0, price: priceBook?.cards[id] }] : []
    })
    setCmCopied(false)
    setCmExport({ title: t(lang, 'cm.wantsTitle'), help: t(lang, 'cm.wantsHelp'), text: wantsText(lines) })
  }

  /** Missing cards of the open set (current rarity filter), as a Cardmarket wants list. */
  function binderMissingCards(foil: boolean) {
    if (!binderView) return []
    return cards
      .filter((c) => c.set === binderView && !isPlainRune(c) && (!binderRarity || (c.rarity || 'Other') === binderRarity))
      .filter((c) => (foil ? !isPlainRune(c) && !hasFoilCopy(c, collection[c.id]) : ownedQty(collection[c.id]) <= 0))
      .sort((a, b) => a.cn - b.cn || a.code.localeCompare(b.code))
  }

  function openMissingExport() {
    const foil = binderMissingFoil
    const list = binderMissingCards(foil)
    const lines: CmLine[] = list.map((card) => {
      const asFoil = foil || isFoilOnly(card)
      return { card, qty: asFoil ? 0 : 1, foil: asFoil ? 1 : 0, price: priceBook?.cards[card.id] }
    })
    const cost = lines.reduce((s, l) => s + (unitEur(l.price, l.foil > 0) ?? 0), 0)
    setCmCopied(false)
    setCmExport({
      title: t(lang, foil ? 'missing.titleFoil' : 'missing.title', { set: sets[binderView || ''] || binderView || '' }),
      help: t(lang, 'missing.help', { n: lines.length, eur: fmtEur(lang, cost) ?? '' }),
      text: wantsText(lines),
      wants: lines.length ? lines : undefined,
    })
  }

  /** Puts the missing cards on the wishlist (one copy each; foil when it is about foils). */
  function missingToWish(lines: CmLine[]) {
    setWish((prev) => {
      const n = { ...prev }
      for (const l of lines) {
        const cur = n[l.card.id] || { qty: 0, foil: 0 }
        if (l.foil > 0) n[l.card.id] = { ...cur, foil: Math.max(cur.foil, 1) }
        else n[l.card.id] = { ...cur, qty: Math.max(cur.qty, 1) }
      }
      return n
    })
  }

  function openSellExport() {
    const lines: CmLine[] = Object.entries(saleList).flatMap(([id, n]) => {
      const card = byId.get(id)
      if (!card) return []
      // The copies "Mark as sold" will take (normal first, then foil), so a foil is never listed as a normal copy.
      const sold = saleSplit(collection[id], n)
      const foilOnly = isFoilOnly(card)
      const groups = [
        ...(sold.qty > 0 ? soldGroups(copies[id], collection[id], foilOnly, false, sold.qty) : []),
        ...(sold.foil > 0 ? soldGroups(copies[id], collection[id], foilOnly, true, sold.foil) : []),
      ]
      return [{ card, qty: sold.qty, foil: sold.foil, price: priceBook?.cards[id], ask: saleAsks[id] ?? null, groups }]
    })
    setCmCopied(false)
    setCmExport({
      title: t(lang, 'cm.sellTitle'),
      help: t(lang, 'cm.sellHelp'),
      text: sellText(lines, (eur) => fmtEur(lang, eur)),
      csv: stockCsv(lines),
    })
  }

  async function copyCmExport() {
    if (!cmExport) return
    try {
      await navigator.clipboard.writeText(cmExport.text)
      setCmCopied(true)
    } catch {
      setCmCopied(false)
    }
  }

  function download(name: string, content: string) {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    URL.revokeObjectURL(url)
  }

  /** Opens the category menu: a quiet sign on a deck in the list, with the name under that of the open deck. */
  function groupButton(d: Deck, named = false) {
    const name = deckGroups.find((g) => g.id === d.group)?.name
    const label = name ? `${t(lang, 'groups.title')}: ${name}` : t(lang, 'groups.title')
    return (
      <button
        type="button"
        className={`deck-group-btn ${named ? 'named' : 'btn icon ghost'}`}
        aria-haspopup="menu"
        aria-expanded={groupMenu === d.id}
        aria-label={label}
        title={label}
        onClick={(e) => { e.stopPropagation(); setGroupMenu(d.id) }}
      >
        <Icon name="tag" size={named ? 13 : 16} />
        {named && <span>{name || t(lang, 'groups.title')}</span>}
        {named && <Icon name="chevron-down" size={12} className="lang-caret" />}
      </button>
    )
  }

  function newDeck() {
    const now = new Date().toISOString()
    const d: Deck = { id: uid(), name: t(lang, 'decks.newName', { n: decks.length + 1 }), cards: [], updatedAt: now, createdAt: now }
    setDecks((prev) => [d, ...prev])
    setActiveDeckId(d.id)
    setActiveSection('legend')
    setDeckNotice(null)
    // Without a category it comes after those that have one.
    scrollDeckToTop(d.id)
  }

  const activeDeck = decks.find((d) => d.id === activeDeckId) || null

  // Scrolling the open deck picks the section in front (sectionSpy.ts).
  const sectionSpy = useRef<ReturnType<typeof watchSections> | null>(null)
  useEffect(() => {
    const list = tab === 'decks' && activeDeckId ? document.querySelector<HTMLElement>('.deck-accordion') : null
    if (!list) return
    const spy = sectionSpy.current = watchSections(list, activeSection, setActiveSection)
    return () => { spy.stop(); sectionSpy.current = null }
  }, [tab, activeDeckId])
  useEffect(() => sectionSpy.current?.changed(activeSection), [activeSection])

  // The search beside it keeps its place per section, so a look at the Battlefields does not lose the spot in the Main Deck.
  const deckPool = useRef<HTMLDivElement>(null)
  const poolPlaces = useRef<{ for: string; top: Partial<Record<DeckSection, number>> }>({ for: '', top: {} })
  const poolFor = JSON.stringify([tab, activeDeckId, q, deckOwnedOnly])
  useLayoutEffect(() => {
    const el = deckPool.current
    if (!el) return
    const same = poolPlaces.current.for === poolFor
    if (!same) poolPlaces.current = { for: poolFor, top: {} }
    el.scrollTop = poolPlaces.current.top[activeSection] ?? 0
    if (same && !calm()) el.animate([{ opacity: .25 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' })
  }, [poolFor, activeSection])
  const handDeck = handDeckId ? decks.find((d) => d.id === handDeckId) || null : null
  const handPrompt = handPromptDeckId ? decks.find((d) => d.id === handPromptDeckId) || null : null
  const activeComplete = !!activeDeck && isDeckComplete(activeDeck.cards)
  const completeSeen = useRef<{ id: string | null; done: boolean }>({ id: null, done: false })
  // The open deck just got its last card: offer the hand tester (opening another deck does not count).
  useEffect(() => {
    const prev = completeSeen.current
    completeSeen.current = { id: activeDeckId, done: activeComplete }
    if (prev.id === activeDeckId && !prev.done && activeComplete) setHandPromptDeckId(activeDeckId)
  }, [activeDeckId, activeComplete])
  const activeBorrowed = borrowed.find((g) => g.id === activeBorrowedId) || null

  /** Owned copies minus lent-out copies plus borrowed ones — used for deck missing-copies. */
  function availableForDecks(id: string) {
    return Math.max(0, ownedQty(collection[id]) - (borrowedTotals.get(id) || 0)) + (borrowedInTotals.get(id) || 0)
  }

  function groupCardCount(g: BorrowedGroup) {
    return g.cards.reduce((s, c) => s + c.qty, 0)
  }

  function newBorrowedGroup() {
    const g: BorrowedGroup = {
      id: uid(),
      name: t(lang, 'borrowed.defaultName', { n: borrowed.length + 1 }),
      cards: [],
      updatedAt: new Date().toISOString(),
    }
    setBorrowed((prev) => [g, ...prev])
    setActiveBorrowedId(g.id)
    setBorrowNotice(null)
    setBorrowImportOpen(false)
    setBorrowImportText('')
  }

  function updateBorrowed(mut: (g: BorrowedGroup) => BorrowedGroup) {
    if (!activeBorrowedId) return
    setBorrowed((prev) =>
      prev.map((g) => (g.id === activeBorrowedId ? { ...mut(g), updatedAt: new Date().toISOString() } : g)),
    )
  }

  /** Copies that can still go into the active entry: owned minus all lent copies, no limit when borrowing from someone. */
  function remainingToLend(id: string) {
    if (activeBorrowed?.direction === 'from') return Infinity
    return Math.max(0, ownedQty(collection[id]) - (borrowedTotals.get(id) || 0))
  }

  function bumpBorrowedCard(cardId: string, delta: number) {
    if (!activeBorrowedId) return
    setBorrowed((prev) => {
      const owned = ownedQty(collection[cardId])
      const totals = borrowedQtyById(prev)
      const room = Math.max(0, owned - (totals.get(cardId) || 0))
      return prev.map((g) => {
        if (g.id !== activeBorrowedId) return g
        const cards = [...g.cards]
        const i = cards.findIndex((c) => c.id === cardId)
        if (delta > 0) {
          const add = g.direction === 'from' ? delta : Math.min(delta, room)
          if (add <= 0) return g
          if (i < 0) cards.push({ id: cardId, qty: add })
          else cards[i] = { ...cards[i], qty: cards[i].qty + add }
        } else {
          if (i < 0) return g
          const next = cards[i].qty + delta
          if (next <= 0) cards.splice(i, 1)
          else cards[i] = { ...cards[i], qty: next }
        }
        return { ...g, cards, updatedAt: new Date().toISOString() }
      })
    })
  }

  function removeBorrowedCard(cardId: string) {
    updateBorrowed((g) => ({ ...g, cards: g.cards.filter((c) => c.id !== cardId) }))
  }

  function runBorrowImport(text: string) {
    if (!activeBorrowedId) return
    const result = parseBorrowList(text, cards)
    const flat = result.cards
    // Someone else's lent list pasted into an empty entry: these are cards borrowed from them.
    const fromList = isLentList(text)
    updateBorrowed((g) => {
      const m = new Map(g.cards.map((c) => [c.id, c.qty]))
      for (const c of flat) {
        m.set(c.id, (m.get(c.id) || 0) + c.qty)
      }
      const direction = fromList && g.cards.length === 0 ? 'from' : g.direction
      return { ...g, direction, cards: [...m.entries()].map(([id, qty]) => ({ id, qty })) }
    })
    const copies = flat.reduce((s, c) => s + c.qty, 0)
    const parts: string[] = [
      t(lang, 'borrowed.importDone', { cards: flat.length, copies }),
    ]
    if (result.unmatched.length) {
      const shown = result.unmatched.slice(0, 8)
      const names = shown.map((u) => t(lang, 'decks.notFoundPrefix', { name: u })).join('; ')
      const more = result.unmatched.length > 8
        ? ` ${t(lang, 'decks.andMore', { n: result.unmatched.length - 8 })}`
        : ''
      parts.push(names + more + t(lang, 'borrowed.namesNotFound'))
    }
    setBorrowNotice(parts.join(' · '))
    setBorrowImportOpen(false)
    setBorrowImportText('')
  }


  useEffect(() => {
    setHand(null)
    setHandSelected([])
    setHandKept(false)
    setMissingExpanded(false)
  }, [activeDeckId])

  function updateDeck(mut: (d: Deck) => Deck) {
    if (!activeDeckId) return
    setDecks((prev) => prev.map((d) => (d.id === activeDeckId ? { ...mut(d), updatedAt: new Date().toISOString() } : d)))
  }

  /** Back to an earlier list. The current one stays in the history, so nothing is lost. */
  function restoreVersion(deckId: string, v: DeckVersion) {
    const s = sanitizeDeckCards(unpackList(v.cards), byId)
    setDeckVersions((prev) => keepCurrent(prev, deckId))
    setDecks((prev) => prev.map((d) => (d.id === deckId ? { ...d, cards: s.cards, updatedAt: new Date().toISOString() } : d)))
    if (s.notice) setDeckNotice(s.notice)
  }

  /** An earlier list as a deck of its own. */
  function copyVersion(deck: Deck, v: DeckVersion) {
    const now = new Date().toISOString()
    const d: Deck = { id: uid(), name: v.label ? `${deck.name} (${v.label.trim()})` : t(lang, 'hist.copyName', { deck: deck.name }), cards: sanitizeDeckCards(unpackList(v.cards), byId).cards, updatedAt: now, createdAt: now, group: deck.group }
    setDecks((prev) => [d, ...prev])
    openDeck(d.id)
  }

  function dealNewHand(deck = handDeck) {
    if (!deck) return
    const dealt = dealOpeningHand(deck.cards)
    if (!dealt) return
    setHand(dealt)
    setHandSelected([])
    setHandKept(false)
  }

  /** Opens the hand tester window for a deck with a fresh opening hand. */
  function openHandTester(deck: Deck) {
    setHandPromptDeckId(null)
    setHandDeckId(deck.id)
    dealNewHand(deck)
  }

  /** The mulligan happens once, during setup (Core Rules 117): until the player mulligans or keeps. */
  const mulliganOpen = !!hand && hand.turn === 0 && !handKept

  function toggleHandSelect(index: number) {
    if (!mulliganOpen) return
    setHandSelected((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index)
      if (prev.length >= MULLIGAN_MAX) return prev
      return [...prev, index]
    })
  }

  /** Setup ends with the mulligan (or keeping): going first starts turn 1 right away, going second waits
   *  until the player confirms the opponent's turn is over. */
  function finishSetup(s: HandState) {
    setHand(handFirst ? playTurn(s, true) : s)
    setHandSelected([])
    setHandKept(true)
  }

  function runMulligan() {
    if (!hand || !mulliganOpen || handSelected.length < 1 || handSelected.length > MULLIGAN_MAX) return
    const next = applyMulligan(hand.hand, hand.library, handSelected)
    if (next) finishSetup({ ...hand, ...next })
  }

  function nextHandTurn() {
    if (!hand) return
    setHand(playTurn(hand, handFirst))
    setHandSelected([])
  }


  function addToDeck(cardId: string, section?: DeckSection) {
    const c = byId.get(cardId)
    if (!c) return
    const sec = section || activeSection || inferSection(c)
    const deck = decks.find((d) => d.id === activeDeckId)
    if (!deck) return
    const check = canAddToSection(deck.cards, c, sec, byId, 1)
    if (!check.ok) {
      setDeckNotice(check.message)
      if (check.reason === 'legend') setActiveSection('legend')
      return
    }
    const legendChanging = sec === 'legend'
    updateDeck((d) => {
      const existing = d.cards.find((x) => x.id === cardId && sectionOf(x) === sec)
      let cards: typeof d.cards
      if (existing) {
        cards = d.cards.map((x) =>
          x.id === cardId && sectionOf(x) === sec ? { ...x, qty: x.qty + 1, section: sec } : x,
        )
      } else {
        cards = [...d.cards, { id: cardId, qty: 1, section: sec }]
      }
      if (legendChanging) {
        const s = sanitizeDeckCards(cards, byId)
        if (s.notice) setDeckNotice(s.notice)
        return { ...d, cards: s.cards }
      }
      return { ...d, cards }
    })
  }

  function onPickerDragStart(e: ReactDragEvent, cardId: string) {
    setDraggingCardId(cardId)
    e.dataTransfer.setData('text/riftbound-card', cardId)
    e.dataTransfer.setData('text/plain', cardId)
    e.dataTransfer.effectAllowed = 'copy'
    const row = e.currentTarget as HTMLElement
    // The native drag image stays invisible: the big picture at the pointer comes along instead.
    try { e.dataTransfer.setDragImage(EMPTY_DRAG_IMAGE, 0, 0) } catch {}
    const src = cardThumb(byId.get(cardId))
    if (src) carryPeek(src, e)
    row.classList.add('dragging')
  }

  /** Drag props for a card in a list: one drag out of the list removes one copy. */
  function removeDragProps(zone: string, remove: () => void) {
    return {
      draggable: true,
      onDragStart: (e: ReactDragEvent) => {
        e.stopPropagation()
        // Own type only, so the add drop zones (deck sections, cart, wishlist, borrowed) ignore it.
        e.dataTransfer.setData('text/riftbound-remove', zone)
        e.dataTransfer.effectAllowed = 'move'
        const el = e.currentTarget as HTMLElement
        const img = el.querySelector('img') as HTMLImageElement | null
        if (img?.src) {
          try { e.dataTransfer.setDragImage(EMPTY_DRAG_IMAGE, 0, 0) } catch {}
          carryPeek(img.currentSrc || img.src, e)
        }
        el.classList.add('dragging')
        removeDrag.current = { zone, remove }
        setRemoving(true)
      },
      onDragEnd: (e: ReactDragEvent) => {
        (e.currentTarget as HTMLElement).classList.remove('dragging')
        removeDrag.current = null
        setRemoving(false)
      },
    }
  }

  function onPickerDragEnd(e: ReactDragEvent) {
    (e.currentTarget as HTMLElement).classList.remove('dragging')
    setDraggingCardId(null)
    setDragOverSection(null)
    setDragRejectSection(null)
    setDragOverCart(null)
    setDragRejectCart(null)
    setDragOverBorrow(false)
    setDragRejectBorrow(false)
  }

  /** Shared drop zone (same motion as deck sections) for the sales cart and the wishlist. */
  function cartDrop(kind: 'sale' | 'wish', canAdd: (id: string) => boolean, add: (id: string) => void) {
    const reject = () => {
      setDragRejectCart(kind)
      window.setTimeout(() => setDragRejectCart((cur) => (cur === kind ? null : cur)), 450)
    }
    return {
      className: `list sale-cart${dragOverCart === kind ? ' drag-over' : ''}${dragRejectCart === kind ? ' drag-reject' : ''}`,
      onDragOver: (e: ReactDragEvent) => {
        if (removeDrag.current) return
        const types = Array.from(e.dataTransfer.types || [])
        if (!types.includes('text/riftbound-card') && !types.includes('text/plain') && !draggingCardId) return
        e.preventDefault()
        if (draggingCardId && !canAdd(draggingCardId)) {
          e.dataTransfer.dropEffect = 'none'
          setDragOverCart(null)
          setDragRejectCart(kind)
          return
        }
        e.dataTransfer.dropEffect = 'copy'
        setDragRejectCart(null)
        setDragOverCart(kind)
      },
      onDragLeave: (e: ReactDragEvent) => {
        const related = e.relatedTarget as Node | null
        if (related && (e.currentTarget as HTMLElement).contains(related)) return
        setDragOverCart(null)
        setDragRejectCart(null)
      },
      onDrop: (e: ReactDragEvent) => {
        e.preventDefault()
        e.stopPropagation()
        const cardId = e.dataTransfer.getData('text/riftbound-card') || e.dataTransfer.getData('text/plain')
        setDragOverCart(null)
        setDragRejectCart(null)
        if (!cardId || !canAdd(cardId)) return reject()
        add(cardId)
      },
    }
  }

  function poolToggle() {
    return (
      <button
        type="button"
        className="btn"
        aria-pressed={!poolHidden}
        title={t(lang, poolHidden ? 'pool.show' : 'pool.hide')}
        onClick={() => setPoolHidden((v) => { localStorage.setItem('rb.poolHidden', v ? '0' : '1'); return !v })}
      >
        <Icon name="search" />{t(lang, poolHidden ? 'pool.show' : 'pool.hide')}
      </button>
    )
  }

  function onBorrowDragOver(e: ReactDragEvent) {
    if (removeDrag.current) return
    const types = Array.from(e.dataTransfer.types || [])
    const raw = types.includes('text/riftbound-card') || types.includes('text/plain') || !!draggingCardId
    if (!raw) return
    e.preventDefault()
    if (!activeBorrowedId) {
      e.dataTransfer.dropEffect = 'none'
      setDragOverBorrow(false)
      setDragRejectBorrow(true)
      return
    }
    const id = draggingCardId
    if (id && remainingToLend(id) <= 0) {
      e.dataTransfer.dropEffect = 'none'
      setDragOverBorrow(false)
      setDragRejectBorrow(true)
      return
    }
    e.dataTransfer.dropEffect = 'copy'
    setDragRejectBorrow(false)
    setDragOverBorrow(true)
  }

  function onBorrowDragLeave(e: ReactDragEvent) {
    const related = e.relatedTarget as Node | null
    if (related && (e.currentTarget as HTMLElement).contains(related)) return
    setDragOverBorrow(false)
    setDragRejectBorrow(false)
  }

  function onBorrowDrop(e: ReactDragEvent) {
    e.preventDefault()
    e.stopPropagation()
    const cardId = e.dataTransfer.getData('text/riftbound-card') || e.dataTransfer.getData('text/plain')
    setDragOverBorrow(false)
    setDragRejectBorrow(false)
    if (!activeBorrowedId || !cardId) return
    if (remainingToLend(cardId) <= 0) {
      setDragRejectBorrow(true)
      window.setTimeout(() => setDragRejectBorrow(false), 450)
      return
    }
    bumpBorrowedCard(cardId, 1)
  }

  function borrowDropClass() {
    const parts = ['list', 'borrow-drop']
    if (dragOverBorrow) parts.push('drag-over')
    if (dragRejectBorrow) parts.push('drag-reject')
    return parts.join(' ')
  }

  function onSectionDragOver(e: ReactDragEvent, sec: DeckSection) {
    if (removeDrag.current) return
    const types = Array.from(e.dataTransfer.types || [])
    const raw = types.includes('text/riftbound-card') || types.includes('text/plain') || !!draggingCardId
    if (!raw) return
    e.preventDefault()
    const c = draggingCardId ? byId.get(draggingCardId) : undefined
    const deck = decks.find((d) => d.id === activeDeckId)
    if (c && deck) {
      const check = canAddToSection(deck.cards, c, sec, byId, 1)
      if (!check.ok) {
        e.dataTransfer.dropEffect = 'none'
        setDragOverSection(null)
        setDragRejectSection(sec)
        return
      }
    } else if (c && !cardFitsSection(c, sec)) {
      e.dataTransfer.dropEffect = 'none'
      setDragOverSection(null)
      setDragRejectSection(sec)
      return
    }
    e.dataTransfer.dropEffect = 'copy'
    setDragRejectSection(null)
    setDragOverSection(sec)
  }

  function onSectionDragLeave(e: ReactDragEvent, sec: DeckSection) {
    const related = e.relatedTarget as Node | null
    if (related && (e.currentTarget as HTMLElement).contains(related)) return
    setDragOverSection((cur) => (cur === sec ? null : cur))
    setDragRejectSection((cur) => (cur === sec ? null : cur))
  }

  function onSectionDrop(e: ReactDragEvent, sec: DeckSection) {
    e.preventDefault()
    e.stopPropagation()
    const cardId = e.dataTransfer.getData('text/riftbound-card') || e.dataTransfer.getData('text/plain')
    setDragOverSection(null)
    setDragRejectSection(null)
    if (!cardId || !activeDeckId) return
    const c = byId.get(cardId)
    const deck = decks.find((d) => d.id === activeDeckId)
    if (!c || !deck) {
      setDragRejectSection(sec)
      window.setTimeout(() => setDragRejectSection((cur) => (cur === sec ? null : cur)), 450)
      return
    }
    const check = canAddToSection(deck.cards, c, sec, byId, 1)
    if (!check.ok) {
      setDeckNotice(check.message)
      if (check.reason === 'legend') setActiveSection('legend')
      setDragRejectSection(sec)
      window.setTimeout(() => setDragRejectSection((cur) => (cur === sec ? null : cur)), 450)
      return
    }
    setActiveSection(sec)
    addToDeck(cardId, sec)
  }

  function sectionDropClass(sec: DeckSection, locked = false) {
    const parts = ['deck-sec', `deck-sec-${sec}`]
    if (activeSection === sec) parts.push('active')
    if (dragOverSection === sec) parts.push('drag-over')
    if (dragRejectSection === sec) parts.push('drag-reject')
    if (locked) parts.push('locked')
    return parts.join(' ')
  }

  function renderDeckSection(sec: DeckSection, deck: Deck) {
    const count = sectionCount(deck.cards, sec)
    const cap = SECTION_CAPS[sec]
    const over = count > cap
    const atCap = count >= cap
    const locked = sectionNeedsLegend(sec) && !hasLegend(deck.cards)
    const cardsIn = deck.cards.filter((dc) => sectionOf(dc) === sec)
    const cover = deckCoverage(deck)
    const deckTotals = deckTotalQtyById(deck.cards)
    const bySection = copiesBySection(deck.cards, byId)
    /** "2× in Main Deck" pills: the same card (any print) in the deck's other playing sections. */
    const elsewherePills = (c: Card) => {
      if (!(SPLIT_SECTIONS as readonly DeckSection[]).includes(sec)) return null
      const split = bySection.get(copyName(c)) || {}
      const total = SPLIT_SECTIONS.reduce((s, x) => s + (split[x] || 0), 0)
      return SPLIT_SECTIONS.filter((x) => x !== sec && split[x]).map((x) => (
        <span key={x} className="ban-badge elsewhere-badge" title={t(lang, 'decks.elsewhereHint', { n: total })}>
          {t(lang, `decks.elsewhere.${x}`, { n: split[x]! })}
        </span>
      ))
    }
    // Rune deck: plain runes as one big counter per Legend domain, alt art runes stay as rows.
    const runeDomains = sec === 'rune' ? getLegendDomains(deck.cards, byId) || [] : []
    const isPlainIn = (dc: (typeof cardsIn)[number]) => { const c = byId.get(dc.id); return !!c && isPlainRune(c) }
    // Prints of one card stay together (an alt art added later sits under its base card).
    const listed = groupPrints(runeDomains.length ? cardsIn.filter((dc) => !isPlainIn(dc)) : cardsIn, byId)
    return (
      <div
        key={sec}
        className={sectionDropClass(sec, locked)}
        data-sec={sec}
        data-room={atCap ? undefined : ''}
        onClick={() => setActiveSection(sec)}
        onDragOver={(e) => onSectionDragOver(e, sec)}
        onDragLeave={(e) => onSectionDragLeave(e, sec)}
        onDrop={(e) => onSectionDrop(e, sec)}
      >
        <div className="deck-sec-head">
          <span className="deck-sec-title">{SECTION_LABEL[sec]}</span>
          {count > 0 && sec !== 'legend' && sec !== 'champion' && (
            <button
              type="button"
              className="btn small ghost wipe"
              style={{ marginLeft: 'auto' }}
              title={t(lang, 'decks.clearSection')}
              aria-label={t(lang, 'decks.clearSection')}
              onClick={(e) => {
                e.stopPropagation()
                setClearSec(sec)
              }}
            >
              <Icon name="list-x" />{t(lang, 'decks.clearSection')}
            </button>
          )}
          <span className={`deck-sec-cap${over ? ' over' : ''}`}>{count}/{cap}</span>
        </div>
        {runeDomains.length > 0 && (
          <div className="rune-tiles" onClick={(e) => e.stopPropagation()}>
            {runeDomains.map((d) => {
              const inDeck = cardsIn.filter((dc) => isPlainIn(dc) && (byId.get(dc.id)?.domains || []).includes(d))
              const n = inDeck.reduce((s, dc) => s + dc.qty, 0)
              const pick = inDeck[0]?.id ?? plainRuneFor(d)?.id
              const removeOne = () => {
                const last = inDeck[inDeck.length - 1]
                if (last) bumpDeckCard(last.id, 'rune', -1)
              }
              return (
                <div
                  key={d}
                  className="rune-tile"
                  {...(n > 0 ? removeDragProps('deck', removeOne) : {})}
                >
                  {d in DOMAIN_ICON && <img src={DOMAIN_ICON[d as keyof typeof DOMAIN_ICON]} alt="" draggable={false} />}
                  <span className="rune-tile-name">{d}</span>
                  <div className="qty">
                    <button
                      type="button"
                      aria-label={`${d} −`}
                      disabled={n === 0}
                      onClick={removeOne}
                    >−</button>
                    <Count n={n} />
                    <button
                      type="button"
                      aria-label={`${d} +`}
                      disabled={atCap || locked || !pick}
                      title={atCap ? t(lang, 'decks.limit', { cap }) : undefined}
                      onClick={() => pick && addToDeck(pick, 'rune')}
                    >+</button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
        <div className="list">
          {listed.map((dc) => {
            const c = byId.get(dc.id)
            if (!c) return null
            // Own copies plus the spare copies of other prints this line really gets (coverDeckLines), so
            // several prints of one card in a deck never count the same copies twice.
            const own = availableForDecks(c.id)
            const covered = cover.get(c.id) ?? 0
            const have = own + Math.max(0, covered - own)
            const otherPrints = printsOf(c.id).filter((pid) => pid !== c.id && availableForDecks(pid) > 0)
            const otherCopies = otherPrints.reduce((s, pid) => s + availableForDecks(pid), 0)
            const short = covered < (deckTotals.get(c.id) ?? 0)
            return (
              <div
                key={`${dc.id}-${sec}`}
                className={`list-item deck-card-row${short ? ' short' : ''}${otherCopies > 0 && !isPlainRune(c) ? ' has-prints' : ''}`}
                {...removeDragProps('deck', () => bumpDeckCard(dc.id, sec, -1))}
                {...peek(c)}
                onClick={(e) => { if (!isControlClick(e)) openCardLightbox(c) }}
              >
                <DeckThumb cardId={c.id} src={c.image} onOpen={() => openCardLightbox(c)} openTitle={t(lang, 'card.enlarge')} zoomIcon />
                <div className="grow">
                  <div className="name-with-ban">
                    <button
                      type="button"
                      className="name name-link"
                      title={t(lang, 'price.openCm')}
                      disabled={!priceBook?.cards[c.id]?.cmUrl}
                      onClick={(e) => { e.stopPropagation(); openCm(priceBook?.cards[c.id], lang) }}
                    >{displayName(c)}</button>
                  </div>
                  {/* Tags on their own line, so the name keeps the full width in a narrow window. */}
                  <div className="card-tags">
                    <SetBadge c={c} /><BanBadge status={banStatus(c)} lang={lang} />
                    <ErrataBadge show={!!errataFor(c)} lang={lang} />
                    <BorrowedBadge from={borrowedInFrom.get(c.id)} lang={lang} />
                    {elsewherePills(c)}
                    {otherDeckPills(c.id, deck)}
                    {gifts.filter((g) => g.id === c.id && (g.to === deck.id || g.from === deck.id)).map((g) => {
                      const mine = g.to === deck.id
                      const other = decks.find((x) => x.id === (mine ? g.from : g.to))?.name ?? ''
                      return mine ? (
                        <span key={g.from} className="ban-badge other-deck-badge" title={t(lang, 'decks.wasInHint', { deck: other })}>{t(lang, 'decks.wasIn', { deck: other, n: g.qty })}</span>
                      ) : (
                        <button
                          key={g.to}
                          type="button"
                          className="ban-badge other-deck-badge short"
                          title={t(lang, 'decks.givenToHint', { deck: other })}
                          onClick={() => setDeckGifts((prev) => prev.filter((x) => !(x.from === g.from && x.to === g.to && x.id === g.id)))}
                        >{t(lang, 'decks.givenTo', { deck: other, n: g.qty })}</button>
                      )
                    })}
                  </div>
                  <div className="sub">
                    {c.code}
                  </div>
                  <PriceBits entry={priceBook?.cards[c.id]} lang={lang} foilOnly={isFoilOnly(c)} />
                </div>
                {collectionButtons(c.id)}
                {!isPlainRune(c) && (
                  <div className="row-stat">
                    <span className="qty-label">{t(lang, 'decks.ownsLabel')}</span>
                    <Count n={have} className={short ? 'short' : 'have'} />
                  </div>
                )}
                {isSingleSlotSection(sec) ? (
                  <button
                    type="button"
                    className="btn icon danger deck-trash deck-card-trash"
                    title={t(lang, 'decks.removeSection', { section: SECTION_LABEL[sec] })}
                    aria-label={t(lang, 'decks.removeSection', { section: SECTION_LABEL[sec] })}
                    onClick={(e) => {
                      e.stopPropagation()
                      removeDeckCard(dc.id, sec)
                    }}
                  >
                    <Icon name="trash" size={16} />
                  </button>
                ) : (
                  <div className="row-stat">
                    <span className="qty-label">{t(lang, 'decks.needLabel')}</span>
                    <div className="qty" onClick={(e) => e.stopPropagation()}>
                      <button type="button" onClick={() => bumpDeckCard(dc.id, sec, -1)}>−</button>
                      <Count n={dc.qty} />
                      <button type="button" disabled={atCap || locked} title={locked ? t(lang, 'decks.legendLocked') : atCap ? t(lang, 'decks.limit', { cap }) : undefined} onClick={() => bumpDeckCard(dc.id, sec, 1)}>+</button>
                    </div>
                  </div>
                )}
                {otherCopies > 0 && !isPlainRune(c) && (
                  // A line of its own under the numbers: small pictures of the other prints. Hover or keyboard focus
                  // shows them big; each one jumps to the catalogue.
                  <HoverPop
                    className="prints-pop"
                    title={t(lang, 'decks.ownsOtherPrints')}
                    label={(
                      <>
                        <span className="prints-fan" aria-hidden>
                          {otherPrints.slice(0, 3).map((pid) => {
                            const image = byId.get(pid)?.image
                            return image ? <img key={pid} src={thumbForImage(image)} alt="" loading="lazy" decoding="async" draggable={false} /> : null
                          })}
                        </span>
                        {t(lang, 'decks.otherPrints', { n: otherCopies })}
                      </>
                    )}
                  >
                    {otherPrints.map((pid) => {
                      const p = byId.get(pid)
                      if (!p) return null
                      // A print another deck uses only names that deck; a free one drags into a section or
                      // takes this line's place (as many copies as are owned and not already in this deck).
                      const elsewhere = (decksByCard.get(pid) || []).filter((u) => u.id !== deck.id)
                      const free = availableForDecks(pid) - (deckTotals.get(pid) ?? 0)
                      const swapN = elsewhere.length ? 0 : Math.min(dc.qty, free)
                      return (
                        <span
                          key={pid}
                          role="listitem"
                          className={`prints-pop-item${elsewhere.length ? '' : ' free'}`}
                          draggable={!elsewhere.length}
                          onDragStart={(e) => { e.stopPropagation(); onPickerDragStart(e, pid) }}
                          onDragEnd={(e) => { e.stopPropagation(); onPickerDragEnd(e) }}
                        >
                          <button
                            type="button"
                            title={elsewhere.length ? t(lang, 'decks.showInCatalog') : t(lang, 'decks.printDragHint')}
                            onClick={(e) => { e.stopPropagation(); showInCatalog(p) }}
                          >
                            <span className="prints-pop-art">
                              {p.image ? <img src={thumbForImage(p.image)} alt="" loading="lazy" decoding="async" draggable={false} /> : null}
                              <b>×{availableForDecks(pid)}</b>
                            </span>
                            <SetBadge c={p} />
                            <span className="prints-pop-name">{displayName(p)}</span>
                          </button>
                          {elsewhere.length ? (
                            <span className="card-tags">
                              {elsewhere.map((u) => (
                                <button key={u.id} type="button" className="ban-badge other-deck-badge" title={t(lang, 'collection.openDeck', { deck: u.name })} onClick={(e) => { e.stopPropagation(); openDeck(u.id) }}>
                                  {t(lang, 'decks.inPill', { deck: u.name, n: u.qty })}
                                </button>
                              ))}
                            </span>
                          ) : swapN > 0 ? (
                            <button
                              type="button"
                              className="btn ghost small"
                              onClick={(e) => { e.stopPropagation(); updateDeck((d) => ({ ...d, cards: swapPrint(d.cards, sec, c.id, pid, swapN) })) }}
                            >
                              <Icon name="swap" size={14} />{t(lang, 'decks.swapPrint', { n: swapN })}
                            </button>
                          ) : null}
                        </span>
                      )
                    })}
                  </HoverPop>
                )}
              </div>
            )
          })}
        </div>
        {!atCap && (
          <button
            type="button"
            className="deck-add"
            disabled={locked}
            title={locked ? t(lang, 'decks.legendLocked') : undefined}
            onClick={(e) => {
              e.stopPropagation()
              if (locked) {
                setDeckNotice(t(lang, 'decks.legendLocked'))
                setActiveSection('legend')
                return
              }
              setActiveSection(sec)
              // Adding needs the card search: bring it back when it was hidden.
              if (poolHidden) { localStorage.setItem('rb.poolHidden', '0'); setPoolHidden(false) }
            }}
          >
            {locked ? t(lang, 'decks.legendLocked') : t(lang, 'decks.addSection', { section: SECTION_LABEL[sec] })}
          </button>
        )}
      </div>
    )
  }


  function bumpDeckCard(cardId: string, section: DeckSection, delta: number) {
    const c = byId.get(cardId)
    const deck = decks.find((d) => d.id === activeDeckId)
    if (!deck) return
    if (delta > 0) {
      if (!c) return
      const check = canAddToSection(deck.cards, c, section, byId, delta)
      if (!check.ok) {
        setDeckNotice(check.message)
        return
      }
    }
    const legendLeaving = section === 'legend' && delta < 0
    updateDeck((d) => {
      let cards = d.cards
        .map((x) => {
          if (x.id !== cardId || sectionOf(x) !== section) return x
          return { ...x, qty: x.qty + delta, section }
        })
        .filter((x) => x.qty > 0)
      // Removing Legend keeps existing cards; only sanitize when a Legend is (re)set
      if (section === 'legend' && !legendLeaving) {
        const s = sanitizeDeckCards(cards, byId)
        if (s.notice) setDeckNotice(s.notice)
        cards = s.cards
      }
      return { ...d, cards }
    })
    if (legendLeaving) {
      setActiveSection('legend')
      setDeckNotice(null)
    }
  }

  function removeDeckCard(cardId: string, section: DeckSection) {
    const deck = decks.find((d) => d.id === activeDeckId)
    if (!deck) return
    const entry = deck.cards.find((x) => x.id === cardId && sectionOf(x) === section)
    if (!entry) return
    bumpDeckCard(cardId, section, -entry.qty)
  }

  function clearDeckSection(section: DeckSection) {
    updateDeck((d) => ({ ...d, cards: d.cards.filter((x) => sectionOf(x) !== section) }))
    if (section === 'legend') {
      setActiveSection('legend')
      setDeckNotice(null)
    }
  }

  function deckCount(d: Deck) {
    return d.cards.reduce((s, c) => s + c.qty, 0)
  }

  function underOwnedLines(d: Deck) {
    const totals = deckTotalQtyById(d.cards)
    const cover = deckCoverage(d)
    const out: { id: string; name: string; need: number; have: number; short: number }[] = []
    for (const [id, need] of totals) {
      const have = cover.get(id) ?? 0
      if (need > have) {
        const c = byId.get(id)
        out.push({ id, name: c ? displayCardName(c) : id, need, have, short: need - have })
      }
    }
    out.sort((a, b) => b.short - a.short || a.name.localeCompare(b.name))
    return out
  }

  /** The deck's missing copies as a Cardmarket wants list. */
  function openDeckMissingExport(d: Deck) {
    const lines: CmLine[] = underOwnedLines(d).flatMap((u) => {
      const card = byId.get(u.id)
      if (!card) return []
      const asFoil = isFoilOnly(card)
      return [{ card, qty: asFoil ? 0 : u.short, foil: asFoil ? u.short : 0, price: priceBook?.cards[u.id] }]
    })
    const cost = lines.reduce((s, l) => s + (unitEur(l.price, l.foil > 0) ?? 0) * (l.qty + l.foil), 0)
    setCmCopied(false)
    setCmExport({
      title: t(lang, 'decks.missingCmTitle', { deck: d.name }),
      help: t(lang, 'decks.missingCmHelp', { n: lines.reduce((s, l) => s + l.qty + l.foil, 0), eur: fmtEur(lang, cost) ?? '' }),
      text: wantsText(lines),
      wants: lines.length ? lines : undefined,
    })
  }

  /** Collection −/+ for deck rows, normal and foil stacked; stays visible once the deck's copies are owned. */
  function collectionButtons(id: string) {
    const c = byId.get(id)
    // Plain runes are not tracked; foil only cards have no normal copies.
    if (c && isPlainRune(c)) return null
    const fields: ('qty' | 'foil')[] = !c ? ['qty'] : isFoilOnly(c) ? ['foil'] : ['qty', 'foil']
    return (
      <div className="row-coll" onClick={(e) => e.stopPropagation()}>
        <span className="qty-label">{t(lang, 'decks.addToCollection')}</span>
        {fields.map((f) => {
          const n = collection[id]?.[f] || 0
          return (
            <div key={f} className="row-coll-line">
              <span className="row-coll-kind">
                {t(lang, f === 'foil' ? 'qty.foil' : 'qty.normal')}
                {f === 'foil' && <Icon name="sparkle" size={10} className="foil-star" />}
              </span>
              <div className="qty">
                <button
                  type="button"
                  title={t(lang, f === 'foil' ? 'decks.removeFoilFromCollection' : 'decks.removeFromCollection')}
                  aria-label={t(lang, f === 'foil' ? 'decks.removeFoilFromCollection' : 'decks.removeFromCollection')}
                  disabled={n === 0}
                  onClick={() => bump(id, f, -1)}
                >−</button>
                <Count n={n} className={n ? 'have' : ''} />
                <button
                  type="button"
                  title={t(lang, f === 'foil' ? 'decks.addFoilCopy' : 'decks.addCopy')}
                  aria-label={t(lang, f === 'foil' ? 'decks.addFoilCopy' : 'decks.addCopy')}
                  onClick={() => bump(id, f, 1)}
                >+</button>
              </div>
            </div>
          )
        })}
      </div>
    )
  }

  /** One card in a search list on the right (wishlist, sales, decks, borrowed): the same look, drag,
   *  click-for-detail and add button everywhere; only the add action and the note differ. */
  function pickerCard(c: Card, o: {
    owns: number
    draggable: boolean
    note?: string
    /** Replaces the deck pills in the tags line (deck builder: other decks that use any print of the card). */
    tags?: ReactNode
    /** Deck builder: copies of this print already in the open deck (all sections). */
    inDeck?: number
    /** Normal / foil steppers to change the owned count right in the list (sales search). */
    coll?: boolean
    add: { onClick: () => void; disabled?: boolean; title?: string; icon?: IconName; label?: string }
    /** A second action next to the add button (sales search: log a sale of this card). */
    extra?: ReactNode
  }) {
    return (
      <div
        key={c.id}
        className="list-item picker-card"
        draggable={o.draggable}
        onDragStart={(e) => onPickerDragStart(e, c.id)}
        onDragEnd={onPickerDragEnd}
        {...peek(c)}
        onClick={(e) => { if (!isControlClick(e)) openCardLightbox(c) }}
      >
        <DeckThumb cardId={c.id} src={c.image} onOpen={() => openCardLightbox(c)} openTitle={t(lang, 'card.enlarge')} zoomIcon />
        <div className="grow">
          <div className="name-with-ban">
            <button
              type="button"
              className="name name-link"
              title={t(lang, 'price.openCm')}
              disabled={!priceBook?.cards[c.id]?.cmUrl}
              onClick={() => openCm(priceBook?.cards[c.id], lang)}
            >{displayName(c)}</button>
          </div>
          <div className="card-tags">
            <SetBadge c={c} /><BanBadge status={banStatus(c)} lang={lang} />
            <ErrataBadge show={!!errataFor(c)} lang={lang} />
            <BorrowedBadge from={borrowedInFrom.get(c.id)} lang={lang} />
            {/* Deck builder passes its own "Also in" pills; every other search shows the decks using this print. */}
            {o.tags ?? (decksByCard.get(c.id) || []).map((u) => (
              <button
                key={u.id}
                type="button"
                className="ban-badge other-deck-badge"
                title={t(lang, 'collection.openDeck', { deck: u.name })}
                onClick={() => openDeck(u.id)}
              >{t(lang, 'decks.inPill', { deck: u.name, n: u.qty })}</button>
            ))}
          </div>
          <div className="sub">
            {c.code}{o.note ? ` · ${o.note}` : ''}
          </div>
          <PriceBits entry={priceBook?.cards[c.id]} lang={lang} foilOnly={isFoilOnly(c)} />
        </div>
        <div className={`picker-end${o.coll ? ' coll' : ''}`}>
        <div className="picker-stats">
        {o.coll && collectionButtons(c.id)}
        {o.inDeck != null && (
          <div className="row-stat">
            <span className="qty-label">{t(lang, 'decks.inDeckLabel')}</span>
            <Count n={o.inDeck} className={o.inDeck > 0 ? 'in-deck' : 'none'} />
          </div>
        )}
        {/* The steppers show the owned copies already. */}
        {!o.coll && (
          <div className="row-stat">
            <span className="qty-label">{t(lang, 'decks.ownsLabel')}</span>
            <Count n={o.owns} className={o.owns > 0 ? 'have' : 'short'} />
          </div>
        )}
        </div>
        <div className="picker-actions">
        {o.extra}
        <button
          type="button"
          className="btn small add"
          disabled={o.add.disabled}
          title={o.add.title}
          aria-label={o.add.title || o.add.label || t(lang, 'decks.add')}
          onClick={o.add.onClick}
        >
          <Icon name={o.add.icon || 'plus'} />{o.add.label ?? t(lang, 'decks.add')}
        </button>
        </div>
        </div>
      </div>
    )
  }

  /** Plain rune of a domain to add to the rune deck: the print with the most free copies. */
  function plainRuneFor(domain: string) {
    let best: Card | null = null
    for (const c of cards) {
      if (!isPlainRune(c) || !(c.domains || []).includes(domain)) continue
      if (!best || availableForDecks(c.id) > availableForDecks(best.id)) best = c
    }
    return best
  }

  /** Deck aggregate using Cardmarket Low (`ab`), non-foil — same primary as Katalog totals. */
  function deckPriceSums(d: Deck) {
    const totals = deckTotalQtyById(d.cards)
    const cover = deckCoverage(d)
    let deckLow = 0
    let missingLow = 0
    let priced = 0
    let missingPriced = 0
    for (const [id, need] of totals) {
      const low = priceBook?.cards[id]?.low
      if (low == null || Number.isNaN(low)) continue
      deckLow += low * need
      priced += need
      const have = cover.get(id) ?? 0
      const short = Math.max(0, need - have)
      if (short > 0) {
        missingLow += low * short
        missingPriced += short
      }
    }
    return { deckLow, missingLow, priced, missingPriced }
  }

  function formatDeckList(d: Deck) {
    const lines: string[] = []
    for (const sec of SECTION_ORDER) {
      const rows = d.cards.filter((c) => sectionOf(c) === sec)
      if (!rows.length) continue
      lines.push(`${SECTION_LABEL[sec]}:`)
      const byName = new Map<string, number>()
      for (const row of rows) {
        const card = byId.get(row.id)
        const name = card ? displayCardName(card) : row.id
        byName.set(name, (byName.get(name) ?? 0) + row.qty)
      }
      for (const [name, qty] of byName) lines.push(`${qty} ${name}`)
      lines.push('')
    }
    return lines.join('\n').trim()
  }

  /** Deck list straight into the clipboard; the text dialog only opens when the clipboard refuses. */
  async function copyDeckList(text: string) {
    setExportMenuOpen(false)
    try {
      await navigator.clipboard.writeText(text)
      setDeckListCopied(true)
      window.setTimeout(() => setDeckListCopied(false), 2000)
    } catch {
      setDeckExportCopied(false)
      setExportTitleKey('decks.exportTitle')
      setDeckExportText(text)
    }
  }

  async function openDeckShare(deck: Deck) {
    if (deckShotBusy) return
    setDeckShotBusy(true)
    try {
      const res = await renderDeckShareCanvas(deck, byId)
      if (!res.ok) {
        window.alert(t(lang, 'decks.shareFail'))
        return
      }
      setSharePreview({ dataUrl: res.dataUrl, fileName: res.fileName, exportText: formatDeckList(deck), copied: await copyShareImage(res.dataUrl) })
    } catch {
      window.alert(t(lang, 'decks.shareFail'))
    } finally {
      setDeckShotBusy(false)
    }
  }

  /** An event's player list in the same preview as a deck: picture in the clipboard, text one click away. */
  async function shareEvent(s: EventSheet) {
    const dataUrl = await renderEventSheet(lang, s).catch(() => null)
    if (!dataUrl) return window.alert(t(lang, 'decks.shareFail'))
    setSharePreview({ dataUrl, fileName: `${safeFileName(s.title)}.png`, exportText: sheetText(lang, s), copied: await copyShareImage(dataUrl), event: true })
  }

  /** The share image into the clipboard; false when it could not be copied (the preview says so). */
  async function copyShareImage(dataUrl: string) {
    try {
      return (await window.riftbound?.copyImage(dataUrl))?.ok === true
    } catch {
      return false
    }
  }

  function downloadDeckShare() {
    if (!sharePreview) return
    downloadSharePng(sharePreview.dataUrl, sharePreview.fileName)
  }

  async function copyDeckExport() {
    if (!deckExportText) return
    try {
      await navigator.clipboard.writeText(deckExportText)
      setDeckExportCopied(true)
    } catch {
      setDeckExportCopied(false)
    }
  }

  /** A deck share image (file or pasted): the read list goes into the import box to check, nothing is imported yet. */
  async function readDeckImage(file: Blob) {
    setDeckImageBusy(true)
    setDeckImageNote(null)
    try {
      const res = await deckFromImage(file, cards, cardThumb, (id) => (collection[id]?.qty || 0) + (collection[id]?.foil || 0) > 0)
      if (res) setDeckImportText(res.text)
      setDeckImageNote(
        res
          ? t(lang, 'decks.imageDone', { n: res.count }) + (res.unsure.length ? ' ' + t(lang, 'decks.imageUnsure', { names: [...new Set(res.unsure)].join(', ') }) : '')
          : t(lang, 'decks.imageFail'),
      )
    } catch {
      setDeckImageNote(t(lang, 'decks.imageFail'))
    } finally {
      setDeckImageBusy(false)
    }
  }

  function runDeckImport(text: string) {
    if (!activeDeckId) return
    const result = parseDeckImport(text, cards)
    const sanitized = sanitizeDeckCards(result.cards, byId)
    updateDeck((d) => ({ ...d, cards: sanitized.cards }))
    const parts: string[] = []
    if (sanitized.notice) parts.push(t(lang, 'decks.importAdjusted', { notice: sanitized.notice }))
    if (result.unmatched.length) {
      const shown = result.unmatched.slice(0, 8)
      const names = shown.map((u) => t(lang, 'decks.notFoundPrefix', { name: u })).join('; ')
      const more = result.unmatched.length > 8
        ? ` ${t(lang, 'decks.andMore', { n: result.unmatched.length - 8 })}`
        : ''
      parts.push(names + more)
    }
    setDeckNotice(parts.length ? parts.join(' · ') : null)
    setDeckImportOpen(false)
    if (isDeckComplete(sanitized.cards)) setHandPromptDeckId(activeDeckId)
    const move = copiesToMove(decks, activeDeckId, sanitized.cards)
    if (move.length) setImportMove(move)
  }

  function confirmImportMove() {
    if (!importMove) return
    // A newer move of the same copies replaces an older one.
    const key = (g: DeckGift) => `${g.from}|${g.id}`
    const fresh = new Set(importMove.map(key))
    setDeckGifts((prev) => [...prev.filter((g) => !fresh.has(key(g))), ...importMove])
    setImportMove(null)
  }


  async function runGermanySearch() {
    const seq = ++storeSearchSeq.current
    setStoreBusy(true)
    setStoreError(null)
    try {
      // Radius stays ignored; typed city (if any) is only the distance sort origin.
      let sortOrigin: { lat: number; lng: number } | undefined
      const q = storeQuery.trim()
      if (q) {
        const geo = await geocodeQuery(q, 'de')
        if (seq !== storeSearchSeq.current) return
        if (!geo) {
          failStoreSearch(t(lang, 'stores.geoFail'))
          return
        }
        sortOrigin = { lat: geo.lat, lng: geo.lng }
      }
      const res = await searchStoresInGermany(sortOrigin)
      if (seq !== storeSearchSeq.current) return
      showStoreResult(res, sortOrigin ?? GERMANY_CENTER, t(lang, 'stores.allGermany'), storeKm)
    } catch (e) {
      if (seq === storeSearchSeq.current) failStoreSearch(storeErrorText(e))
    } finally {
      if (seq === storeSearchSeq.current) setStoreBusy(false)
    }
  }

  function showStoreResult(res: StoreSearch, center: { lat: number; lng: number }, label: string, km: number) {
    setStoreHits(res.hits)
    setStoreTruncated(res.truncated)
    setStoreEventsOpen({})
    setStoreCenter(center)
    setStoreFetchedKm(km)
    setStoreLabel(label)
  }

  /** Riot's event search is the only store source, so name it (and the usual blocker) when it is unreachable. */
  function storeErrorText(e: unknown) {
    const message = (e instanceof Error ? e.message : String(e)).replace(/^Error:\s*/, '')
    return t(lang, e instanceof EventSearchError ? 'stores.unreachable' : 'stores.error', { message })
  }

  function failStoreSearch(message: string) {
    setStoreHits([])
    setStoreCenter(null)
    setStoreLabel(null)
    setStoreError(message)
  }

  async function runStoreSearchAt(lat: number, lng: number, label: string, radiusKm = storeKm) {
    if (storeAllGermany) return runGermanySearch()
    const km = clampStoreRadiusKm(radiusKm)
    const seq = ++storeSearchSeq.current
    setStoreBusy(true)
    setStoreError(null)
    try {
      const res = await searchStoresNear(lat, lng, km)
      if (seq !== storeSearchSeq.current) return
      showStoreResult(res, { lat, lng }, label, km)
    } catch (e) {
      if (seq === storeSearchSeq.current) failStoreSearch(storeErrorText(e))
    } finally {
      if (seq === storeSearchSeq.current) setStoreBusy(false)
    }
  }

  async function runStoreSearch(query = storeQuery) {
    if (storeAllGermany) return runGermanySearch()
    const q = query.trim()
    if (!q) {
      setStoreError(t(lang, 'stores.needQuery'))
      return
    }
    const km = clampStoreRadiusKm(storeKm)
    const seq = ++storeSearchSeq.current
    setStoreBusy(true)
    setStoreError(null)
    try {
      const geo = await geocodeQuery(q, 'de')
      if (seq !== storeSearchSeq.current) return
      if (!geo) {
        failStoreSearch(t(lang, 'stores.geoFail'))
        return
      }
      const res = await searchStoresNear(geo.lat, geo.lng, km)
      if (seq !== storeSearchSeq.current) return
      showStoreResult(res, { lat: geo.lat, lng: geo.lng }, geo.label, km)
    } catch (e) {
      if (seq === storeSearchSeq.current) failStoreSearch(storeErrorText(e))
    } finally {
      if (seq === storeSearchSeq.current) setStoreBusy(false)
    }
  }

  function setStoreKmFromUi(raw: number) {
    setStoreKm(clampStoreRadiusKm(raw))
  }

  /** Saves a place as home location (or clears it when it is empty). */
  function saveStoreHome(place = storeQuery) {
    const q = place.trim()
    try {
      if (q) localStorage.setItem(STORE_HOME_KEY, q)
      else localStorage.removeItem(STORE_HOME_KEY)
    } catch {
      // Storage blocked: the home location just lasts for this session.
    }
    setStoreHome(q)
  }

  // Opening the store view with a home location and no results yet searches the home location right away.
  useEffect(() => {
    if (tab === 'stores' && storeView === 'stores' && storeHome && !storeLabel && !storeBusy && !storeError) {
      setStoreQuery(storeHome)
      void runStoreSearch(storeHome)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the view opens
  }, [tab, storeView])

  // Memoized: the map rebuilds its markers whenever this array changes, which would close an open tooltip.
  const visibleStoreHits = useMemo(() => {
    const now = new Date()
    return storeHits.flatMap((h) => {
      if (!storeAllGermany && h.distanceKm != null && h.distanceKm > storeKm + 0.05) return []
      if (storeWhen === 'all' && storeKind === 'all') return [h]
      const events = h.events.filter((ev) => inEventWindow(ev.startsAt, storeWhen, now) && eventKindMatches(ev.type, storeKind))
      return events.length ? [{ ...h, events }] : []
    })
  }, [storeHits, storeAllGermany, storeKm, storeWhen, storeKind])

  /** An event of the store list in its own window. */
  function openStoreEvent(h: StoreHit, ev: StoreEvent) {
    setEventOpen({ id: ev.id, name: ev.name || prettyEventType(ev.type), store: h.name, city: h.city, address: h.address, startsAt: ev.startsAt, registered: ev.registered, capacity: ev.capacity, waitlist: null, checkedIn: false })
  }

  /** Map tooltip under the store name: its next events with day, time and type. */
  const storeTooltipLines = useCallback((h: StoreHit) => {
    const locale = lang === 'de' ? 'de-DE' : 'en-GB'
    const MAX = 4
    const lines = h.events.slice(0, MAX).map((ev) => {
      const at = ev.startsAt ? new Date(ev.startsAt) : null
      const when = at && [
        at.toLocaleDateString(locale, { weekday: 'short' }),
        at.toLocaleDateString(locale, { day: '2-digit', month: '2-digit' }),
        at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
      ].join(' ')
      return `${when ?? '–'} · ${ev.name || prettyEventType(ev.type)}`
    })
    if (h.events.length > MAX) lines.push(t(lang, 'stores.moreEvents', { n: h.events.length - MAX }))
    return lines
  }, [lang])

  // After slider/input settles: search again if the radius changed (circle already updates live).
  useEffect(() => {
    if (storeAllGermany) return
    if (!storeCenter) return
    if (Math.abs(storeKm - storeFetchedKm) < 0.5) return
    const handle = window.setTimeout(() => {
      void runStoreSearchAt(storeCenter.lat, storeCenter.lng, storeLabel || storeQuery.trim() || '…', storeKm)
    }, 850)
    return () => window.clearTimeout(handle)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: only when km changes
  }, [storeKm, storeCenter, storeAllGermany])

  useEffect(() => {
    if (spotOpen || (!cardLightbox && !clearSec && !deckConfirm && !importMove && deckExportText == null && !sharePreview && !cmExport && !handDeckId)) return
    const onKey = (e: KeyboardEvent) => {
      // ← → or A D; never while typing or with a modifier (Ctrl+A selects all).
      const dir = { ArrowLeft: 'prev', ArrowRight: 'next', a: 'prev', d: 'next' }[e.key.length === 1 ? e.key.toLowerCase() : e.key] as 'prev' | 'next' | undefined
      if (dir && cardLightbox && !e.ctrlKey && !e.metaKey && !e.altKey) {
        if ((e.target as HTMLElement)?.closest?.('input, textarea, select')) return
        e.preventDefault()
        const to = lbNav[dir]
        if (to) openCardLightbox(to, dir)
        return
      }
      if (e.key !== 'Escape') return
      // The questions open above nothing, the card detail (also from the quick search) above every window.
      if (deckConfirm) setDeckConfirm(null)
      else if (importMove) setImportMove(null)
      else if (clearSec) setClearSec(null)
      else if (cardLightbox) closeCardLightbox()
      else if (cmExport) setCmExport(null)
      else if (sharePreview) setSharePreview(null)
      else if (deckExportText != null) setDeckExportText(null)
      else setHandDeckId(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [spotOpen, cardLightbox, clearSec, deckConfirm, importMove, deckExportText, sharePreview, cmExport, lbNav, handDeckId])

  useEffect(() => {
    if (!handPromptDeckId) return
    const timer = window.setTimeout(() => setHandPromptDeckId(null), 12000)
    return () => window.clearTimeout(timer)
  }, [handPromptDeckId])

  const statsDeck = statsDeckId ? decks.find((d) => d.id === statsDeckId) : undefined
  const deckLegend = (d: Deck) => byId.get(d.cards.find((c) => sectionOf(c) === 'legend')?.id ?? '')
  /** For the deck list and the home page only, because it goes through every card of every deck. */
  const deckInfos = useMemo(() => new Map<string, DeckInfo>((tab === 'home' || tab === 'decks' ? decks : []).map((d) => {
    const sums = deckPriceSums(d)
    return [d.id, {
      id: d.id,
      name: d.name,
      legend: deckLegend(d),
      cards: deckCount(d),
      complete: isDeckComplete(d.cards),
      missing: underOwnedLines(d).reduce((s, l) => s + l.short, 0),
      missingEur: sums.missingPriced > 0 ? sums.missingLow : null,
    }]
  })), [tab, decks, collection, borrowed, byId, printsByKey, priceBook])
  const bannerCards = useMemo(() => bannerPrints(cards), [cards])
  /** The Legend in the home page's banner: the picked one, else the one Riot named last, else the first deck's, else
   *  another one every day. */
  function bannerLegend(): BannerLegend | null {
    const wear = (card: Card, from: BannerLegend['from']): BannerLegend => ({ card: bannerFor(card, bannerCards), from })
    const own = banner ? byId.get(banner) : undefined
    if (own) return wear(own, 'picked')
    const named = legendNames.get(recordOf(records.players, official?.player ?? null)?.legend ?? '')
    if (named) return wear(named, 'played')
    const plain = bannerCards.filter((c) => !c.overnumbered)
    const card = inListOrder(decks, deckGroups).map(deckLegend).find(Boolean) ?? plain[Math.floor(Date.now() / 86400000) % plain.length]
    return card ? wear(card, 'guess') : null
  }
  const historyDeck = historyDeckId ? decks.find((d) => d.id === historyDeckId) : undefined
  const sheetDeck = sheetFor ? decks.find((d) => d.id === sheetFor.deckId) : undefined
  const matchupDeck = matchupDeckId ? decks.find((d) => d.id === matchupDeckId) : undefined
  const matchupLegendId = matchupDeck?.cards.find((c) => sectionOf(c) === 'legend')?.id
  const matchupLegend = matchupLegendId ? byId.get(matchupLegendId) : undefined
  /** What the sideboard planner can swap (the chosen champion stays) and the deck's Battlefields. */
  const matchupParts = useMemo(() => {
    const part = (section: DeckSection) => (matchupDeck?.cards || []).flatMap((dc) => {
      const card = byId.get(dc.id)
      return card && sectionOf(dc) === section ? [{ card, qty: dc.qty }] : []
    })
    return { main: swapLines(part('main')), side: swapLines(part('sideboard')), battlefields: swapLines(part('battlefield')).map((l) => l.name), champion: swapLines(part('champion'))[0]?.name }
  }, [matchupDeck, byId])
  /** Saves the plan against a Legend with the deck; an empty one is removed. */
  function savePlan(deckId: string, opp: string, plan: SidePlan) {
    setDecks((prev) => prev.map((d) => {
      if (d.id !== deckId) return d
      const { [opp]: _old, ...rest } = d.plans || {}
      return { ...d, plans: isEmptyPlan(plan) ? rest : { ...rest, [opp]: plan } }
    }))
  }

  /** Where a card's picture is on the page. A tile or row shows a Battlefield upright, so it never flies from or to one;
   *  nor does a card opened out of another window, because its tile is behind that. `windows`: how many are open when
   *  nothing is in the way. */
  const clearView = (windows: number) => canFly() && document.querySelectorAll('.card-lightbox:not(.leaving)').length === windows
  const tileOf = (c: Card) => (c.types?.includes('Battlefield') ? null : artOnPage(c.id))

  function openCardLightbox(c: Card, dir?: 'prev' | 'next') {
    land()
    // Out of the big picture at the pointer or the one that was clicked; over an open card (a link in its rules) it
    // just changes.
    lbTake.current = c.image && clearView(0) ? peekSpot(c.image) ?? tileOf(c) : null
    setLbFrom(dir ?? (lbTake.current ? 'tile' : null))
    setBfTurn(false)
    setArtReady(false)
    setCardLightbox(c)
  }

  // The picture flies from its tile into the detail; the real one waits hidden until it lands.
  useLayoutEffect(() => {
    const from = lbTake.current
    lbTake.current = null
    const tilt = document.querySelector<HTMLElement>('.card-lightbox:not(.leaving) .card-tilt')
    const art = tilt?.querySelector('img')
    const to = art && spotOf(art)
    const src = from?.src ?? (cardLightbox && cardThumb(cardLightbox))
    // A Battlefield stands upright here until its picture is in: no flight then, the one at the pointer fades out.
    const flight = from && to?.at.width && from.at.width > from.at.height === to.at.width > to.at.height
    if (cardLightbox) hidePeek(!!flight)
    if (!flight || !src) return
    tilt!.style.visibility = 'hidden'
    return fly(src, from, to, 420, () => { tilt!.style.visibility = '' })
  }, [cardLightbox])

  /**
   * Previous/next card of the list the open card sits in: every card opener carries
   * data-card-id, and the list is the closest ancestor that holds more than one.
   */
  useEffect(() => {
    // Browsing only makes sense in a set binder, the catalogue and the cards for sale.
    const browsable = tab === 'catalog' || (tab === 'collection' && binderView != null) || (tab === 'sales' && salesView === 'cart')
    if (!cardLightbox || !browsable) return setLbNav({})
    // The search lists on the right are not part of the grid.
    const outside = (el: Element) => !el.closest('.card-lightbox, .picker-card')
    const self = [...document.querySelectorAll(`[data-card-id="${CSS.escape(cardLightbox.id)}"]`)].find(outside)
    // The page follows while browsing, so closing lands on the card that was open last.
    if (lbFrom === 'prev' || lbFrom === 'next') self?.scrollIntoView({ block: 'nearest' })
    let box = self?.parentElement
    while (box && box.querySelectorAll('[data-card-id]').length < 2) box = box.parentElement
    if (!box) return setLbNav({})
    const ids = [...new Set([...box.querySelectorAll<HTMLElement>('[data-card-id]')].filter(outside).map((el) => el.dataset.cardId))]
    const i = ids.indexOf(cardLightbox.id)
    const prev = byId.get(ids[i - 1] || '')
    const next = byId.get(ids[i + 1] || '')
    // Arrow-key browsing should never wait on the network.
    preloadArt(next?.image)
    preloadArt(prev?.image)
    setLbNav({ prev, next })
  }, [cardLightbox, byId, tab, binderView, salesView])

  /** Bundled thumbnail shown in the large view until the full art has loaded. */
  const lbThumb = cardLightbox && cardThumb(cardLightbox) !== cardArt(cardLightbox.image) ? cardThumb(cardLightbox) : undefined

  function setCardLots(id: string, lots: CopyLot[]) {
    setCopies((prev) => {
      const n = { ...prev }
      if (lots.length) n[id] = lots
      else delete n[id]
      return n
    })
  }

  /** One more copy of a card together with its source ("New copy" in the card detail). */
  function addSourcedCopy(id: string, foil: boolean, lots: CopyLot[]) {
    bump(id, foil ? 'foil' : 'qty', 1)
    setCardLots(id, lots)
  }

  /** Back onto its tile, when that is in sight. */
  function closeCardLightbox() {
    land()
    const box = document.querySelector<HTMLElement>('.card-lightbox:not(.leaving):has(.card-tilt)')
    const art = box?.querySelector('.card-tilt img')
    const from = art && spotOf(art)
    const src = cardLightbox && cardThumb(cardLightbox)
    const to = cardLightbox && clearView(1) ? tileOf(cardLightbox) : null
    if (box && src && to && from?.at.width && from.at.bottom > 0) {
      box.dataset.flown = ''
      fly(src, from, to, 340)
    }
    setCardLightbox(null)
  }

  if (error) return <div className="main err">{t(lang, 'load.error', { message: error })}</div>
  if (!catalog) return <div className="main">{t(lang, 'load.catalog')}</div>

  function renderOpenDeck() {
    if (!activeDeck) return null
    return (
      <>
                  {deckImportOpen && (
                    <div className="deck-import-box">
                      <textarea
                        className="field"
                        placeholder={"Legend:\n1 Kennen, Heart of the Tempest\nChampion:\n1 Kennen, Storm of Shuriken\nMainDeck:\n3 Traveling Merchant\n..."}
                        value={deckImportText}
                        onChange={(e) => setDeckImportText(e.target.value)}
                        onPaste={(e) => {
                          const image = [...e.clipboardData.files].find((f) => f.type.startsWith('image/'))
                          if (!image) return
                          e.preventDefault()
                          void readDeckImage(image)
                        }}
                        rows={10}
                      />
                      <div className="toolbar" style={{ marginBottom: 0 }}>
                        <button className="btn primary" disabled={!deckImportText.trim()} onClick={() => runDeckImport(deckImportText)}><Icon name="download" />{t(lang, 'decks.importBtn')}</button>
                        <button className="btn" disabled={deckImageBusy} title={t(lang, 'decks.imageHint')} onClick={() => deckImageInput.current?.click()}>
                          {deckImageBusy ? t(lang, 'decks.imageBusy') : t(lang, 'decks.imageBtn')}
                        </button>
                        <input
                          ref={deckImageInput}
                          type="file"
                          accept="image/*"
                          hidden
                          onChange={(e) => {
                            const file = e.target.files?.[0]
                            e.target.value = ''
                            if (file) void readDeckImage(file)
                          }}
                        />
                      </div>
                      {deckImageNote && <p className="muted" style={{ margin: '8px 0 0' }}>{deckImageNote}</p>}
                    </div>
                  )}

                  {(() => {
                    // Opened from the "Still missing" tile in the deck header.
                    if (!missingExpanded) return null
                    const under = underOwnedLines(activeDeck)
                    // Grouped by set in binder order, by card code inside a set, so the binder can be flipped through.
                    const setRank = (s: string) => {
                      const i = (BINDER_SET_ORDER as readonly string[]).indexOf(s)
                      return i < 0 ? BINDER_SET_ORDER.length : i
                    }
                    const groups = new Map<string, typeof under>()
                    for (const u of [...under].sort((a, b) => {
                      const ca = byId.get(a.id)
                      const cb = byId.get(b.id)
                      return setRank(ca?.set || '') - setRank(cb?.set || '') ||
                        (ca?.set || '').localeCompare(cb?.set || '') ||
                        (ca?.code || a.id).localeCompare(cb?.code || b.id, undefined, { numeric: true })
                    })) {
                      const s = byId.get(u.id)?.set || ''
                      groups.set(s, [...(groups.get(s) || []), u])
                    }
                    return (
                      <section className="deck-sec miss">
                        <div className="deck-sec-head">
                          <span className="deck-sec-title">{t(lang, 'decks.missingTitle')}</span>
                          <button type="button" className="btn small" disabled={!under.length} onClick={() => openDeckMissingExport(activeDeck)}>
                            <Icon name="upload" />{t(lang, 'cm.wantsBtn')}
                          </button>
                        </div>
                        {!under.length && <p className="muted">{t(lang, 'decks.nothingMissing')}</p>}
                        {[...groups].map(([setId, rows]) => (
                          <div key={setId || '-'} className="miss-set">
                            <h4><SetEmblem setId={setId || '?'} />{sets[setId] || setId || '?'}<small>{rows.reduce((n, u) => n + u.short, 0)}×</small></h4>
                            {rows.map((u) => {
                              const c = byId.get(u.id)
                              const pe = priceBook?.cards[u.id]
                              const pills = otherDeckPills(u.id, activeDeck)
                              return (
                                <div
                                  key={u.id}
                                  className="list-item deck-card-row miss-row"
                                  {...peek(c)}
                                  onClick={(e) => { if (c && !isControlClick(e)) openCardLightbox(c) }}
                                >
                                  {c?.image ? (
                                    <img
                                      className="deck-thumb"
                                      data-card-id={u.id}
                                      src={thumbForImage(c.image)}
                                      alt=""
                                      loading="lazy"
                                      decoding="async"
                                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.visibility = 'hidden' }}
                                    />
                                  ) : (
                                    <div className="deck-thumb deck-thumb-empty" aria-hidden />
                                  )}
                                  <div className="grow">
                                    <div className="name-with-ban">
                                      <button
                                        type="button"
                                        className="name name-link"
                                        title={t(lang, 'price.openCm')}
                                        disabled={!pe?.cmUrl}
                                        onClick={() => openCm(pe, lang)}
                                      >{u.name}</button>
                                    </div>
                                    {pills.length > 0 && <div className="card-tags">{pills}</div>}
                                    <div className="sub">{c?.code}</div>
                                    <PriceBits entry={pe} lang={lang} foilOnly={!!c && isFoilOnly(c)} />
                                  </div>
                                  {collectionButtons(u.id) ?? <span />}
                                  <div className="row-stat"><span className="qty-label">{t(lang, 'decks.ownsLabel')}</span><b className={u.have > 0 ? 'have' : 'none'}>{u.have}</b></div>
                                  <div className="row-stat"><span className="qty-label">{t(lang, 'decks.needLabel')}</span><b>{u.need}</b></div>
                                  <div className="row-stat">
                                    <span className="qty-label">{t(lang, 'decks.missingLabel')}</span>
                                    <b className="short">{u.short}</b>
                                    {pe?.low != null && <small>{fmtEur(lang, pe.low * u.short)}</small>}
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        ))}
                      </section>
                    )
                  })()}

                  {deckNotice && (
                    <div className="deck-notice" role="status">
                      <span>{deckNotice}</span>
                      <button type="button" className="btn small" onClick={() => setDeckNotice(null)}><Icon name="check" />OK</button>
                    </div>
                  )}

                  {isLegendSwapState(activeDeck.cards) && (() => {
                    const req = requiredDomainsFromDeck(activeDeck.cards, byId)
                    return (
                      <div className="deck-legend-swap" role="status">
                        <b>{t(lang, 'decks.legendRemoved')}</b>
                        {': '}
                        {req.length > 0
                          ? <>{t(lang, 'decks.legendCover', { domains: req.join(', ') })}</>
                          : <>{t(lang, 'decks.legendAny')}</>}
                        {t(lang, 'decks.legendGateExtra')}
                      </div>
                    )
                  })()}

                  <div className="deck-sections">
                    <div className="deck-sec-row">
                      {(['legend', 'champion'] as DeckSection[]).map((sec) => renderDeckSection(sec, activeDeck))}
                    </div>

                    {SECTION_ORDER.filter((s) => s !== 'legend' && s !== 'champion').map((sec) => renderDeckSection(sec, activeDeck))}
                  </div>

      </>
    )
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand titlebar">
          <img className="brand-dante" src={publicAsset('dante.png')} alt="Dante" />
          <SantaHat />
          <div className="brand-text">
            <div className="brand-title">Deakrix</div>
          </div>
        </div>
        <button type="button" className="side-search no-drag" onClick={() => setSpotOpen(true)}>
          <Icon name="search" /><span>{t(lang, 'spot.open')}</span><kbd>{t(lang, 'spot.keys')}</kbd>
        </button>
        <nav className="side-nav no-drag" aria-label="Navigation">
          {SIDEBAR.map(([id, key, icon]) => key === undefined ? <div key={id} className="side-heading">{t(lang, id)}</div> : (
            <button key={id} type="button" className={`side-item ${tab === id ? 'active' : ''}`} aria-current={tab === id ? 'page' : undefined} onClick={() => clickTab(id)}>
              <Icon name={icon} />
              <span className="side-label">{t(lang, key)}</span>
              {id === 'collection' && newWishHits.length > 0 && (
                <span className="side-badge" title={t(lang, 'alert.notifyTitle')}>{newWishHits.length}</span>
              )}
            </button>
          ))}
        </nav>
        <div className="side-footer no-drag">
          <div className="side-stats">
            {collectionValue && (
              <button
                type="button"
                className="side-value"
                title={`${t(lang, 'stats.valueTitle')} · ${t(lang, 'value.open')}`}
                onClick={() => openValue()}
              >~<RollingSum value={collectionValue.sum} format={(n) => fmtEur(lang, n) ?? ''} /></button>
            )}
            <div>{t(lang, 'stats.line1', { unique: totals.unique, copies: totals.copies })}</div>
            <div>{t(lang, 'stats.line2', { catalog: totals.catalog })}</div>
          </div>
          <div className="side-actions">
            <div className={`lang-menu${langMenuOpen ? ' open' : ''}`} ref={langMenuRef}>
              <button
                type="button"
                className={`lang-trigger${langMenuOpen ? ' open' : ''}`}
                title={t(lang, 'lang.label')}
                aria-label={t(lang, 'lang.label')}
                aria-haspopup="menu"
                aria-expanded={langMenuOpen}
                onClick={() => setLangMenuOpen((o) => !o)}
              >
                <img className="lang-flag" src={lang === 'de' ? 'flags/de.svg' : 'flags/gb.svg'} alt="" width={18} height={12} />
                <Icon name="chevron-down" size={12} className="lang-caret" />
              </button>
              {langMenuOpen && (
                <div className="lang-dropdown" role="menu" aria-label={t(lang, 'lang.label')}>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={lang === 'de'}
                    className={`lang-option${lang === 'de' ? ' active' : ''}`}
                    onClick={() => setAppLang('de')}
                  >
                    <img className="lang-flag" src="flags/de.svg" alt="" width={18} height={12} />
                    <span>{t(lang, 'lang.de')}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={lang === 'en'}
                    className={`lang-option${lang === 'en' ? ' active' : ''}`}
                    onClick={() => setAppLang('en')}
                  >
                    <img className="lang-flag" src="flags/gb.svg" alt="" width={18} height={12} />
                    <span>{t(lang, 'lang.en')}</span>
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              className={`version-btn${updateInfo?.status ? ` status-${updateInfo.status}` : ' status-not-available'}`}
              title={updateTitle()}
              onClick={onVersionClick}
              disabled={updateInfo?.status === 'downloading' || updateInfo?.status === 'checking'}
            >
              {updateInfo?.status === 'downloading' && (
                <span className="dl-bar" style={{ width: `${Math.min(100, Math.max(0, updateInfo.percent ?? 0))}%` }} />
              )}
              <span className="dl-label">{updateLabel()}</span>
            </button>
          </div>
          <div className="maker-credit">
            <button type="button" className="link-btn" onClick={() => setNotesOpen(true)}>{t(lang, 'notes.title')}</button>
            <span aria-hidden="true">·</span>
            <span>made by Stefan</span>
          </div>
        </div>
      </aside>

      <div className="content">
        <header className="top titlebar">
          <div className="win-controls no-drag">
            <button type="button" className="win-btn" title={t(lang, 'win.minimize')} aria-label={t(lang, 'win.minimize')} onClick={() => window.riftbound?.windowMinimize?.()}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M1 5h8" stroke="currentColor" strokeWidth="1.2" fill="none" /></svg>
            </button>
            <button type="button" className="win-btn" title={isFullScreen ? t(lang, 'win.windowed') : t(lang, 'win.fullscreen')} aria-label={isFullScreen ? t(lang, 'win.windowed') : t(lang, 'win.fullscreen')} onClick={toggleFullscreen}>
              {isFullScreen ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2.5 3.5h5v5h-5zM3.5 2.5h5v5" stroke="currentColor" strokeWidth="1.1" fill="none" /></svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><rect x="1.5" y="1.5" width="7" height="7" stroke="currentColor" strokeWidth="1.2" fill="none" /></svg>
              )}
            </button>
            <button type="button" className="win-btn win-close" title={t(lang, 'win.close')} aria-label={t(lang, 'win.close')} onClick={() => window.riftbound?.windowClose?.()}>
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2l6 6M8 2L2 8" stroke="currentColor" strokeWidth="1.2" fill="none" /></svg>
            </button>
          </div>
        </header>

      {/* key: a new tab starts at the top and fades in (.main animation). */}
      <main key={tab} onScroll={(e) => { if (tab === 'collection' && !inSets && e.target === e.currentTarget) setsAt.current = e.currentTarget.scrollTop }} className={`main${tab === 'stores' ? ' main-stores' : ''}${tab === 'collection' && binderView != null ? ' main-binder' : ''}`}>
        {tab === 'home' && catalog && (
          <HomeView
            lang={lang}
            profile={{ player, file: official, state: officialState, progress: officialProgress, onLink: linkPlayer, onRefresh: () => { if (player) void refreshOfficial(player, official) }, openLink }}
            legend={bannerLegend()}
            onBanner={() => setBannerOpen(true)}
            onSetup={() => setSetup('id')}
            value={collectionValue?.sum ?? null}
            points={pricePoints}
            weighted={weightedCollection}
            collection={collection}
            byId={byId}
            decks={inListOrder(decks, deckGroups).flatMap((d) => deckInfos.get(d.id) ?? [])}
            next={player && (
              <NextEvents
                lang={lang}
                player={player}
                home={storeHome}
                file={myEvents}
                state={myEventsState}
                onSetup={() => setSetup('place')}
                onRefresh={() => void refreshMyEvents(true)}
                onOpen={setEventOpen}
                onSheet={sheetForEvent}
              />
            )}
            onOpenCard={openCardLightbox}
            onOpenDeck={openDeck}
            onGo={goFromHome}
          />
        )}

        {tab === 'collection' && binderView == null && !wishOpen && !valueOpen && (
          <>
            <div className="toolbar">
              <div className="grow">
                <h2 className="section-title">{t(lang, 'collection.title')}</h2>
                <p className="help" style={{ margin: 0 }}>{t(lang, 'collection.sum', { owned: setProgress.reduce((n, s) => n + s.owned, 0), total: setProgress.reduce((n, s) => n + s.total, 0) })}</p>
              </div>
              <button
                type="button"
                className={`chip ${hideNexusNight ? 'active' : ''}`}
                onClick={() => {
                  setHideNexusNight((v) => {
                    const next = !v
                    saveFlag(HIDE_NN_KEY, next)
                    return next
                  })
                }}
              >
                <Icon name="eye-off" />{t(lang, 'collection.hideNexusNight')}
              </button>
              <button type="button" className="btn" onClick={() => setQuickOpen((v) => !v)}>
                <Icon name="zap" />{t(lang, 'collection.quickImport')}
              </button>
              <button type="button" className="btn" onClick={() => { setWishOpen(true); setQ(''); setSetFilter('') }}>
                <Icon name="heart" />{t(lang, 'wish.title')}
              </button>
              <button type="button" className="btn" onClick={() => openValue()}>
                <Icon name="trending-up" />{t(lang, 'value.open')}
              </button>
            </div>
            {quickOpen && (
              <div className="quick-import">
                <span className="quick-import-label">{t(lang, 'collection.quickImport')}</span>
                <button type="button" className={`chip ${quickMode === 'codes' ? 'active' : ''}`} onClick={() => setQuickMode('codes')}>{t(lang, 'collection.quickCodes')}</button>
                <button type="button" className={`chip ${quickMode === 'list' ? 'active' : ''}`} onClick={() => setQuickMode('list')}>{t(lang, 'collection.quickList')}</button>
                <textarea
                  className="field"
                  rows={2}
                  value={bulkText}
                  onChange={(e) => setBulkText(e.target.value)}
                  placeholder={t(lang, quickMode === 'codes' ? 'collection.quickPhCodes' : 'collection.quickPhList')}
                />
                <button className="btn primary small" disabled={!bulkText.trim()} onClick={runQuickImport}><Icon name="download" />{t(lang, 'decks.importBtn')}</button>
                <button type="button" className="btn small" onClick={() => setQuickOpen(false)}><Icon name="x" />{t(lang, 'decks.exportClose')}</button>
                {bulkReport && <p className="help">{bulkReport}</p>}
              </div>
            )}
            {newWishHits.length > 0 && (
              <div className="deck-notice alert-notice" role="status">
                <span><Icon name="bell" /> {t(lang, newWishHits.length === 1 ? 'alert.bannerOne' : 'alert.bannerMany', { n: newWishHits.length })}</span>
                <button type="button" className="btn small" onClick={() => { setWishOpen(true); setQ(''); setSetFilter('') }}>{t(lang, 'alert.show')}</button>
              </div>
            )}
            {invest.copies > 0 && (
              <button type="button" className="invest-strip" onClick={() => openValue()} title={t(lang, 'value.open')}>
                <Icon name="tag" />
                <span>{t(lang, 'invest.strip', { n: invest.copies, paid: fmtEur(lang, invest.paid) ?? '', worth: fmtEur(lang, invest.worth) ?? '' })}</span>
                <b className={invest.worth - invest.paid >= 0 ? 'value-up' : 'value-down'}>{fmtSignedEur(lang, invest.worth - invest.paid)}</b>
              </button>
            )}
            <SetShelf lang={lang} sets={setProgress} rarities={rarityBySet} cards={cards} onOpen={openBinder} />
          </>
        )}

        {tab === 'collection' && binderView == null && !wishOpen && valueOpen && (
          <ValueHistory
            lang={lang}
            points={pricePoints}
            collection={collection}
            byId={byId}
            invest={invest}
            weighted={weightedCollection}
            start={valueOpen}
            onBack={() => setValueOpen(null)}
            onOpenCard={openCardLightbox}
          />
        )}

        {tab === 'collection' && binderView == null && wishOpen && (() => {
          const ids = Object.keys(wish)
          const total = ids.reduce((s, id) => s + ownedLineEur(wish[id], priceBook?.cards[id]), 0)
          const query = q.trim().toLowerCase()
          const pick = cards.filter((c) => !isPlainRune(c) && (!setFilter || c.set === setFilter) && matchesSharedFilters(c, query)).slice(0, 120)
          return (
            <div className={`split deck-split${poolHidden ? ' pool-hidden' : ''}`}>
              <section className="panel col-fill" data-remove-src="wish">
                <div className="toolbar">
                  <button className="btn" onClick={() => setWishOpen(false)}><Icon name="arrow-left" />{t(lang, 'collection.back')}</button>
                  <h2 style={{ margin: 0 }}>{t(lang, 'wish.title')}</h2>
                  <span className="deck-list-count">{ids.length} {cardWord(lang, ids.length)}</span>
                  <span style={{ flex: 1 }} />
                  <span className="deck-list-count">{t(lang, 'wish.total', { eur: fmtEur(lang, total) ?? '' })}</span>
                  {wishHits.size > 0 && <span className="deck-list-count alert-count"><Icon name="bell" /> {t(lang, 'alert.count', { n: wishHits.size })}</span>}
                  <button type="button" className="btn" disabled={ids.length === 0} onClick={openWantsExport}><Icon name="external-link" />{t(lang, 'cm.wantsBtn')}</button>
                  {poolToggle()}
                </div>
                <div {...cartDrop('wish', (id) => byId.has(id), (id) => bumpWish(id, 'qty', 1))}>
                  {ids.length === 0 && <div className="empty">{t(lang, 'wish.empty')}</div>}
                  <div className="grid">
                    {ids.map((id) => {
                      const c = byId.get(id)
                      if (!c) return null
                      return (
                        <CardTile
                          key={id}
                          c={c}
                          o={wish[id]}
                          lang={lang}
                          priceEntry={priceBook?.cards[id]}
                          variant="catalog"
                          errata={!!errataFor(c)}
                          onOpen={openCardLightbox}
                          onBump={bumpWish}
                          dragProps={removeDragProps('wish', () => bumpWish(id, wish[id]?.qty ? 'qty' : 'foil', -1))}
                        >
                          <div className={`wish-alert${wishHits.has(id) ? ' hit' : ''}`}>
                            <span className="wish-alert-label"><Icon name="bell" size={13} />{t(lang, 'alert.below')}</span>
                            <MoneyInput lang={lang} value={wishTargets[id] ?? null} label={t(lang, 'alert.target')} placeholder={t(lang, 'alert.targetPh')} onChange={(v) => setWishTarget(id, v)} />
                          </div>
                          {wishHits.has(id) && (
                            <div className="wish-alert-hit">{t(lang, 'alert.hit', { eur: fmtEur(lang, wishHits.get(id)) ?? '' })}</div>
                          )}
                          <div className="wish-actions">
                            <button type="button" className="btn small positive" onClick={() => gotWish(id)}><Icon name="check" />{t(lang, 'wish.got')}</button>
                            <button
                              type="button"
                              className="btn icon small danger deck-trash"
                              title={t(lang, 'borrowed.removeCard')}
                              aria-label={t(lang, 'borrowed.removeCard')}
                              onClick={() => setDeckConfirm({ kind: 'wish', id, name: displayCardName(c) })}
                            ><Icon name="trash" size={14} /></button>
                          </div>
                        </CardTile>
                      )
                    })}
                  </div>
                </div>
              </section>
              <section className="panel col-fill">
                <div className="toolbar">
                  <SearchInput wrapClassName="grow" lang={lang} placeholder={t(lang, 'decks.search')} value={q} onChange={setQ} />
                  <select className="select" style={{ maxWidth: 160 }} value={setFilter} onChange={(e) => setSetFilter(e.target.value)}>
                    <option value="">{t(lang, 'catalog.allSets')}</option>
                    {Object.entries(sets).map(([sid, name]) => (
                      <option key={sid} value={sid}>{name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="btn icon ghost"
                    title={t(lang, 'pool.hide')}
                    aria-label={t(lang, 'pool.hide')}
                    onClick={() => { localStorage.setItem('rb.poolHidden', '1'); setPoolHidden(true) }}
                  ><Icon name="x" /></button>
                </div>
                <div className="toolbar">
                  <RarityMenu
                    lang={lang}
                    open={rarityMenuOpen}
                    setOpen={setRarityMenuOpen}
                    signed={raritySigned}
                    setSigned={setRaritySigned}
                    over={rarityOver}
                    setOver={setRarityOver}
                    promo={rarityPromo}
                    setPromo={setRarityPromo}
                    ultimate={rarityUltimate}
                    setUltimate={setRarityUltimate}
                    rarities={rarityPick}
                    setRarities={setRarityPick}
                    menuRef={rarityMenuRef}
                  />
                  <AbilityMenu lang={lang} open={abilityMenuOpen} setOpen={setAbilityMenuOpen} value={abilityFilter} onChange={setAbilityFilter} menuRef={abilityMenuRef} />
                  <DomainFilterRow value={domainFilter} onChange={setDomainFilter} lang={lang} />
                </div>
                <div className="list">
                  {pick.map((c) => pickerCard(c, {
                    owns: ownedQty(collection[c.id]),
                    draggable: true,
                    add: { onClick: () => bumpWish(c.id, 'qty', 1) },
                  }))}
                </div>
              </section>
            </div>
          )
        })()}

        {tab === 'collection' && binderView != null && (
          <div className="binder-view">
            <div className="binder-head">
              <button type="button" className="btn icon" title={t(lang, 'collection.back')} aria-label={t(lang, 'collection.back')} onClick={() => { setBinderView(null); setBinderRarity(null) }}><Icon name="arrow-left" /></button>
              <SetEmblem setId={binderView} />
              {activeBinderProgress && <SetRings s={activeBinderProgress} />}
              <div className="binder-head-text">
                <h2>{sets[binderView] || binderView}<small>{binderView}</small></h2>
                {activeBinderProgress && <p><SetCounts lang={lang} s={activeBinderProgress} /><span>{setRest(lang, activeBinderProgress)}</span></p>}
              </div>
              <SearchInput
                wrapClassName="binder-search"
                lang={lang}
                placeholder={t(lang, 'collection.search')}
                value={q}
                onChange={setQ}
              />
            </div>
            <div className="toolbar filter-bar">
              {(rarityBySet[binderView] || []).map((row) => {
                const pct = row.total ? Math.round((row.owned / row.total) * 100) : 0
                const active = binderRarity === row.rarity
                return (
                  <button
                    key={row.rarity}
                    type="button"
                    aria-pressed={active}
                    title={active ? t(lang, 'collection.clearFilter') : t(lang, 'collection.filterRarity', { rarity: row.rarity })}
                    className={`rarity-chip ${raritySlug(row.rarity)}${active ? ' active' : ''}`}
                    onClick={() => setBinderRarity((cur) => (cur === row.rarity ? null : row.rarity))}
                  >
                    <span className="rarity-label">{row.rarity}</span>
                    <span className="rarity-count">{row.owned}/{row.total}</span>
                    <span className="rarity-track"><span style={{ width: `${pct}%` }} /></span>
                  </button>
                )
              })}
              {(rarityBySet[binderView] || []).length > 0 && <span className="toolbar-sep" aria-hidden="true" />}
              <button
                type="button"
                className={`chip ${binderOwnedOnly ? 'active' : ''}`}
                onClick={() => { setBinderOwnedOnly((v) => !v); if (!binderOwnedOnly) { setBinderMissing(false); setBinderMissingFoil(false) } }}
              >
                <Icon name="check" />{t(lang, 'collection.ownedOnly')}
              </button>
              <button
                type="button"
                className={`chip ${binderMissing ? 'active' : ''}`}
                onClick={() => { setBinderMissing((v) => !v); if (!binderMissing) { setBinderOwnedOnly(false); setBinderMissingFoil(false) } }}
              >
                <Icon name="card-missing" />{t(lang, 'collection.missing')}
              </button>
              <button
                type="button"
                className={`chip ${binderMissingFoil ? 'active' : ''}`}
                onClick={() => { setBinderMissingFoil((v) => !v); if (!binderMissingFoil) { setBinderOwnedOnly(false); setBinderMissing(false) } }}
              >
                <Icon name="card-missing" />{t(lang, 'collection.missingFoil')}
              </button>
              <button type="button" className="btn" onClick={openMissingExport} title={t(lang, 'missing.btnTitle')}>
                <Icon name="external-link" />{t(lang, binderMissingFoil ? 'missing.btnFoil' : 'missing.btn')}
              </button>
              <RarityMenu
                lang={lang}
                open={rarityMenuOpen}
                setOpen={setRarityMenuOpen}
                signed={raritySigned}
                setSigned={setRaritySigned}
                over={rarityOver}
                setOver={setRarityOver}
                promo={rarityPromo}
                setPromo={setRarityPromo}
                ultimate={rarityUltimate}
                setUltimate={setRarityUltimate}
                rarities={rarityPick}
                setRarities={setRarityPick}
                menuRef={rarityMenuRef}
              />
              <AbilityMenu lang={lang} open={abilityMenuOpen} setOpen={setAbilityMenuOpen} value={abilityFilter} onChange={setAbilityFilter} menuRef={abilityMenuRef} />
              <DomainFilterRow value={domainFilter} onChange={setDomainFilter} lang={lang} />
              <CostFilterRow value={costFilter} onChange={setCostFilter} lang={lang} />
            </div>

            <div className="binder-scroll">
            {binderCards.length === 0 && (
              <div className="empty">
                {t(lang, 'collection.emptyFilter')}
              </div>
            )}

            <div className="grid">
              {binderCards.map((c) => {
                const o = collection[c.id] || NONE
                return (
                  <CardTile
                    key={c.id}
                    c={c}
                    o={o}
                    lang={lang}
                    priceEntry={priceBook?.cards[c.id]}
                    variant="binder"
                    errata={!!errataFor(c)}
                    inDecks={decksByCard.get(c.id)}
                    onOpenDeck={openTileDeck}
                    onOpen={openTile}
                    onBump={bumpTile}
                  />
                )
              })}
            </div>
            </div>
          </div>
        )}

        {tab === 'catalog' && (
          <>
            <div className="toolbar">
              <SearchInput
                wrapClassName="grow"
                lang={lang}
                placeholder={t(lang, 'collection.search')}
                value={q}
                onChange={setQ}
              />
              <select className="select" style={{ maxWidth: 180 }} value={setFilter} onChange={(e) => setSetFilter(e.target.value)}>
                <option value="">{t(lang, 'catalog.allSets')}</option>
                {Object.entries(sets).map(([id, name]) => (
                  <option key={id} value={id}>{id} - {name}</option>
                ))}
              </select>
              <select className="select" style={{ maxWidth: 150 }} value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
                <option value="">{t(lang, 'catalog.allTypes')}</option>
                {allTypes.map((ty) => (
                  <option key={ty} value={ty}>{ty}</option>
                ))}
              </select>
              <select className="select" style={{ maxWidth: 190 }} aria-label={t(lang, 'owned.sort')} value={ownedSort} onChange={(e) => setOwnedSort(e.target.value as typeof ownedSort)}>
                <option value="set">{t(lang, 'owned.sortSet')}</option>
                <option value="price-desc">{t(lang, 'owned.sortPriceDesc')}</option>
                <option value="price-asc">{t(lang, 'owned.sortPriceAsc')}</option>
              </select>
              <button type="button" className="btn" title={t(lang, 'buy.hint')} onClick={() => openBuyAsk([])}>
                <Icon name="card-plus" />{t(lang, 'buy.open')}
              </button>
            </div>
            <div className="toolbar filter-bar">
              <RarityMenu
                lang={lang}
                open={rarityMenuOpen}
                setOpen={setRarityMenuOpen}
                signed={raritySigned}
                setSigned={setRaritySigned}
                over={rarityOver}
                setOver={setRarityOver}
                promo={rarityPromo}
                setPromo={setRarityPromo}
                ultimate={rarityUltimate}
                setUltimate={setRarityUltimate}
                rarities={rarityPick}
                setRarities={setRarityPick}
                menuRef={rarityMenuRef}
              />
              <AbilityMenu lang={lang} open={abilityMenuOpen} setOpen={setAbilityMenuOpen} value={abilityFilter} onChange={setAbilityFilter} menuRef={abilityMenuRef} />
              <button type="button" className={`chip ${ownedOnly ? 'active' : ''}`} aria-pressed={ownedOnly} onClick={() => setOwnedOnly((v) => !v)}>
                <Icon name="check" />{t(lang, 'catalog.ownedOnly')}
              </button>
              <button type="button" className={`chip ${ownedBorrowedOnly ? 'active' : ''}`} aria-pressed={ownedBorrowedOnly} onClick={() => setOwnedBorrowedOnly((v) => !v)}>
                <Icon name="lend" />{t(lang, 'owned.borrowedOnly')}
              </button>
              <button type="button" className={`chip ${ownedNotInDeck ? 'active' : ''}`} aria-pressed={ownedNotInDeck} title={t(lang, 'owned.notInDeckHint')} onClick={() => setOwnedNotInDeck((v) => !v)}>
                <Icon name="deck" />{t(lang, 'owned.notInDeck')}
              </button>
              <DomainFilterRow value={domainFilter} onChange={setDomainFilter} lang={lang} />
              <CostFilterRow value={costFilter} onChange={setCostFilter} lang={lang} />
            </div>

            {catalogCards.length === 0 && <div className="empty">{t(lang, ownedOnly && !totals.unique ? 'collection.emptyNone' : 'collection.emptyFilter')}</div>}
            <div className="grid">{catalogAll ? catalogGrid : catalogGrid.slice(0, 36)}</div>
          </>
        )}

        {tab === 'sales' && (
          <div className="stores-view-switch" role="tablist">
            {(['cart', 'sold', 'review'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={salesView === v}
                className={`chip${salesView === v ? ' active' : ''}`}
                onClick={() => setSalesView(v)}
              >
                <Icon name={v === 'cart' ? 'card-coin' : v === 'sold' ? 'sold' : 'tag'} />
                {t(lang, v === 'cart' ? 'sales.viewCart' : v === 'sold' ? 'sold.history' : 'sales.viewReview')}
                {v === 'review' && reviewStack.length > 0 && <span className="review-badge">{reviewStack.length}</span>}
              </button>
            ))}
          </div>
        )}

        {tab === 'sales' && salesView === 'review' && (
          <div className="review">
            {reviewStack.length + reviewDone > 0 && <div className="panel review-head">
              <div className="review-count">
                <b>{reviewStack.length}</b>
                <span>{t(lang, 'review.cardsLeft')}</span>
              </div>
              <div className="grow">
                <div>{t(lang, 'review.left', { copies: reviewStack.reduce((s, r) => s + r.n, 0), min: fmtEur(lang, REVIEW_MIN_EUR) ?? '' })}</div>
                <div className="review-progress" aria-hidden="true">
                  <span style={{ width: `${reviewDone + reviewStack.length ? (100 * reviewDone) / (reviewDone + reviewStack.length) : 100}%` }} />
                </div>
                <small className="muted">
                  {t(lang, 'review.done', { n: reviewDone })}
                  {reviewSkipped.length > 0 && (
                    <> · <button type="button" className="link-btn" onClick={() => setReviewSkipped([])}>{t(lang, 'review.showSkipped', { n: reviewSkipped.length })}</button></>
                  )}
                </small>
              </div>
              <div className="review-pack">
                <span className="qty-label">{t(lang, 'review.packLabel')}</span>
                <div className="copy-line">
                  <select
                    className="select copy-select"
                    aria-label={t(lang, 'copies.packKind')}
                    value={reviewPack.kind}
                    onChange={(e) => setReviewPack((p) => ({ ...p, kind: e.target.value as PackSource['kind'] }))}
                  >
                    {PACK_KINDS.map((k) => <option key={k} value={k}>{t(lang, `copies.pack.${k}`)}</option>)}
                  </select>
                  <MoneyInput lang={lang} value={reviewPack.eur} label={t(lang, 'copies.packPrice')} placeholder={t(lang, 'copies.packPh')} onChange={(eur) => setReviewPack((p) => ({ ...p, eur }))} />
                </div>
              </div>
            </div>}
            {reviewCard ? (
              <div className="panel review-card">
                <button
                  type="button"
                  className="review-art"
                  style={{ backgroundImage: layeredArtBackground(reviewCard) }}
                  title={t(lang, 'card.enlarge')}
                  aria-label={t(lang, 'card.enlarge')}
                  onClick={() => openCardLightbox(reviewCard)}
                />
                <div className="review-info">
                  <h2>{displayName(reviewCard)}</h2>
                  <div className="card-tags">
                    <SetBadge c={reviewCard} />
                    {(decksByCard.get(reviewCard.id) || []).map((u) => (
                      <button key={u.id} type="button" className="ban-badge other-deck-badge" title={t(lang, 'collection.openDeck', { deck: u.name })} onClick={() => openDeck(u.id)}>
                        {t(lang, 'decks.inPill', { deck: u.name, n: u.qty })}
                      </button>
                    ))}
                  </div>
                  <div className="sub">{reviewCard.code}</div>
                  <PriceBits entry={priceBook?.cards[reviewCard.id]} lang={lang} foilOnly={isFoilOnly(reviewCard)} />
                  <CopyEditor
                    lang={lang}
                    owned={collection[reviewCard.id]}
                    lots={copies[reviewCard.id] || []}
                    foilOnly={isFoilOnly(reviewCard)}
                    price={priceBook?.cards[reviewCard.id]}
                    defaultPack={reviewPack}
                    onChange={(lots) => { setReviewId(reviewCard.id); setCardLots(reviewCard.id, lots) }}
                  />
                  <div className="review-actions">
                    <span className={reviewLeft > 0 ? 'muted' : 'value-up'}>
                      {reviewLeft > 0 ? t(lang, 'review.openHere', { n: reviewLeft }) : t(lang, 'review.cardDone')}
                    </span>
                    <button type="button" className={`btn${reviewLeft > 0 ? '' : ' primary'}`} onClick={reviewNext} title={t(lang, 'review.keyHint')}>
                      {t(lang, reviewLeft > 0 ? 'review.skip' : 'review.next')}<Icon name="chevron-right" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="panel empty">{t(lang, reviewStack.length ? 'review.allSkipped' : 'review.empty', { min: fmtEur(lang, REVIEW_MIN_EUR) ?? '' })}</div>
            )}
          </div>
        )}

        {tab === 'sales' && salesView === 'cart' && (
          <div className={`split deck-split sale-split${poolHidden ? ' pool-hidden' : ''}`}>
            <section className="panel col-fill" data-remove-src="sale">
              <div className="toolbar">
                <h2 style={{ margin: 0 }}>{t(lang, 'sales.viewCart')}</h2>
                {Object.keys(saleList).length > 0 && (
                  <span className="deck-list-count">{t(lang, 'wish.total', { eur: fmtEur(lang, Object.entries(saleList).reduce((sum, [id, n]) => sum + (byId.has(id) ? saleLineEur(id, n) : 0), 0)) ?? '' })}</span>
                )}
                <span style={{ flex: 1 }} />
                {saleSelected.length > 0 && (
                  <button
                    className="btn primary"
                    onClick={() => openSoldAsk(saleSelected.map((id) => ({ id, n: saleList[id], price: saleAsks[id] ?? null })), 'cart')}
                  >
                    <Icon name="sold" />{t(lang, 'sales.markSelectedSold', { n: saleSelected.length })}
                  </button>
                )}
                {Object.keys(saleList).length > 0 && (
                  <button type="button" className="btn" title={t(lang, 'sales.exportHint')} onClick={openSellExport}><Icon name="file-down" />{t(lang, 'cm.sellBtn')}</button>
                )}
                {poolToggle()}
              </div>
              <p className="help">{t(lang, 'sales.intro')}</p>
              {saleReport && <p className="help" role="status">{saleReport}</p>}
              <div {...cartDrop('sale', (id) => ownedQty(collection[id]) > 0 && saleRemaining(id) > 0, (id) => addToSale(id, 1))}>
                {Object.keys(saleList).length === 0 && (
                  <div className="empty">{t(lang, 'sales.emptyCart')}</div>
                )}
                <div className="sale-rows">
                  {Object.entries(saleList).map(([id, qty]) => {
                    const c = byId.get(id)
                    if (!c) return null
                    const have = ownedQty(collection[id])
                    const selected = saleSel.includes(id)
                    const foils = isFoilOnly(c) ? 0 : saleSplit(collection[id], qty).foil
                    const market = ownedLineEur(saleSplit(collection[id], qty), priceBook?.cards[id]) / qty
                    // Copies without a lot, or bought without a price: the sale would book them without cost.
                    const noDetails = copyGroups(copies[id], collection[id], isFoilOnly(c)).some((g) => !g.lot || (lotSource(g.lot) === 'bought' && g.buy == null))
                    return (
                      <div
                        key={id}
                        className={`list-item sale-row${selected ? ' sale-selected' : ''}`}
                        onClick={(e) => { if (!isControlClick(e)) openCardLightbox(c) }}
                        {...removeDragProps('sale', () => bumpSale(id, -1))}
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          aria-label={`${t(lang, 'sales.select')}: ${displayName(c)}`}
                          title={t(lang, 'sales.selectHint')}
                          onChange={() => setSaleSel((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))}
                        />
                        <span {...peek(c)}>
                          <DeckThumb cardId={id} src={c.image} onOpen={() => openCardLightbox(c)} openTitle={t(lang, 'card.enlarge')} />
                        </span>
                        <div className="grow">
                          <button
                            type="button"
                            className="name name-link"
                            title={t(lang, 'price.openCm')}
                            disabled={!priceBook?.cards[id]?.cmUrl}
                            onClick={() => openCm(priceBook?.cards[id], lang)}
                          >{displayName(c)}</button>
                          <div className="card-tags">
                            <SetBadge c={c} />
                            {noDetails && (
                              <button type="button" className="ban-badge no-details-badge" title={t(lang, 'sales.noDetailsHint')} onClick={() => openCardLightbox(c)}>
                                <Icon name="tag" size={11} />{t(lang, 'sales.noDetails')}
                              </button>
                            )}
                          </div>
                          <div className="sub">{c.code}{foils > 0 ? ` · ${foils}× ${t(lang, 'qty.foil')}` : ''}{market > 0 ? ` · Cardmarket\u00a0${fmtEur(lang, market)}` : ''}</div>
                        </div>
                        <div className="sale-controls">
                          <div className="sale-field">
                            <span className="qty-label">{t(lang, 'copies.count')}</span>
                            <span className="sale-qty">
                              <span className="qty">
                                <button type="button" aria-label={t(lang, 'sold.less')} disabled={qty <= 1} onClick={() => bumpSale(id, -1)}>−</button>
                                <Count n={qty} />
                                <button type="button" aria-label={t(lang, 'sold.more')} disabled={qty >= have} onClick={() => bumpSale(id, 1)}>+</button>
                              </span>
                              <small className="muted">{t(lang, 'sales.of', { n: have })}</small>
                            </span>
                          </div>
                          <div className="sale-field">
                            <span className="qty-label">{t(lang, 'sales.listedFor')}</span>
                            <MoneyInput
                              lang={lang}
                              value={saleAsks[id] ?? null}
                              label={t(lang, 'sales.listedForHint')}
                              placeholder={market > 0 ? fmtEur(lang, market)?.replace(/[^\d.,]/g, '') : undefined}
                              onChange={(v) => setSaleAsks((p) => {
                                const n = { ...p }
                                if (v == null) delete n[id]
                                else n[id] = v
                                return n
                              })}
                            />
                          </div>
                          <div className="sale-field sale-sum">
                            <span className="qty-label">{t(lang, 'sales.sum')}</span>
                            <b>{fmtEur(lang, saleLineEur(id, qty))}</b>
                          </div>
                          <button type="button" className="btn small positive sale-sold" title={t(lang, 'sales.markSold')} onClick={() => openSoldAsk([{ id, n: qty, price: saleAsks[id] ?? null }], 'cart')}>
                            <Icon name="sold" />{t(lang, 'sold.history')}
                          </button>
                        </div>
                        <button type="button" className="sold-del" title={t(lang, 'sales.remove')} aria-label={t(lang, 'sales.remove')} onClick={() => bumpSale(id, -qty)}>
                          <Icon name="x" size={14} />
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            </section>
            <section className="panel col-fill">
              <h2>{t(lang, 'sales.addTitle')}</h2>
              <div className="toolbar" style={{ marginBottom: 10 }}>
                <SearchInput
                  lang={lang}
                  wrapClassName="grow"
                  placeholder={t(lang, 'sales.search')}
                  value={saleQ}
                  onChange={setSaleQ}
                />
                <button type="button" className={`chip ${saleOwnedOnly ? 'active' : ''}`} aria-pressed={saleOwnedOnly} onClick={() => setSaleOwnedOnly((v) => !v)}>
                  {t(lang, 'catalog.ownedOnly')}
                </button>
                <select
                  className="select"
                  aria-label={t(lang, 'owned.sort')}
                  value={saleSort}
                  onChange={(e) => setSaleSort(e.target.value as typeof saleSort)}
                >
                  <option value="default">{t(lang, 'sales.sortDefault')}</option>
                  <option value="new">{t(lang, 'sales.sortNew')}</option>
                  <option value="price-asc">{t(lang, 'sales.sortPriceAsc')}</option>
                  <option value="price-desc">{t(lang, 'sales.sortPriceDesc')}</option>
                </select>
              </div>
              <div className="list">
                {saleHits.map((c) => {
                  const have = ownedQty(collection[c.id])
                  const room = saleRemaining(c.id)
                  return pickerCard(c, {
                    owns: have,
                    draggable: room > 0,
                    note: room < have ? t(lang, 'sales.inCart', { n: have - room }) : undefined,
                    coll: true,
                    add: { onClick: () => addToSale(c.id, 1), disabled: room <= 0, label: t(lang, 'sales.toCart') },
                    extra: (
                      <button
                        type="button"
                        className="btn small"
                        title={t(lang, 'sold.logOne')}
                        onClick={() => openSoldAsk([{ id: c.id, n: 1, price: saleAsks[c.id] ?? null }], 'manual')}
                      ><Icon name="sold" />{t(lang, 'sold.history')}</button>
                    ),
                  })
                })}
                {saleHits.length === 0 && (
                  <div className="empty">
                    {ownedCards.length === 0 && saleOwnedOnly ? t(lang, 'sales.noOwned') : t(lang, 'sales.noHits', { q: saleQ.trim() })}
                    {saleOwnedOnly && <p><button type="button" className="btn small" onClick={() => setSaleOwnedOnly(false)}>{t(lang, 'sales.searchAll')}</button></p>}
                  </div>
                )}
              </div>
              <details className="sale-paste">
                <summary><Icon name="chevron-right" size={14} />{t(lang, 'sales.pasteTitle')}</summary>
                <div className="quick-import">
                  <textarea
                    className="field"
                    rows={2}
                    aria-label={t(lang, 'sales.pasteTitle')}
                    value={salePaste}
                    onChange={(e) => setSalePaste(e.target.value)}
                    placeholder={t(lang, 'sales.pastePh')}
                  />
                  <button className="btn primary small" disabled={!salePaste.trim()} onClick={applySalePaste}>
                    <Icon name="plus" />{t(lang, 'sales.toCart')}
                  </button>
                </div>
              </details>
            </section>
          </div>
        )}

        {tab === 'sales' && salesView === 'sold' && (
          <section className="panel">
            {(() => {
              const tot = soldTotals(soldLog)
              return (
                <div className="sold-summary">
                  <div className="deck-stat"><span>{t(lang, 'sold.revenue')}</span><b>{fmtEur(lang, tot.revenue)}</b></div>
                  <div className="deck-stat" title={t(lang, 'sold.feesHelp')}><span>{t(lang, 'sold.fees')}</span><b>{fmtSignedEur(lang, -(tot.fees + tot.postage))}</b></div>
                  <div className="deck-stat"><span>{t(lang, 'sold.paid')}</span><b>{fmtEur(lang, tot.paid)}</b></div>
                  <div className={`deck-stat ${tot.profit >= 0 ? 'sold-up' : 'sold-down'}`}>
                    <span>{t(lang, 'sold.profit')}</span>
                    <b>{fmtSignedEur(lang, tot.profit)}</b>
                    {tot.open > 0 && <small>{t(lang, 'sold.open', { n: tot.open })}</small>}
                  </div>
                </div>
              )
            })()}
            {soldUndo && (
              <p className="help sold-undo">
                {t(lang, 'sold.deleted', { name: soldUndo.name })}
                <button type="button" className="btn small" onClick={() => { setSoldLog((prev) => [soldUndo, ...prev]); setSoldUndo(null) }}>
                  <Icon name="undo" />{t(lang, 'sold.undo')}
                </button>
              </p>
            )}
            {soldLog.length === 0 ? (
              <p className="help">{t(lang, 'sold.empty')}</p>
            ) : (
              // One block per month: column heads once, with that month's totals.
              soldMonths.map(([month, entries]) => {
                const sum = soldTotals(entries)
                return (
                  <section key={month} className="sold-month" aria-label={month}>
                    <div className="sold-row sold-head">
                      <b className="sold-month-name">{new Date(`${month}-15T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { month: 'long', year: 'numeric' })}</b>
                      <span className="sold-num">{t(lang, 'sold.eur')}<b>{fmtEur(lang, sum.revenue)}</b></span>
                      <span className="sold-num sold-detail">{t(lang, 'sold.feesRow')}<b>{fmtSignedEur(lang, -(sum.fees + sum.postage))}</b></span>
                      <span className="sold-num sold-detail">{t(lang, 'sold.cost')}<b>{fmtEur(lang, sum.paid)}</b></span>
                      <span className={`sold-num ${sum.profit >= 0 ? 'sold-up' : 'sold-down'}`}>{t(lang, 'sold.profit')}<b>{fmtSignedEur(lang, sum.profit)}</b></span>
                      <span />
                    </div>
                    {entries.map((e) => {
                      const profit = entryProfit(e)
                      const card = e.cardId ? byId.get(e.cardId) : undefined
                      // Effect on the profit: commission and own postage take, the buyer's postage adds.
                      const costs = (e.shipIn || 0) - (e.fee || 0) - (e.ship || 0)
                      return (
                        <div key={e.id} className="sold-row">
                          <span className="sold-at">{new Date(`${e.at}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: '2-digit', month: '2-digit' })}</span>
                          {card ? <DeckThumb cardId={card.id} src={card.image} onOpen={() => openCardLightbox(card)} openTitle={t(lang, 'card.enlarge')} /> : <span />}
                          <span className="sold-name">
                            <b title={`${e.n}× ${e.name}`}>{e.n}× {e.name}</b>
                            <small>
                              {[e.foil ? t(lang, 'qty.foil') : t(lang, 'qty.normal'), e.pulled ? t(lang, 'sold.pulled') : e.gifted ? t(lang, 'sold.gifted') : '', e.ref?.startsWith('cm:') ? 'Cardmarket' : '', e.note ?? ''].filter(Boolean).join(' · ')}
                            </small>
                          </span>
                          <span className="sold-num">{fmtEur(lang, e.eur) ?? '—'}</span>
                          <span className="sold-num sold-detail">{costs ? fmtSignedEur(lang, costs) : '—'}</span>
                          <span className="sold-num sold-detail">{fmtEur(lang, e.cost) ?? '—'}</span>
                          <span className={`sold-num ${profit == null ? 'sold-open' : profit >= 0 ? 'sold-up' : 'sold-down'}`} title={profit == null ? t(lang, 'sold.openRow') : undefined}>
                            {profit == null ? '—' : fmtSignedEur(lang, profit)}
                          </span>
                          <button
                            type="button"
                            className="sold-del"
                            aria-label={t(lang, 'sold.delete')}
                            title={t(lang, 'sold.delete')}
                            onClick={() => { setSoldLog((prev) => prev.filter((x) => x.id !== e.id)); setSoldUndo(e) }}
                          ><Icon name="trash" size={15} /></button>
                        </div>
                      )
                    })}
                  </section>
                )
              })
            )}
          </section>
        )}

        {tab === 'decks' && (
          <div className={`split deck-split${poolHidden ? ' pool-hidden' : ''}`}>
            <section className="panel deck-list-panel" data-remove-src="deck">
              <div className="toolbar">
                <h2 style={{ margin: 0 }}>{t(lang, 'decks.title')}</h2>
                <span className="deck-list-count">{t(lang, 'decks.count', { n: decks.length })}</span>
                <span style={{ flex: 1 }} />
                {deckUndoOn && (
                  <button type="button" className="btn" onClick={restoreDecks}><Icon name="undo" />{t(lang, 'decks.restore')}</button>
                )}
                <button type="button" className="btn icon ghost wipe" disabled={decks.length === 0} title={t(lang, 'decks.deleteAll')} aria-label={t(lang, 'decks.deleteAll')} onClick={() => setDeckConfirm({ kind: 'all' })}>
                  <Icon name="trash" />
                </button>
                <button className="btn primary" onClick={newDeck}><Icon name="plus" />{t(lang, 'decks.new')}</button>
                {poolToggle()}
              </div>
              <div className="deck-accordion">
                {decks.length === 0 && <div className="empty">{t(lang, 'decks.empty')}</div>}
                {groupDecks(decks, deckGroups).map((s) => (
                  <section key={s.group?.id ?? 'none'} className="deck-group">
                    {deckGroups.length > 0 && (
                      <GroupHead
                        lang={lang}
                        group={s.group}
                        count={s.decks.length}
                        onToggle={() => { if (s.group && !deckDragged.current) toggleGroup(s.group) }}
                        onRename={(name) => setDeckGroups((prev) => prev.map((g) => (g.id === s.group?.id ? { ...g, name } : g)))}
                        onDelete={() => { if (s.group) { if (s.decks.length) setDeckConfirm({ kind: 'group', id: s.group.id, name: s.group.name }); else dropGroup(s.group.id) } }}
                        onGrab={(e) => { if (s.group) sortByHand(e, s.group.id, 'group') }}
                      />
                    )}
                    {!s.group?.closed && s.decks.map((d) => {
                      const expanded = d.id === activeDeckId
                      const sums = expanded ? deckPriceSums(d) : null
                      const under = expanded ? underOwnedLines(d) : []
                      const missCopies = under.reduce((acc, x) => acc + x.short, 0)
                      const info = deckInfos.get(d.id)
                      const legend = deckLegend(d)
                      return (
                        <div
                          key={d.id}
                          data-deck-id={d.id}
                          data-row={d.id}
                          className={`deck-acc-item${expanded ? ' expanded active' : ''}`}
                        >
                          <div
                            className="deck-acc-head"
                            role="button"
                            tabIndex={0}
                            aria-expanded={expanded}
                            onClick={() => {
                              if (deckDragged.current) return
                              if (expanded) setActiveDeckId(null)
                              else unfoldDeck(d.id)
                            }}
                            onKeyDown={(e) => {
                              if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                              e.preventDefault()
                              if (expanded) setActiveDeckId(null)
                              else unfoldDeck(d.id)
                            }}
                          >
                            {legend && <Ambient src={cardThumb(legend)} />}
                            {legend && !expanded && <LegendArt card={legend} seen={.2} />}
                            <Grip title={t(lang, 'decks.reorder')} onGrab={(e) => sortByHand(e, d.id, 'deck')} />
                            {expanded && legend?.image && <DeckThumb src={legend.image} lg />}
                            {expanded ? (
                              <div className="grow deck-hero">
                                <div className="deck-hero-title">
                                  <div className="deck-hero-names">
                                    <input
                                      className="deck-hero-name"
                                      value={d.name}
                                      onChange={(e) => updateDeck((deck) => ({ ...deck, name: e.target.value }))}
                                      onClick={(e) => e.stopPropagation()}
                                      aria-label={t(lang, 'decks.rename')}
                                    />
                                    <span className="deck-acc-count">{deckCount(d)} {cardWord(lang, deckCount(d))}</span>
                                    {groupButton(d, true)}
                                  </div>
                                  {/* File actions and delete sit up here, so the action row keeps the deck tools in one line. */}
                                  <div className="deck-hero-tools" onClick={(e) => e.stopPropagation()}>
                                    <div className="lang-menu" ref={exportMenuRef}>
                                      <button
                                        type="button"
                                        className="btn small ghost"
                                        aria-haspopup="menu"
                                        aria-expanded={exportMenuOpen}
                                        aria-label={t(lang, 'decks.export')}
                                        onClick={() => setExportMenuOpen((o) => !o)}
                                      >
                                        <Icon name={deckListCopied ? 'check' : 'upload'} /><span>{t(lang, deckListCopied ? 'decks.copied' : 'decks.export')}</span>
                                      </button>
                                      {exportMenuOpen && (
                                        <div className="lang-dropdown" role="menu" aria-label={t(lang, 'decks.export')} style={{ left: 'auto', right: 0, minWidth: 200, width: 'max-content' }}>
                                          <button
                                            type="button"
                                            role="menuitem"
                                            className="lang-option"
                                            disabled={!isDeckComplete(d.cards) || deckShotBusy}
                                            title={isDeckComplete(d.cards) ? undefined : t(lang, 'decks.wallpaperIncomplete')}
                                            onClick={() => {
                                              setExportMenuOpen(false)
                                              void openDeckShare(d)
                                            }}
                                          >
                                            <Icon name="image-down" size={15} />{deckShotBusy ? t(lang, 'decks.shareBusy') : t(lang, 'decks.wallpaper')}
                                          </button>
                                          <button type="button" role="menuitem" className="lang-option" onClick={() => void copyDeckList(formatDeckList(d))}>
                                            <Icon name="copy" size={15} />{t(lang, 'decks.copyList')}
                                          </button>
                                          <button type="button" role="menuitem" className="lang-option" onClick={() => { setExportMenuOpen(false); setSheetFor({ deckId: d.id }) }}>
                                            <Icon name="file-down" size={15} />{t(lang, 'sheet.open')}
                                          </button>
                                        </div>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      className="btn small ghost"
                                      aria-label={t(lang, 'decks.import')}
                                      onClick={() => {
                                        setDeckImportOpen((v) => !v)
                                        setDeckImportText('')
                                      }}
                                    >
                                      <Icon name="download" /><span>{t(lang, 'decks.import')}</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="btn small icon danger deck-trash"
                                      title={t(lang, 'decks.delete')}
                                      aria-label={t(lang, 'decks.delete')}
                                      onClick={() => setDeckConfirm({ kind: 'one', id: d.id, name: d.name })}
                                    >
                                      <Icon name="trash" size={16} />
                                    </button>
                                  </div>
                                  <span className="deck-acc-chevron" aria-hidden><Icon name="chevron-up" size={16} /></span>
                                </div>
                                {sums && (
                                  <div className="deck-hero-stats">
                                    <div className="deck-stat">
                                      <span>{t(lang, 'decks.totalLow')}</span>
                                      <b>{sums.priced > 0 ? fmtEur(lang, sums.deckLow) : '—'}</b>
                                      {sums.priced > 0 && sums.priced < deckCount(d) && <small>{t(lang, 'decks.partialPrice')}</small>}
                                    </div>
                                    {missCopies > 0 && (
                                      <button
                                        type="button"
                                        className="deck-stat deck-stat-warn"
                                        aria-expanded={missingExpanded}
                                        title={t(lang, missingExpanded ? 'decks.hideMissing' : 'decks.showMissing')}
                                        onClick={(e) => { e.stopPropagation(); setMissingExpanded((v) => !v) }}
                                      >
                                        <span>{t(lang, 'decks.missingCopies')}</span>
                                        <b>{sums.missingPriced > 0 ? fmtEur(lang, sums.missingLow) : '—'}</b>
                                        <small>
                                          {under.length} {cardWord(lang, under.length)} · {missCopies} {copyWord(lang, missCopies)}
                                          <Icon name={missingExpanded ? 'chevron-up' : 'chevron-down'} size={14} />
                                        </small>
                                      </button>
                                    )}
                                  </div>
                                )}
                                <div className="deck-hero-actions" onClick={(e) => e.stopPropagation()}>
                                  {isDeckComplete(d.cards) && (
                                    <button type="button" className="btn small" onClick={() => openHandTester(d)}>
                                      <Icon name="hand" />{t(lang, 'hand.open')}
                                    </button>
                                  )}
                                  {legend && (
                                    <button type="button" className="btn small" title={t(lang, 'decks.matchupTitle')} onClick={() => setMatchupDeckId(d.id)}>
                                      <Icon name="swords" />{t(lang, 'decks.matchup')}
                                    </button>
                                  )}
                                  {d.cards.some((c) => sectionOf(c) === 'main') && (
                                    <button type="button" className="btn small" title={t(lang, 'ds.openTitle')} onClick={() => setStatsDeckId(d.id)}>
                                      <Icon name="chart-column" />{t(lang, 'ds.open')}
                                    </button>
                                  )}
                                  {(deckVersions[d.id]?.length ?? 0) > 1 && (
                                    <button type="button" className="btn small" title={t(lang, 'hist.openTitle')} onClick={() => setHistoryDeckId(d.id)}>
                                      <Icon name="history" />{t(lang, 'hist.open')}
                                    </button>
                                  )}
                                </div>
                              </div>
                            ) : info && (
                              <>
                                <DeckLine lang={lang} deck={info} icon={(x) => (DOMAIN_ICON as Record<string, string>)[x]} />
                                <span className="deck-line-tools">
                                  {groupButton(d)}
                                  <button
                                    type="button"
                                    className="btn icon ghost wipe"
                                    title={t(lang, 'decks.delete')}
                                    aria-label={t(lang, 'decks.delete')}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setDeckConfirm({ kind: 'one', id: d.id, name: d.name })
                                    }}
                                  >
                                    <Icon name="trash" size={16} />
                                  </button>
                                </span>
                              </>
                            )}
                          </div>
                          {expanded && (
                            <div className="deck-acc-body">
                              {renderOpenDeck()}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </section>
                ))}
              </div>
              {groupMenu && (
                <GroupMenu
                  key={groupMenu}
                  lang={lang}
                  groups={deckGroups}
                  current={deckGroups.find((g) => g.id === decks.find((d) => d.id === groupMenu)?.group)?.id ?? null}
                  onPick={(id) => moveToGroup(groupMenu, id)}
                  onCreate={(name) => { const made = { id: uid(), name }; moveToGroup(groupMenu, made.id, made) }}
                  onClose={(outside) => { setGroupMenu(null); if (outside) swallowNextClick() }}
                />
              )}
            </section>

            <section className="panel col-fill">
              <h2>{t(lang, 'decks.cardsTitle', { section: SECTION_LABEL[activeSection] })}</h2>
              <div className="toolbar">
                <SearchInput wrapClassName="grow" lang={lang} placeholder={t(lang, 'decks.search')} value={q} onChange={setQ} />
                <label className="pill">
                  <input type="checkbox" checked={deckOwnedOnly} onChange={(e) => setDeckOwnedOnly(e.target.checked)} /> {t(lang, 'catalog.ownedOnly')}
                </label>
              </div>
              <div className="list" ref={deckPool} onScroll={(e) => { poolPlaces.current.top[activeSection] = e.currentTarget.scrollTop }}>
                {!activeDeck && <div className="empty">{t(lang, 'decks.pickFirst')}</div>}
                {activeDeck && sectionNeedsLegend(activeSection) && !hasLegend(activeDeck.cards) && (
                  <div className="empty deck-gate">{t(lang, 'decks.legendLocked')}</div>
                )}
                {activeDeck && !(sectionNeedsLegend(activeSection) && !hasLegend(activeDeck.cards)) && orElse(cards
                  .filter((c) => {
                    if (!cardFitsSection(c, activeSection)) return false
                    // Plain runes have their own counter per domain; the list offers every other rune
                    // (alt art and the Showcase Nexus Night runes, which the counters do not cover).
                    if (activeSection === 'rune' && isPlainRune(c)) return false
                    if (deckOwnedOnly && ownedQty(collection[c.id]) <= 0) return false
                    if (sectionNeedsLegend(activeSection)) {
                      const domains = getLegendDomains(activeDeck.cards, byId)
                      if (domains && !cardMatchesLegendDomains(c, domains)) return false
                    }
                    if (activeSection === 'legend') {
                      const required = requiredDomainsFromDeck(activeDeck.cards, byId)
                      if (!legendCoversRequiredDomains(c, required)) return false
                    }
                    return cardMatchesQuery(c, q)
                  })
                  .slice(0, 100)
                  .map((c) => {
                    const full = sectionCount(activeDeck.cards, activeSection) >= SECTION_CAPS[activeSection]
                    const locked = sectionNeedsLegend(activeSection) && !hasLegend(activeDeck.cards)
                    return pickerCard(c, {
                      // Same number as the deck rows: every print counts, borrowed-from copies count, lent copies do not.
                      owns: poolAvailable(c.id),
                      tags: otherDeckPills(c.id, activeDeck),
                      inDeck: activeDeck.cards.filter((dc) => dc.id === c.id).reduce((s, dc) => s + dc.qty, 0),
                      // Any section can be a drop target; each one checks its own cap and Legend rule on drop.
                      draggable: true,
                      add: {
                        onClick: () => addToDeck(c.id, activeSection),
                        disabled: full || locked,
                        title: locked ? t(lang, 'decks.legendLocked') : full ? t(lang, 'decks.limitReached', { cap: SECTION_CAPS[activeSection] }) : undefined,
                      },
                    })
                  }), <div className="empty">{q.trim() ? t(lang, 'decks.noHits', { q: q.trim(), section: SECTION_LABEL[activeSection] }) : t(lang, 'invest.none')}</div>)}
              </div>
            </section>
          </div>
        )}

        {tab === 'borrowed' && (
          <div className={`split deck-split${poolHidden ? ' pool-hidden' : ''}`}>
            <section className="panel deck-list-panel" data-remove-src="borrow">
              <div className="toolbar">
                <h2 style={{ margin: 0 }}>{t(lang, 'borrowed.title')}</h2>
                <span className="deck-list-count">{t(lang, borrowed.length === 1 ? 'borrowed.countOne' : 'borrowed.count', { n: borrowed.length })}</span>
                <span style={{ flex: 1 }} />
                {borrowUndoOn && (
                  <button type="button" className="btn" onClick={restoreBorrowed}><Icon name="undo" />{t(lang, 'decks.restore')}</button>
                )}
                <button type="button" className="btn icon ghost wipe" disabled={borrowed.length === 0} title={t(lang, 'borrowed.deleteAll')} aria-label={t(lang, 'borrowed.deleteAll')} onClick={() => setDeckConfirm({ kind: 'borrowAll' })}>
                  <Icon name="trash" />
                </button>
                <button
                  className="btn"
                  disabled={!activeBorrowed}
                  onClick={() => {
                    setBorrowImportOpen((v) => !v)
                    setBorrowImportText('')
                  }}
                ><Icon name="download" />{t(lang, 'borrowed.import')}</button>
                <button className="btn primary" onClick={newBorrowedGroup}><Icon name="plus" />{t(lang, 'borrowed.new')}</button>
                {poolToggle()}
              </div>
              <p className="help">{t(lang, 'borrowed.help')}</p>
              <div className="deck-accordion">
                {borrowed.length === 0 && <div className="empty">{t(lang, 'borrowed.empty')}</div>}
                {borrowed.map((g) => {
                  const expanded = g.id === activeBorrowedId
                  return (
                    <div key={g.id} data-row={g.id} className={`deck-acc-item${expanded ? ' expanded active' : ''}`}>
                      <div
                        className="deck-acc-head"
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          if (deckDragged.current) return
                          if (expanded) setActiveBorrowedId(null)
                          else setActiveBorrowedId(g.id)
                        }}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                          e.preventDefault()
                          if (expanded) setActiveBorrowedId(null)
                          else setActiveBorrowedId(g.id)
                        }}
                      >
                        <Grip title={t(lang, 'borrowed.reorder')} onGrab={(e) => sortByHand(e, g.id, 'borrow')} />
                        <div className="grow deck-acc-title">
                          {expanded ? (
                            <input
                              className="field deck-acc-name-input"
                              value={g.name}
                              onChange={(e) => updateBorrowed((group) => ({ ...group, name: e.target.value }))}
                              onClick={(e) => e.stopPropagation()}
                              aria-label={t(lang, 'borrowed.rename')}
                            />
                          ) : (
                            <span className="name">{g.name}</span>
                          )}
                          <span className="deck-acc-count">{t(lang, 'borrowed.cardCount', { n: groupCardCount(g) })}</span>
                          {!expanded && g.direction === 'from' && <span className="pill">{t(lang, 'borrowed.dirFrom')}</span>}
                        </div>
                        {!expanded && (
                          <button
                            type="button"
                            className="btn icon danger deck-trash"
                            title={t(lang, 'borrowed.delete')}
                            aria-label={t(lang, 'borrowed.delete')}
                            onClick={(e) => {
                              e.stopPropagation()
                              setDeckConfirm({ kind: 'borrow', id: g.id, name: g.name })
                            }}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        )}
                        <span className="deck-acc-chevron" aria-hidden><Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={16} /></span>
                      </div>
                      {expanded && (
                        <div className="deck-acc-body">
                          <div className="deck-acc-summary-row">
                            <div className="grow"><div className="stores-view-switch borrow-direction" role="tablist">
                              {([undefined, 'from'] as const).map((d) => (
                                <button
                                  key={d ?? 'lent'}
                                  type="button"
                                  role="tab"
                                  aria-selected={g.direction === d}
                                  className={`chip${g.direction === d ? ' active' : ''}`}
                                  onClick={() => updateBorrowed((group) => ({ ...group, direction: d }))}
                                >
                                  <Icon name={d ? 'arrow-down-left' : 'arrow-up-right'} />
                                  {t(lang, d ? 'borrowed.dirFrom' : 'borrowed.dirLent')}
                                </button>
                              ))}
                            </div></div>
                            <button
                              type="button"
                              className="btn"
                              disabled={g.cards.length === 0}
                              onClick={() => {
                                setDeckExportCopied(false)
                                setExportTitleKey('borrowed.exportTitle')
                                setDeckExportText(formatBorrowList(g.cards, byId, g.name, g.direction !== 'from'))
                              }}
                            ><Icon name="upload" />{t(lang, 'borrowed.export')}</button>
                            <button
                              type="button"
                              className="btn"
                              disabled={g.cards.length === 0}
                              title={t(lang, g.direction === 'from' ? 'borrowed.keepTitle' : 'borrowed.gaveTitle')}
                              onClick={() => setDeckConfirm({ kind: 'settle', id: g.id, what: t(lang, 'borrowed.allOf', { n: groupCardCount(g), name: g.name }), ids: g.cards.map((c) => c.id), from: g.direction === 'from' })}
                            ><Icon name={g.direction === 'from' ? 'check' : 'lend'} />{t(lang, g.direction === 'from' ? 'borrowed.keepAll' : 'borrowed.gaveAll')}</button>
                            <button
                              type="button"
                              className="btn icon danger deck-trash"
                              title={t(lang, 'borrowed.delete')}
                              aria-label={t(lang, 'borrowed.delete')}
                              onClick={(e) => {
                                e.stopPropagation()
                                setDeckConfirm({ kind: 'borrow', id: g.id, name: g.name })
                              }}
                            >
                              <Icon name="trash" size={16} />
                            </button>
                          </div>

                          {borrowImportOpen && (
                            <div className="deck-import-box">
                              <p className="help" style={{ margin: 0 }}>{t(lang, 'borrowed.importHint')}</p>
                              <textarea
                                className="field"
                                placeholder={"Champion:\n1 Rengar, Trophy Hunter\n\nCards:\n1 Darius, Trifarian\n2 Ferrous Forerunner\n\nBattlefields:\n1 Emperor's Dais"}
                                value={borrowImportText}
                                onChange={(e) => setBorrowImportText(e.target.value)}
                                rows={10}
                              />
                              <div className="toolbar" style={{ marginBottom: 0 }}>
                                <button
                                  className="btn primary"
                                  disabled={!borrowImportText.trim()}
                                  onClick={() => runBorrowImport(borrowImportText)}
                                ><Icon name="download" />{t(lang, 'borrowed.importBtn')}</button>
                              </div>
                            </div>
                          )}

                          {borrowNotice && (
                            <div className="deck-notice" role="status">
                              <span>{borrowNotice}</span>
                              <button type="button" className="btn small" onClick={() => setBorrowNotice(null)}><Icon name="check" />OK</button>
                            </div>
                          )}

                          <div
                            className={borrowDropClass()}
                            onDragOver={onBorrowDragOver}
                            onDragLeave={onBorrowDragLeave}
                            onDrop={onBorrowDrop}
                          >
                            {g.cards.length === 0 && (
                              <div className="empty">{t(lang, 'borrowed.emptyCards')}</div>
                            )}
                            {g.cards.map((bc) => {
                              const c = byId.get(bc.id)
                              const have = ownedQty(collection[bc.id])
                              const avail = availableForDecks(bc.id)
                              const room = remainingToLend(bc.id)
                              const img = c?.image
                              return (
                                <div
                                  key={bc.id}
                                  className="list-item deck-card-row"
                                  {...removeDragProps('borrow', () => bumpBorrowedCard(bc.id, -1))}
                                  {...peek(c)}
                                  onClick={(e) => { if (c && !isControlClick(e)) openCardLightbox(c) }}
                                >
                                  <DeckThumb cardId={c?.id} src={img} onOpen={c ? () => openCardLightbox(c) : undefined} openTitle={t(lang, 'card.enlarge')} zoomIcon />
                                  <div className="grow">
                                    <button
                                      type="button"
                                      className="name name-link"
                                      title={t(lang, 'price.openCm')}
                                      disabled={!priceBook?.cards[bc.id]?.cmUrl}
                                      onClick={() => openCm(priceBook?.cards[bc.id], lang)}
                                    >{c ? displayCardName(c) : bc.id}</button>
                                    <div className="sub">
                                      {c ? `${c.code} · ` : ''}{g.direction === 'from' ? t(lang, 'decks.owns', { have }) : t(lang, 'borrowed.ownedAvail', { have, avail })}
                                    </div>
                                  </div>
                                  <div className="qty" onClick={(e) => e.stopPropagation()}>
                                    <button type="button" onClick={() => bumpBorrowedCard(bc.id, -1)}>−</button>
                                    <Count n={bc.qty} />
                                    <button
                                      type="button"
                                      disabled={room <= 0}
                                      title={room <= 0 ? t(lang, 'borrowed.noAvail') : undefined}
                                      onClick={() => bumpBorrowedCard(bc.id, 1)}
                                    >+</button>
                                  </div>
                                  <button
                                    type="button"
                                    className="btn icon"
                                    title={t(lang, g.direction === 'from' ? 'borrowed.keepTitle' : 'borrowed.gaveTitle')}
                                    aria-label={t(lang, g.direction === 'from' ? 'borrowed.keepTitle' : 'borrowed.gaveTitle')}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      setDeckConfirm({ kind: 'settle', id: g.id, what: `${bc.qty}× ${c ? displayCardName(c) : bc.id}`, ids: [bc.id], from: g.direction === 'from' })
                                    }}
                                  >
                                    <Icon name={g.direction === 'from' ? 'check' : 'lend'} size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn icon danger deck-trash deck-card-trash"
                                    title={t(lang, 'borrowed.removeCard')}
                                    aria-label={t(lang, 'borrowed.removeCard')}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      removeBorrowedCard(bc.id)
                                    }}
                                  >
                                    <Icon name="trash" size={16} />
                                  </button>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </section>

            <section className="panel col-fill">
              <h2>{t(lang, activeBorrowed?.direction === 'from' ? 'borrowed.cardsTitleFrom' : 'borrowed.cardsTitle')}</h2>
              <div className="toolbar">
                <SearchInput
                  wrapClassName="grow"
                  lang={lang}
                  placeholder={t(lang, 'decks.search')}
                  value={q}
                  onChange={setQ}
                />
                <select
                  className="select"
                  style={{ maxWidth: 160 }}
                  value={setFilter}
                  onChange={(e) => setSetFilter(e.target.value)}
                >
                  <option value="">{t(lang, 'catalog.allSets')}</option>
                  {Object.entries(sets).map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="list">
                {!activeBorrowed && <div className="empty">{t(lang, 'borrowed.pickFirst')}</div>}
                {activeBorrowed && (() => {
                  const query = q.trim().toLowerCase()
                  const from = activeBorrowed.direction === 'from'
                  const owned = cards.filter((c) => {
                    if (isPlainRune(c)) return false
                    if (!from && ownedQty(collection[c.id]) <= 0) return false
                    if (remainingToLend(c.id) <= 0) return false
                    if (setFilter && c.set !== setFilter) return false
                    return cardMatchesQuery(c, query)
                  })
                  if (owned.length === 0) {
                    return <div className="empty">{t(lang, 'borrowed.noneOwned')}</div>
                  }
                  return owned.slice(0, 120).map((c) => {
                    const room = remainingToLend(c.id)
                    return pickerCard(c, {
                      owns: ownedQty(collection[c.id]),
                      draggable: !!activeBorrowed && room > 0,
                      note: from ? undefined : t(lang, 'borrowed.availShort', { n: room }),
                      add: {
                        onClick: () => bumpBorrowedCard(c.id, 1),
                        disabled: !activeBorrowed || room <= 0,
                        title: room <= 0 ? t(lang, 'borrowed.noAvail') : undefined,
                      },
                    })
                  })
                })()}
              </div>
            </section>
          </div>
        )}

        {tab === 'stores' && (
          <div className="stores-view-switch" role="tablist">
            {(['stores', 'roadmap'] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="tab"
                aria-selected={storeView === v}
                className={`chip${storeView === v ? ' active' : ''}`}
                onClick={() => setStoreView(v)}
              >
                <Icon name={v === 'stores' ? 'map-pinned' : 'calendar'} />
                {t(lang, v === 'stores' ? 'stores.viewStores' : 'stores.viewRoadmap')}
              </button>
            ))}
          </div>
        )}

        {tab === 'stores' && storeView === 'roadmap' && <RoadmapView lang={lang} cards={cards} sets={sets} openLink={openLink} />}

        {tab === 'stores' && storeView === 'stores' && (
          <div className="stores-page">
            <div className="stores-search">
              <div className="stores-search-row">
              <SearchInput
                className="field stores-query"
                wrapClassName="stores-query-wrap"
                lang={lang}
                value={storeQuery}
                onChange={setStoreQuery}
                onKeyDown={(e) => { if (e.key === 'Enter') void runStoreSearch() }}
                placeholder={t(lang, 'stores.queryPh')}
                aria-label={t(lang, 'stores.query')}
              />
              <button
                type="button"
                className={`btn icon${storeHome && storeHome === storeQuery.trim() ? ' on' : ''}`}
                title={storeHome ? t(lang, 'stores.homeIs', { place: storeHome }) : t(lang, 'stores.homeHint')}
                aria-label={storeHome ? t(lang, 'stores.homeIs', { place: storeHome }) : t(lang, 'stores.homeHint')}
                onClick={() => saveStoreHome()}
              >
                <Icon name="map-pin" size={16} />
              </button>
              <div className="stores-radius-row" title={t(lang, 'stores.radius')}>
                <input
                  type="range"
                  className="stores-km-slider"
                  min={STORE_RADIUS_KM_MIN}
                  max={STORE_RADIUS_KM_MAX}
                  step={1}
                  value={storeKm}
                  disabled={storeAllGermany}
                  onChange={(e) => setStoreKmFromUi(Number(e.target.value))}
                  aria-label={t(lang, 'stores.radius')}
                />
                <input
                  type="number"
                  className="field stores-km-input"
                  min={STORE_RADIUS_KM_MIN}
                  max={STORE_RADIUS_KM_MAX}
                  value={storeKm}
                  disabled={storeAllGermany}
                  onChange={(e) => {
                    const n = Number(e.target.value)
                    if (!Number.isFinite(n)) return
                    setStoreKmFromUi(n)
                  }}
                  onBlur={() => setStoreKmFromUi(storeKm)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void runStoreSearch() }}
                />
                <span className="sub stores-km-unit">{t(lang, 'stores.kmUnit')}</span>
              </div>
              <button
                type="button"
                className={`btn${storeAllGermany ? ' on' : ''}`}
                aria-pressed={storeAllGermany}
                disabled={storeBusy}
                onClick={() => {
                  if (storeAllGermany) {
                    setStoreAllGermany(false)
                    setStoreHits([])
                    setStoreCenter(null)
                    setStoreLabel(null)
                    return
                  }
                  setStoreAllGermany(true)
                  void runGermanySearch()
                }}
              ><Icon name="globe" />{t(lang, 'stores.allGermany')}</button>
              <button className="btn primary stores-search-go" disabled={storeBusy} onClick={() => void runStoreSearch()}>
                <Icon name="search" />{storeBusy ? t(lang, 'stores.searching') : t(lang, 'stores.search')}
              </button>
              </div>
              {!storeHome && <p className="sub" style={{ margin: '-4px 12px 10px' }}>{t(lang, 'myev.homeHint')}</p>}
              <div className="stores-search-row stores-filter-row">
              <span className="stores-filter-label"><Icon name="calendar" size={14} />{t(lang, 'stores.filter')}</span>
              <select
                className="select stores-filter-select"
                value={storeWhen}
                aria-label={t(lang, 'stores.whenHint')}
                title={t(lang, 'stores.whenHint')}
                onChange={(e) => setStoreWhen(e.target.value as EventWhen)}
              >
                <option value="all">{t(lang, 'stores.whenAll')}</option>
                <option value="today">{t(lang, 'stores.today')}</option>
                <option value="tomorrow">{t(lang, 'stores.tomorrow')}</option>
                <option value="week">{t(lang, 'stores.week')}</option>
              </select>
              <select
                className="select stores-filter-select"
                value={storeKind}
                aria-label={t(lang, 'stores.kindHint')}
                title={t(lang, 'stores.kindHint')}
                onChange={(e) => setStoreKind(e.target.value as EventKind)}
              >
                <option value="all">{t(lang, 'stores.kindAll')}</option>
                <option value="nexus">Nexus Night</option>
                <option value="skirmish">Summoner Skirmish</option>
                <option value="other">{t(lang, 'stores.kindOther')}</option>
              </select>
              <button
                type="button"
                className="btn ghost stores-official"
                onClick={() => openLink(STORE_LOCATOR_URL)}
              ><Icon name="external-link" />{t(lang, 'stores.openOfficial')}</button>
              </div>
            </div>
            {!storeLabel && !storeError && <p className="help stores-help">{t(lang, 'stores.help')}</p>}
            {storeError && <p className="help" style={{ color: 'var(--danger)' }}>{storeError}</p>}
            {storeLabel && !storeError && (
              <p className="help stores-help">{storeAllGermany ? t(lang, 'stores.allGermany') : t(lang, 'stores.near', { label: storeLabel })} · {t(lang, 'stores.results', { n: visibleStoreHits.length })}
                {!storeAllGermany && storeKm > storeFetchedKm + 0.5 ? ` · ${t(lang, 'stores.enlargeHint')}` : ''}
                {storeTruncated ? ` · ${t(lang, 'stores.truncated')}` : ''}
              </p>
            )}
            <div className="stores-body">
              <section className="panel stores-map-panel">
                <StoresMap
                  center={storeCenter}
                  radiusKm={storeKm}
                  hits={visibleStoreHits}
                  fitHits={storeAllGermany}
                  highlightId={storeHoverId}
                  tooltipLines={storeTooltipLines}
                  emptyHint={t(lang, 'stores.mapHint')}
                  onPoint={setStoreHoverId}
                  onPick={(id) => document.getElementById(`store-${id}`)?.scrollIntoView({ block: 'nearest', behavior: canFly() ? 'smooth' : 'auto' })}
                />
              </section>
              <section className="panel stores-list-panel">
                <div className="stores-results">
                  {!storeLabel && <div className="empty">{t(lang, 'stores.listHint')}</div>}
                  {!storeBusy && storeLabel && visibleStoreHits.length === 0 && (
                    <div className="empty">{storeWhen !== 'all' || storeKind !== 'all' ? t(lang, 'stores.emptyWhen') : storeAllGermany ? t(lang, 'stores.emptyGermany') : t(lang, 'stores.empty')}</div>
                  )}
                  {visibleStoreHits.map((h) => {
                    return (
                      <article
                        key={h.id}
                        id={`store-${h.id}`}
                        className={`store-card${storeHoverId === h.id ? ' hovered' : ''}`}
                        onMouseEnter={() => setStoreHoverId(h.id)}
                        onMouseLeave={() => setStoreHoverId((id) => (id === h.id ? null : id))}
                      >
                        <div className="store-card-top">
                          <div className="name">{h.name}</div>
                          {h.distanceKm != null && (
                            <div className="store-dist">{t(lang, 'stores.distance', { km: h.distanceKm.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) })}</div>
                          )}
                        </div>
                        <div className="store-contact">
                          <button type="button" title={t(lang, 'stores.mapsHint')} onClick={() => openLink(mapsUrl(h))}>
                            <Icon name="map-pinned" size={14} />{h.address?.replace(/,\s*(Germany|Deutschland)$/, '') || t(lang, 'stores.maps')}
                          </button>
                          {h.website && <button type="button" onClick={() => openLink(websiteUrl(h.website!))}><Icon name="external-link" size={14} />{t(lang, 'stores.website')}</button>}
                          {h.email && <button type="button" onClick={() => openLink(`mailto:${h.email}`)}>{h.email}</button>}
                          {h.phone && <span>{h.phone}</span>}
                        </div>
                        {h.events.length > 0 && (() => {
                          const EVENT_PREVIEW = 3
                          const eventsOpen = !!storeEventsOpen[h.id]
                          const list = eventsOpen ? h.events : h.events.slice(0, EVENT_PREVIEW)
                          const locale = lang === 'de' ? 'de-DE' : 'en-GB'
                          return (
                            <ul className="store-events">
                              {list.map((ev) => {
                                const when = ev.startsAt ? new Date(ev.startsAt) : null
                                const fee = formatEntryFee(ev.feeMinor, ev.currency, locale) ?? t(lang, 'stores.eventFree')
                                const kind = ev.type ? prettyEventType(ev.type) : ''
                                const name = ev.name || kind
                                return (
                                  <li key={ev.id}>
                                    <button type="button" className="store-event" onClick={() => openStoreEvent(h, ev)} title={t(lang, 'ev.openHint')}>
                                      {when ? <DayLeaf lang={lang} at={when} month /> : <span />}
                                      <span className="store-event-name">{name}</span>
                                      <span className="store-event-meta">
                                        {[
                                          when ? `${when.toLocaleDateString(locale, { weekday: 'short' })} ${when.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })}` : '',
                                          name.toLowerCase().includes(kind.toLowerCase()) ? '' : kind,
                                          fee,
                                        ].filter(Boolean).join(' · ')}
                                      </span>
                                      <span className={`store-event-players${ev.registered > 0 ? ' some' : ''}`} aria-label={t(lang, 'ev.playersBtn', { n: ev.registered })}>
                                        <Icon name="users" size={14} />{ev.capacity ? `${ev.registered} / ${ev.capacity}` : ev.registered}
                                      </span>
                                      <Icon name="chevron-right" size={14} />
                                    </button>
                                  </li>
                                )
                              })}
                              {h.events.length > EVENT_PREVIEW && (
                                <li>
                                  <button
                                    type="button"
                                    className="store-stock-more"
                                    onClick={() => setStoreEventsOpen((prev) => ({ ...prev, [h.id]: !eventsOpen }))}
                                  >
                                    <Icon name={eventsOpen ? 'chevron-up' : 'chevron-down'} size={13} />
                                    {eventsOpen ? t(lang, 'stores.showLess') : t(lang, 'stores.moreEvents', { n: h.events.length - EVENT_PREVIEW })}
                                  </button>
                                </li>
                              )}
                            </ul>
                          )
                        })()}
                      </article>
                    )
                  })}
                </div>
              </section>
            </div>
          </div>
        )}

        {tab === 'rules' && (
          <RulesView lang={lang} file={rulesFile} failed={rulesFailed} rulings={rulings} rulingsFailed={rulingsFailed} target={rulesTarget} onTargetDone={() => setRulesTarget(null)} cards={cards} onOpenCard={openCardLightbox} openLink={openLink} />
        )}
        {tab === 'backup' && <BackupView lang={lang} skip={isUntracked} />}

      </main>
      </div>

      {/* Before the share preview, which opens on top of it. */}
      {eventOpen && (
        <EventView
          key={eventOpen.id}
          lang={lang}
          event={eventOpen}
          me={player ? { id: official?.player ?? null, ...player } : null}
          against={(name) => rivals.get(name.toLowerCase())}
          total={totalOf}
          legends={legendNames}
          records={!player ? 'noplayer' : counted && Object.keys(records.players).length ? 'ready' : officialState === 'busy' ? 'busy' : 'error'}
          progress={officialProgress}
          onSetup={() => { leaveDialogs(); setSetup('id') }}
          onCount={() => { if (player) void refreshOfficial(player, official) }}
          onSheet={sheetForEvent}
          onExport={shareEvent}
          onFile={download}
          onFresh={(ev) => setMyEvents((f) => f && { ...f, items: f.items.map((x) => (x.id === ev.id ? ev : x)) })}
          openLink={openLink}
          onClose={() => setEventOpen(null)}
        />
      )}
      {sharePreview && (
        <div
          className="card-lightbox deck-share-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deck-share-title"
          onClick={() => setSharePreview(null)}
        >
          <div className="deck-share-inner" onClick={(e) => e.stopPropagation()}>
            <div className="deck-share-toolbar">
              <h2 id="deck-share-title">{t(lang, 'decks.sharePreview')}</h2>
              <button type="button" className="btn small" onClick={() => setSharePreview(null)}>
                <Icon name="x" />{t(lang, 'decks.shareClose')}
              </button>
              <button
                type="button"
                className="btn small"
                onClick={() => sharePreview && void copyDeckList(sharePreview.exportText)}
              >
                <Icon name={deckListCopied ? 'check' : 'copy'} />{t(lang, deckListCopied ? 'decks.copied' : sharePreview.event ? 'ev.copyList' : 'decks.copyList')}
              </button>
              <button type="button" className="btn small" onClick={downloadDeckShare}>
                <Icon name="image-down" />{t(lang, 'decks.shareSave')}
              </button>
              <button
                type="button"
                className="btn small primary"
                onClick={async () => {
                  const copied = await copyShareImage(sharePreview.dataUrl)
                  setSharePreview((p) => (p ? { ...p, copied } : p))
                }}
              >
                <Icon name="copy" />{t(lang, 'decks.shareCopy')}
              </button>
            </div>
            <p className={`deck-share-status${sharePreview.copied ? ' ok' : ' fail'}`} role="status">
              <Icon name={sharePreview.copied ? 'check' : 'x'} size={14} />
              {t(lang, sharePreview.copied ? 'decks.shareCopied' : 'decks.shareCopyFail')}
            </p>
            <div className="deck-share-img-wrap">
              <img src={sharePreview.dataUrl} alt={sharePreview.fileName} />
            </div>
          </div>
        </div>
      )}

      {historyDeck && (
        <DeckHistoryView
          lang={lang}
          deck={historyDeck}
          versions={deckVersions[historyDeck.id] ?? []}
          byId={byId}
          onRestore={(v) => restoreVersion(historyDeck.id, v)}
          onCopy={(v) => copyVersion(historyDeck, v)}
          onLabel={(v, label) => setDeckVersions((prev) => labelVersion(prev, historyDeck.id, v.from, label))}
          onOpenCard={openCardLightbox}
          onClose={() => setHistoryDeckId(null)}
        />
      )}
      {sheetDeck && (
        <DeckSheetDialog
          lang={lang}
          deck={sheetDeck}
          decks={decks}
          byId={byId}
          rules={rulesFile}
          onDeck={(deckId) => setSheetFor((s) => s && { ...s, deckId })}
          defaults={{ name: noted.name ?? '', riotId: player ? `${player.name}#${player.tag}` : '', event: sheetFor?.event ?? '', date: sheetFor?.date ?? localDay() }}
          onName={(name) => setNoted((n) => ({ ...n, name }))}
          onClose={() => setSheetFor(null)}
        />
      )}
      {setup && (
        <HomeSetup
          lang={lang}
          aim={setup}
          riotId={player ? `${player.name}#${player.tag}` : oldPlayerName()}
          place={storeHome}
          legend={bannerLegend()}
          skip={isUntracked}
          onLang={setAppLang}
          onBanner={() => setBannerOpen(true)}
          onDone={finishHomeSetup}
          onClose={closeSetup}
        />
      )}
      {bannerOpen && <BannerPicker lang={lang} prints={bannerCards} picked={banner && byId.has(banner) ? bannerFor(byId.get(banner)!, bannerCards).id : null} onPick={setBanner} onClose={() => setBannerOpen(false)} />}
      {spotOpen && (
        <Spotlight
          lang={lang}
          cards={cards}
          owned={(c) => ownedQty(collection[c.id])}
          decks={decks}
          legendOf={deckLegend}
          sets={setProgress}
          actions={spotActions().map((a) => ({ ...a, run: () => { leaveDialogs(); a.run() } }))}
          rules={rulesFile}
          rulings={rulings}
          info={spotInfo}
          // The detail that is already open stays as it is: its art would not load a second time.
          onCard={(c) => { if (c.id !== cardLightbox?.id) openCardLightbox(c) }}
          onDeck={openDeck}
          onSet={(id) => { leaveDialogs(); openSet(id) }}
          onRule={openRule}
          onClose={() => setSpotOpen(false)}
        />
      )}
      {notesOpen && <ReleaseNotes lang={lang} version={appVersion} onClose={() => setNotesOpen(false)} openLink={openLink} />}

      {cmExport && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cm-export-title"
          onClick={() => setCmExport(null)}
        >
          <div className="panel confirm-box deck-export-box" onClick={(e) => e.stopPropagation()}>
            <h2 id="cm-export-title">{cmExport.title}</h2>
            <p className="help">{cmExport.help}</p>
            <textarea className="field" readOnly rows={12} value={cmExport.text} onFocus={(e) => e.currentTarget.select()} />
            <div className="confirm-actions">
              <button type="button" className="btn small" onClick={() => setCmExport(null)}><Icon name="x" />{t(lang, 'decks.exportClose')}</button>
              {cmExport.csv != null && (
                <button type="button" className="btn small" onClick={() => download('riftbound-cardmarket.csv', '\ufeff' + cmExport.csv)}>
                  <Icon name="file-down" />{t(lang, 'cm.csv')}
                </button>
              )}
              {cmExport.wants && cmExport.wants.length > 0 && (
                <button type="button" className="btn small" onClick={() => { missingToWish(cmExport.wants!); setCmExport({ ...cmExport, wants: [] }) }}>
                  <Icon name="heart" />{t(lang, 'missing.toWish')}
                </button>
              )}
              {cmExport.wants && cmExport.wants.length === 0 && (
                <span className="sub" style={{ alignSelf: 'center' }}><Icon name="check" /> {t(lang, 'missing.added')}</span>
              )}
              <button type="button" className="btn small primary" onClick={() => void copyCmExport()}>
                <Icon name={cmCopied ? 'check' : 'copy'} />{cmCopied ? t(lang, 'decks.copied') : t(lang, 'decks.copy')}
              </button>
            </div>
          </div>
        </div>
      )}

      {deckExportText != null && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deck-export-title"
          onClick={() => setDeckExportText(null)}
        >
          <div className="panel confirm-box deck-export-box" onClick={(e) => e.stopPropagation()}>
            <h2 id="deck-export-title">{t(lang, exportTitleKey)}</h2>
            <textarea className="field" readOnly rows={12} value={deckExportText} onFocus={(e) => e.currentTarget.select()} />
            <div className="confirm-actions">
              <button type="button" className="btn small" onClick={() => setDeckExportText(null)}><Icon name="x" />{t(lang, 'decks.exportClose')}</button>
              <button type="button" className="btn small primary" onClick={() => void copyDeckExport()}>
                <Icon name={deckExportCopied ? 'check' : 'copy'} />{deckExportCopied ? t(lang, 'decks.copied') : t(lang, 'decks.copy')}
              </button>
            </div>
          </div>
        </div>
      )}
      {soldAsk && (() => {
        const ask = soldAsk
        const perShipment = ask.source === 'import'
        const feePct = ask.inPerson ? 0 : ask.feePct
        const postage = ask.inPerson ? {} : ask.postage
        // What each item can still take: the copies the items before it did not pick.
        const before: { lots: CopyLot[] | undefined; owned: Owned | undefined }[] = []
        // Counts and cost from what the walk really takes (picks are capped by what the earlier items left).
        const took: number[] = []
        let cost = 0
        let noCost = 0
        walkSoldItems(ask.items, (i, b) => { before[i] = b; return ask.picks[i] || {} }, (i, _b, r) => {
          took[i] = r.taken.reduce((s, x) => s + x.n, 0)
          for (const { g, n } of r.taken) {
            if (g.buy == null) noCost += n
            else cost += g.buy * n
          }
        })
        const countOf = (i: number) => took[i] + ask.gone[i]
        ask.items.forEach((_it, i) => { noCost += ask.gone[i] })
        const total = ask.items.reduce((s, _it, i) => s + countOf(i), 0)
        const price = ask.items.reduce((s, it, i) => s + (it.price ?? 0) * countOf(i), 0)
        const fee = ask.items.reduce((s, it, i) => s + feeFor(it.price, countOf(i), feePct), 0)
        // Postage counts once per sale, or once per shipment that still sells something.
        const keys = new Set(ask.items.flatMap((it, i) => (countOf(i) > 0 ? [postageKey(it, i, perShipment)] : [])))
        const shipIn = [...keys].reduce((s, k) => s + (postage[k]?.in || 0), 0)
        const shipOut = [...keys].reduce((s, k) => s + (postage[k]?.out || 0), 0)
        const payout = price - fee + shipIn
        const profit = payout - shipOut - cost
        const setItem = (i: number, patch: Partial<SoldItem>) => setSoldAsk({ ...ask, items: ask.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) })
        // Takes a card out of this sale (it stays in the cart); the dialog closes with the last one.
        const removeItem = (i: number) => {
          const keep = (_x: unknown, j: number) => j !== i
          const next = { ...ask, items: ask.items.filter(keep), picks: ask.picks.filter(keep), gone: ask.gone.filter(keep) }
          setSoldAsk(next.items.length ? next : null)
        }
        const setPostage = (key: string, patch: Partial<Postage>) =>
          setSoldAsk((p) => p && { ...p, postage: { ...p.postage, [key]: { in: p.postage[key]?.in ?? null, out: p.postage[key]?.out ?? null, ...patch } } })
        const postageFields = (key: string) => (
          <>
            <label title={t(lang, 'sold.shipInHelp')}>
              {t(lang, 'sold.shipIn')}
              <MoneyInput live lang={lang} value={ask.postage[key]?.in ?? null} label={t(lang, 'sold.shipIn')} onChange={(v) => setPostage(key, { in: v })} />
            </label>
            <label title={t(lang, 'sold.shipOutHelp')}>
              {t(lang, 'sold.shipOut')}
              <MoneyInput live lang={lang} value={ask.postage[key]?.out ?? null} label={t(lang, 'sold.shipOut')} onChange={(v) => setPostage(key, { out: v })} />
            </label>
          </>
        )
        // Only what counts: a line without an amount is left out.
        const line = (label: string, value: number, cls = '') => Math.abs(value) >= 0.005 && (
          <div className={cls}><dt>{label}</dt><dd>{fmtSignedEur(lang, value)}</dd></div>
        )
        return (
          <EntryWindow
            lang={lang}
            titleId="sold-ask-title"
            entered={{ ...ask, inPerson: false }}
            onClose={() => setSoldAsk(null)}
            actions={(
              <>
                <button type="button" className="btn small" onClick={() => setSoldAsk(null)}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
                <button
                  type="button"
                  className="btn small primary"
                  disabled={total === 0}
                  onClick={() => { setSoldAsk(null); confirmSale(ask) }}
                ><Icon name="sold" />{t(lang, 'sales.soldConfirmOk', { n: total, copyWord: copyWord(lang, total) })}</button>
              </>
            )}
          >
              <div className="sold-top">
                <h2 id="sold-ask-title">{t(lang, perShipment ? 'sold.importTitle' : 'sales.soldConfirmTitle')}</h2>
                {!perShipment && (
                  <div className="hand-seg" role="group" aria-label={t(lang, 'sold.how')}>
                    {[false, true].map((inPerson) => (
                      <button
                        key={String(inPerson)}
                        type="button"
                        className={ask.inPerson === inPerson ? 'active' : ''}
                        aria-pressed={ask.inPerson === inPerson}
                        title={inPerson ? t(lang, 'sold.inPersonHint') : undefined}
                        onClick={() => { soldInPerson.current = inPerson; setSoldAsk({ ...ask, inPerson }) }}
                      >{inPerson ? t(lang, 'sold.inPerson') : 'Cardmarket'}</button>
                    ))}
                  </div>
                )}
              </div>
              {(ask.dupes > 0 || ask.unmatched.length > 0) && (
                <p className="help sold-import-note">
                  {[
                    ask.dupes > 0 ? t(lang, 'sold.dupes', { n: ask.dupes }) : '',
                    ask.unmatched.length > 0 ? t(lang, 'sold.unmatched', { names: ask.unmatched.join(', ') }) : '',
                  ].filter(Boolean).join(' ')}
                </p>
              )}
              <ul className="sold-list">
                {ask.items.map((it, i) => {
                  const c = byId.get(it.id)
                  const picks = ask.picks[i] || {}
                  const setPick = (key: string, n: number) => setSoldAsk({ ...ask, picks: ask.picks.map((p, j) => (j === i ? { ...p, [key]: n } : p)) })
                  const groups = copyGroups(before[i]?.lots, before[i]?.owned, c ? isFoilOnly(c) : false)
                  // Import: one postage block above the first item of each Cardmarket shipment.
                  const have = groups.reduce((s, g) => s + g.n, 0)
                  const single = have === 1 && it.n === 1
                  const sourceOf = (g: CopyGroup) => (g.lot?.gifted ? t(lang, 'sold.gifted') : g.lot?.pulled
                    ? (g.buy != null ? t(lang, 'sold.pulledCost', { eur: fmtEur(lang, g.buy) ?? '' }) : t(lang, 'sold.pulled'))
                    : g.buy != null ? t(lang, 'sold.bought', { eur: fmtEur(lang, g.buy) ?? '' }) : t(lang, 'sold.noSource'))
                  const newShipment = perShipment && (i === 0 || ask.items[i - 1].shipment !== it.shipment)
                  return (
                    <li key={`${it.id}-${i}`} className="sold-card">
                      {newShipment && (
                        <div className="sold-shipment">
                          <b>{t(lang, 'sold.shipment', { nr: it.shipment ?? '' })}</b>
                          {postageFields(postageKey(it, i, true))}
                        </div>
                      )}
                      <div className="sold-card-head">
                        {c && <DeckThumb cardId={c.id} src={c.image} />}
                        <span className="sold-card-name">
                          {c ? displayName(c) : it.id}
                          <small>
                            {[c?.code, it.at ? new Date(`${it.at}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB') : '', perShipment ? t(lang, 'sold.ordered', { n: it.n }) : '', single ? `${t(lang, groups[0].foil ? 'qty.foil' : 'qty.normal')}, ${sourceOf(groups[0])}` : ''].filter(Boolean).join(' · ')}
                          </small>
                        </span>
                        <label className="sold-price">
                          {t(lang, 'sold.pricePer')}
                          <MoneyInput live lang={lang} value={it.price} label={t(lang, 'sold.pricePer')} autoFocus={i === 0} onChange={(price) => setItem(i, { price })} />
                        </label>
                        {ask.items.length > 1 && (
                          <button type="button" className="sold-del" aria-label={t(lang, 'sold.removeItem')} title={t(lang, 'sold.removeItem')} onClick={() => removeItem(i)}>
                            <Icon name="x" size={15} />
                          </button>
                        )}
                      </div>
                      {!single && groups.map((g) => {
                        const key = groupKey(g)
                        const n = Math.min(picks[key] || 0, g.n)
                        return (
                          <div key={key} className="sold-group">
                            <span>
                              {g.n}× {t(lang, g.foil ? 'qty.foil' : 'qty.normal')} · {sourceOf(g)}
                            </span>
                            <div className="qty">
                              <button type="button" disabled={n <= 0} aria-label={t(lang, 'sold.less')} onClick={() => setPick(key, n - 1)}>−</button>
                              <b>{n}</b>
                              <button type="button" disabled={n >= g.n} aria-label={t(lang, 'sold.more')} onClick={() => setPick(key, n + 1)}>+</button>
                            </div>
                          </div>
                        )
                      })}
                      {it.n > have && (
                        <div className="sold-group">
                          <span title={t(lang, 'sold.goneHelp')}>{t(lang, 'sold.gone')}</span>
                          <div className="qty">
                            <button type="button" disabled={ask.gone[i] <= 0} aria-label={t(lang, 'sold.less')} onClick={() => setSoldAsk({ ...ask, gone: ask.gone.map((g, j) => (j === i ? g - 1 : g)) })}>−</button>
                            <b>{ask.gone[i]}</b>
                            <button type="button" aria-label={t(lang, 'sold.more')} onClick={() => setSoldAsk({ ...ask, gone: ask.gone.map((g, j) => (j === i ? g + 1 : g)) })}>+</button>
                          </div>
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
              {/* Sold in person: no commission and no postage, only the day is left. */}
              <div className="sold-settings">
                {!perShipment && (
                  <label>
                    {t(lang, 'sold.date')}
                    <input type="date" className="field" value={ask.at} onChange={(e) => e.target.value && setSoldAsk({ ...ask, at: e.target.value })} />
                  </label>
                )}
                {!ask.inPerson && (
                  <label>
                    {t(lang, 'sold.feePct')}
                    <input
                      type="number"
                      className="field"
                      min={0}
                      max={100}
                      step={0.5}
                      value={ask.feePct}
                      onChange={(e) => setSoldAsk({ ...ask, feePct: Math.min(100, Math.max(0, Number(e.target.value) || 0)) })}
                    />
                  </label>
                )}
                {!ask.inPerson && !perShipment && postageFields('all')}
              </div>
              {perShipment && <p className="help sold-postage-help">{t(lang, 'sold.postageHelpImport')}</p>}
              {(() => {
                // Cards that one buyer took together share the postage: the other cart cards can join this sale.
                const more = perShipment ? [] : Object.keys(saleList).filter((id) => saleList[id] > 0 && !ask.items.some((it) => it.id === id))
                if (!more.length) return null
                return (
                  <details className="sold-add">
                    <summary><Icon name="chevron-right" size={13} />{t(lang, 'sold.addCard', { n: more.length })}</summary>
                    <div className="sold-add-hits" role="list">
                      {more.map((id) => {
                        const c = byId.get(id)
                        if (!c) return null
                        return (
                          <button key={id} type="button" role="listitem" onClick={() => addToSoldAsk(id)}>
                            <DeckThumb cardId={c.id} src={c.image} />
                            <span>
                              <b>{displayName(c)}</b>
                              <small>{c.code} · {t(lang, 'sales.inCart', { n: saleList[id] })}{saleAsks[id] != null ? ` · ${fmtEur(lang, saleAsks[id])}` : ''}</small>
                            </span>
                            <Icon name="plus" size={15} />
                          </button>
                        )
                      })}
                    </div>
                  </details>
                )
              })()}
              {/* The sale as a receipt: what is paid out, then what is left after postage and cost. */}
              <dl className="sold-receipt">
                {(fee > 0 || shipIn > 0 || shipOut > 0 || cost > 0) && line(t(lang, 'sold.rPrice'), price)}
                {line(t(lang, 'sold.rFee', { pct: feePct }), -fee)}
                {line(t(lang, 'sold.shipIn'), shipIn)}
                {(fee > 0 || shipIn > 0) && (shipOut > 0 || cost > 0) && line(t(lang, 'sold.rPayout'), payout, 'sold-receipt-sum')}
                {line(t(lang, 'sold.shipOut'), -shipOut)}
                {line(t(lang, 'sold.cost'), -cost)}
                {/* Without any known cost it is no profit yet, only what comes in. */}
                <div className={`sold-receipt-sum sold-receipt-total ${noCost ? '' : profit >= 0 ? 'sold-up' : 'sold-down'}`}>
                  <dt>{t(lang, noCost === total ? 'sold.rKeep' : 'sold.profit')}{noCost > 0 && noCost < total && <small>{t(lang, 'sold.rNoCost', { n: noCost })}</small>}</dt>
                  <dd>{fmtSignedEur(lang, profit)}</dd>
                </div>
              </dl>
          </EntryWindow>
        )
      })()}
      {buyAsk && (() => {
        const ask = buyAsk
        const costs = purchaseCosts(ask.lines, ask.ship)
        const goods = ask.lines.reduce((s, l) => s + (l.price ?? 0) * l.n, 0)
        const copiesN = ask.lines.reduce((s, l) => s + l.n, 0)
        const setLine = (i: number, patch: Partial<BuyLine>) => setBuyAsk((p) => p && { ...p, lines: p.lines.map((l, j) => (j === i ? { ...l, ...patch } : l)) })
        // The new line's price field takes the focus, Enter there goes back to the search: a whole order by keyboard.
        const addLine = (id: string) => {
          setBuyAsk((p) => p && { ...p, lines: [...p.lines, buyLine(id)] })
          setBuyQ('')
        }
        return (
          <EntryWindow
            lang={lang}
            titleId="buy-ask-title"
            entered={ask}
            onClose={() => setBuyAsk(null)}
            actions={(
              <>
                <button type="button" className="btn small" onClick={() => setBuyAsk(null)}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
                <button
                  type="button"
                  className="btn small primary"
                  disabled={copiesN === 0}
                  onClick={() => { setBuyAsk(null); confirmPurchase(ask) }}
                ><Icon name="check" />{t(lang, 'buy.confirm', { n: copiesN, copyWord: copyWord(lang, copiesN) })}</button>
              </>
            )}
          >
              <div>
                <h2 id="buy-ask-title">{t(lang, 'buy.title')}</h2>
                <p className="help sold-intro">{t(lang, 'buy.help')}</p>
              </div>
              <div className="sold-settings buy-settings">
                <label>
                  {t(lang, 'buy.from')}
                  <input className="field" value={ask.from} placeholder={t(lang, 'buy.fromPh')} onChange={(e) => setBuyAsk({ ...ask, from: e.target.value })} />
                </label>
                <label>
                  {t(lang, 'buy.date')}
                  <input type="date" className="field" value={ask.at} onChange={(e) => e.target.value && setBuyAsk({ ...ask, at: e.target.value })} />
                </label>
                <label>
                  {t(lang, 'buy.ship')}
                  <MoneyInput live lang={lang} value={ask.ship} label={t(lang, 'buy.ship')} onChange={(ship) => setBuyAsk((p) => p && { ...p, ship })} />
                </label>
              </div>
              {ask.lines.length > 0 && <div className="buy-cols"><span>{t(lang, 'buy.price')}</span></div>}
              <ul
                className="sold-list"
                onKeyDown={(e) => { if (e.key === 'Enter' && (e.target as HTMLElement).closest('.money-input')) buySearch.current?.focus() }}
              >
                {ask.lines.map((l, i) => {
                  const c = byId.get(l.id)
                  const foilOnly = c ? isFoilOnly(c) : false
                  return (
                    <li key={l.key} className="buy-line">
                      {c && <DeckThumb cardId={c.id} src={c.image} />}
                      <span className="sold-card-name">
                        {c ? displayName(c) : l.id}
                        <small>
                          {[c?.code, ask.ship && costs[i] != null ? t(lang, 'buy.perCopy', { eur: fmtEur(lang, costs[i]) ?? '' }) : ''].filter(Boolean).join(' · ')}
                        </small>
                      </span>
                      {/* A card that only comes as foil has nothing to choose. */}
                      {foilOnly ? <span className="buy-foil">{t(lang, 'qty.foil')}</span> : (
                        <div className="copy-source" role="group" aria-label={t(lang, 'qty.foil')}>
                          <button type="button" className={l.foil ? '' : 'on'} aria-pressed={!l.foil} onClick={() => setLine(i, { foil: false })}>{t(lang, 'qty.normal')}</button>
                          <button type="button" className={l.foil ? 'on' : ''} aria-pressed={l.foil} onClick={() => setLine(i, { foil: true })}>{t(lang, 'qty.foil')}</button>
                        </div>
                      )}
                      <div className="qty">
                        <button type="button" disabled={l.n <= 1} aria-label={t(lang, 'sold.less')} onClick={() => setLine(i, { n: l.n - 1 })}>−</button>
                        <b>{l.n}</b>
                        <button type="button" aria-label={t(lang, 'sold.more')} onClick={() => setLine(i, { n: l.n + 1 })}>+</button>
                      </div>
                      <span className="sold-price">
                        <MoneyInput live autoFocus lang={lang} value={l.price} label={t(lang, 'buy.price')} onChange={(price) => setLine(i, { price })} />
                      </span>
                      <button type="button" className="sold-del" aria-label={t(lang, 'sold.removeItem')} title={t(lang, 'sold.removeItem')} onClick={() => setBuyAsk((p) => p && { ...p, lines: p.lines.filter((_x, j) => j !== i) })}>
                        <Icon name="x" size={15} />
                      </button>
                    </li>
                  )
                })}
              </ul>
              <div className="sold-add">
                <input
                  ref={buySearch}
                  className="field"
                  autoFocus={!ask.lines.length}
                  value={buyQ}
                  placeholder={t(lang, 'buy.addCard')}
                  aria-label={t(lang, 'buy.addCard')}
                  onFocus={() => setBuyOpen(true)}
                  onBlur={() => setBuyOpen(false)}
                  onChange={(e) => { setBuyQ(e.target.value); setBuyAt(0); setBuyOpen(true) }}
                  onKeyDown={(e) => {
                    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key]
                    if (step && buyHits.length) { e.preventDefault(); setBuyAt((buyAt + step + buyHits.length) % buyHits.length) }
                    else if (e.key === 'Enter' && buyHits[buyAt]) addLine(buyHits[buyAt].id)
                    else if (e.key === 'Escape' && buyQ) { e.stopPropagation(); setBuyQ('') }
                  }}
                />
                {buyOpen && buyHits.length > 0 && (
                  <div ref={showHits} popover="manual" className="sold-add-hits buy-hits" role="list" onPointerDown={(e) => e.preventDefault()}>
                    {buyHits.map((c, i) => (
                      <button key={c.id} type="button" role="listitem" className={i === buyAt ? 'at' : undefined} onPointerMove={() => setBuyAt(i)} onClick={() => addLine(c.id)}>
                        <DeckThumb cardId={c.id} src={c.image} />
                        <span>
                          <b>{displayName(c)}</b>
                          <small>{c.code} · {t(lang, 'decks.owns', { have: ownedQty(collection[c.id]) })}</small>
                        </span>
                        <em>{fmtEur(lang, unitEur(priceBook?.cards[c.id], isFoilOnly(c)))}</em>
                        <Icon name="plus" size={15} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <dl className="sold-receipt">
                {!!ask.ship && <div><dt>{t(lang, 'buy.goods')}</dt><dd>{fmtEur(lang, goods)}</dd></div>}
                {!!ask.ship && <div><dt>{t(lang, 'buy.ship')}</dt><dd>{fmtEur(lang, ask.ship)}</dd></div>}
                <div className="sold-receipt-sum sold-receipt-total"><dt>{t(lang, 'buy.total')}</dt><dd>{fmtEur(lang, goods + (ask.ship || 0))}</dd></div>
              </dl>
          </EntryWindow>
        )
      })()}
      {deckConfirm && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="deck-del-title"
          onClick={() => setDeckConfirm(null)}
        >
          <div className="panel confirm-box" onClick={(e) => e.stopPropagation()}>
            <p id="deck-del-title" className="help" style={{ margin: 0 }}>
              {deckConfirm.kind === 'all'
                ? t(lang, 'decks.deleteAllConfirm')
                : deckConfirm.kind === 'borrowAll'
                  ? t(lang, 'borrowed.deleteAllConfirm')
                  : deckConfirm.kind === 'borrow' || deckConfirm.kind === 'group'
                    ? t(lang, deckConfirm.kind === 'group' ? 'groups.deleteConfirm' : 'borrowed.deleteConfirm', { name: deckConfirm.name })
                    : deckConfirm.kind === 'settle'
                    ? t(lang, deckConfirm.from ? 'borrowed.keepConfirm' : 'borrowed.gaveConfirm', { what: deckConfirm.what })
                    : deckConfirm.kind === 'wish'
                    ? t(lang, 'wish.deleteConfirm', { name: deckConfirm.name })
                    : t(lang, 'decks.deleteOneConfirm', { name: deckConfirm.name })}
            </p>
            <div className="confirm-actions">
              <button type="button" className="btn small" onClick={() => setDeckConfirm(null)}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
              {deckConfirm.kind === 'settle' ? (
                <button type="button" className="btn small primary" onClick={applyDeckConfirm}><Icon name={deckConfirm.from ? 'check' : 'lend'} />{t(lang, deckConfirm.from ? 'borrowed.keep' : 'borrowed.gave')}</button>
              ) : (
                <button type="button" className="btn small deck-trash" onClick={applyDeckConfirm}><Icon name="trash" />{t(lang, 'decks.clearConfirm')}</button>
              )}
            </div>
          </div>
        </div>
      )}
      {importMove && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-move-title"
          onClick={() => setImportMove(null)}
        >
          <div className="panel confirm-box" onClick={(e) => e.stopPropagation()}>
            <p id="import-move-title" className="help" style={{ margin: 0 }}>{t(lang, 'decks.moveAsk')}</p>
            <div className="import-move-list">
              {[...new Set(importMove.map((g) => g.id))].map((id) => {
                const c = byId.get(id)
                return (
                  <div key={id} className="import-move-row">
                    <span>{c ? displayCardName(c) : id}</span>
                    <span className="card-tags">
                      {importMove.filter((g) => g.id === id).map((g) => (
                        <span key={g.from} className="ban-badge other-deck-badge">{t(lang, 'decks.moveFrom', { deck: decks.find((x) => x.id === g.from)?.name ?? '', n: g.qty })}</span>
                      ))}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="confirm-actions">
              <button type="button" className="btn small" onClick={() => setImportMove(null)}><Icon name="x" />{t(lang, 'decks.moveNo')}</button>
              <button type="button" className="btn small primary" onClick={confirmImportMove}><Icon name="check" />{t(lang, 'decks.moveYes')}</button>
            </div>
          </div>
        </div>
      )}
      {clearSec && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-sec-title"
          onClick={() => setClearSec(null)}
        >
          <div className="panel confirm-box" onClick={(e) => e.stopPropagation()}>
            <p id="clear-sec-title" className="help" style={{ margin: 0 }}>{t(lang, 'decks.clearSectionConfirm', { section: SECTION_LABEL[clearSec] })}</p>
            <div className="confirm-actions">
              <button type="button" className="btn small" onClick={() => setClearSec(null)}><Icon name="x" />{t(lang, 'decks.clearCancel')}</button>
              <button
                type="button"
                className="btn small deck-trash"
                onClick={() => {
                  const sec = clearSec
                  setClearSec(null)
                  clearDeckSection(sec)
                }}
              ><Icon name="trash" />{t(lang, 'decks.clearConfirm')}</button>
            </div>
          </div>
        </div>
      )}
      {removing && (
        <div className="remove-hint" role="status"><Icon name="minus" size={14} />{t(lang, 'drag.removeHint')}</div>
      )}
      {statsDeck && (
        <DeckStatsView
          lang={lang}
          deck={statsDeck}
          byId={byId}
          domainIcon={(d) => (DOMAIN_ICON as Record<string, string>)[d]}
          onOpenCard={openCardLightbox}
          onClose={() => setStatsDeckId(null)}
        />
      )}
      {matchupDeck && matchupLegend && catalog && (
        <MatchupView
          lang={lang}
          legend={matchupLegend}
          cards={catalog.cards}
          {...matchupParts}
          plans={matchupDeck.plans}
          onPlan={(opp, plan) => savePlan(matchupDeck.id, opp, plan)}
          textOf={(c) => errataFor(c)?.newText || c.rulesText || ''}
          renderRules={(text) => <RulesText text={text} />}
          owns={(c) => poolAvailable(c.id)}
          onOpenCard={openCardLightbox}
          openLink={openLink}
          onClose={() => setMatchupDeckId(null)}
        />
      )}

      {handDeck && (() => {
                    const poolN = drawPoolSize(handDeck)
                    const canTest = poolN >= OPENING_HAND_SIZE
                    const champ = handDeck.cards.find((dc) => sectionOf(dc) === 'champion')
                    const champCard = champ ? byId.get(champ.id) : undefined
                    const energy = hand?.runes.length ?? 0
                    const runeList = (hand?.runes || []).map((id) => byId.get(id)?.domains[0] || '')
                    const runeDomains = new Map<string, number>()
                    for (const d of runeList) if (d) runeDomains.set(d, (runeDomains.get(d) || 0) + 1)
                    const renderHandCard = (c: Card | undefined, id: string, idx: number | null) => {
                      const selected = idx != null && handSelected.includes(idx)
                      const name = c ? displayName(c) : id
                      const affordable = !!hand && hand.turn > 0 && !!c && canPay(c, runeList)
                      return (
                        <button
                          key={idx == null ? `champ-${id}` : `${id}-${idx}`}
                          type="button"
                          className={`hand-card${selected ? ' selected' : ''}${affordable ? ' affordable' : ''}${idx == null ? ' champion-zone' : ''}`}
                          disabled={idx == null || !mulliganOpen}
                          onClick={() => idx != null && toggleHandSelect(idx)}
                          {...peek(c)}
                          title={affordable ? `${name} · ${t(lang, 'hand.affordable')}` : name}
                          style={mulliganOpen && idx != null ? { animationDelay: `${idx * 70}ms` } : undefined}
                        >
                          <div className="art"><ArtImg src={cardThumb(c)} /></div>
                          <div className="meta">
                            <div className="name">{name}</div>
                            <div className="sub">
                              {/* Cost first: a narrow card cuts the end of this line. */}
                              {c?.energy != null && <><RulesText text={`[${c.energy}]${powerText(c)}`} /> · </>}
                              {c?.code}
                            </div>
                          </div>
                        </button>
                      )
                    }
                    return (
                      <div className="card-lightbox" role="dialog" aria-modal="true" aria-labelledby="hand-title" onClick={() => setHandDeckId(null)}>
                      <div className="panel hand-box" onClick={(e) => e.stopPropagation()}>
                        <div className="hand-box-head">
                          <h2 id="hand-title">{t(lang, 'hand.title')} · {handDeck.name}</h2>
                          <span className="pill">{t(lang, 'hand.poolSize', { n: poolN })}</span>
                          <button type="button" className="btn small" onClick={() => setHandDeckId(null)}><Icon name="x" />{t(lang, 'decks.shareClose')}</button>
                        </div>
                          <div className="hand-tester-body">
                            {!canTest ? (
                              <div className="hand-empty-msg">{t(lang, 'hand.poolTooSmall')}</div>
                            ) : (
                              <>
                                <div className="hand-toolbar">
                                  <span className="hand-toolbar-label">{t(lang, 'hand.orderLabel')}</span>
                                  <div className="hand-seg" role="group" aria-label={t(lang, 'hand.orderLabel')} title={t(lang, 'hand.orderHint')}>
                                    {[true, false].map((first) => (
                                      <button
                                        key={String(first)}
                                        type="button"
                                        className={handFirst === first ? 'active' : ''}
                                        aria-pressed={handFirst === first}
                                        // Mid-game the order cannot change, so switching it deals a new hand.
                                        onClick={() => { if (first === handFirst) return; setHandFirst(first); if (handKept) dealNewHand() }}
                                      >{t(lang, first ? 'hand.first' : 'hand.second')}</button>
                                    ))}
                                  </div>
                                  {hand && <span className="hand-hint hand-left">{t(lang, 'hand.left', { n: hand.library.length, r: hand.runeLibrary.length })}</span>}
                                  <button type="button" className="btn small" onClick={() => dealNewHand()}>
                                    <Icon name="undo" />{t(lang, 'hand.new')}
                                  </button>
                                </div>
                                {!hand ? (
                                  <div className="hand-empty-msg">{t(lang, 'hand.empty')}</div>
                                ) : (
                                  <>
                                    {/* What happens now, and the buttons for it, in one bar. */}
                                    <div className={`hand-phase${mulliganOpen ? ' setup' : hand.turn === 0 ? ' waiting' : ''}`}>
                                      <div className="hand-phase-text">
                                        <span className="hand-phase-step">
                                          {mulliganOpen ? t(lang, 'hand.setup') : hand.turn === 0 ? t(lang, 'hand.waitStep') : t(lang, 'hand.turn', { n: hand.turn })}
                                        </span>
                                        {mulliganOpen ? (
                                          <>
                                            <b>{t(lang, 'hand.mulliganQ')}</b>
                                            <small>{t(lang, 'hand.mulliganText')}</small>
                                          </>
                                        ) : hand.turn === 0 ? (
                                          <>
                                            <b>{t(lang, 'hand.waitTitle')}</b>
                                            <small>{t(lang, 'hand.oppTurn')}</small>
                                          </>
                                        ) : (
                                          <>
                                            <b className="hand-runes">
                                              {t(lang, 'hand.runes', { n: hand.runes.length })}
                                              {[...runeDomains].map(([d, n]) => (
                                                <span key={d}><RulesText text={`[${d === 'Chaos' ? 'C' : d}]`} />{n}</span>
                                              ))}
                                              <span className="hand-energy">{t(lang, 'hand.energy', { n: energy })}</span>
                                            </b>
                                            <small>{t(lang, 'hand.affordHint')}</small>
                                          </>
                                        )}
                                        {hand.runes.length === 0 && hand.runeLibrary.length === 0 && <small>{t(lang, 'hand.noRunes')}</small>}
                                      </div>
                                      <div className="hand-phase-actions">
                                        {mulliganOpen ? (
                                          <>
                                            <button type="button" className={`btn${handSelected.length ? ' primary' : ''}`} disabled={handSelected.length < 1} onClick={runMulligan}>
                                              <Icon name="shuffle" />{t(lang, 'hand.mulligan')} ({handSelected.length}/{MULLIGAN_MAX})
                                            </button>
                                            <button type="button" className={`btn${handSelected.length ? '' : ' primary'}`} title={t(lang, 'hand.keepHint')} onClick={() => finishSetup(hand)}>
                                              <Icon name="check" />{t(lang, 'hand.keep')}
                                            </button>
                                          </>
                                        ) : (
                                          <button type="button" className="btn primary" title={t(lang, 'hand.turnHint')} onClick={nextHandTurn}>
                                            <Icon name="draw" />{t(lang, hand.turn === 0 ? 'hand.myTurn' : 'hand.nextTurn')}
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    <div className="hand-zones">
                                      {champ && (
                                        <div className="hand-zone hand-zone-champ">
                                          <span className="hand-zone-label">{t(lang, 'hand.championZone')}</span>
                                          <div className="hand-grid">{renderHandCard(champCard, champ.id, null)}</div>
                                        </div>
                                      )}
                                      <div className="hand-zone hand-zone-hand">
                                        <span className="hand-zone-label">{t(lang, 'hand.zoneHand', { n: hand.hand.length })}</span>
                                        <div className="hand-grid">{hand.hand.map((id, idx) => renderHandCard(byId.get(id), id, idx))}</div>
                                      </div>
                                    </div>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                      </div>
                      </div>
                    )
                  })()}

      {handPrompt && (
        // A notification, not a dialog: it slides in at the bottom right and blocks nothing.
        <div key={handPrompt.id} className="app-toast" role="status" aria-live="polite">
          <span className="app-toast-icon" aria-hidden><Icon name="hand" size={20} /></span>
          <div className="app-toast-body">
            <b>{t(lang, 'hand.promptTitle')}</b>
            <p>{t(lang, 'hand.prompt', { deck: handPrompt.name })}</p>
            <div className="app-toast-actions">
              <button type="button" className="btn small primary" onClick={() => openHandTester(handPrompt)}><Icon name="hand" />{t(lang, 'hand.open')}</button>
              <button type="button" className="btn small" onClick={() => setHandPromptDeckId(null)}>{t(lang, 'hand.later')}</button>
            </div>
          </div>
          <button type="button" className="app-toast-close" aria-label={t(lang, 'decks.shareClose')} onClick={() => setHandPromptDeckId(null)}><Icon name="x" size={14} /></button>
        </div>
      )}

      {tab === 'sales' && salesView !== 'review' && sourceHint && !handPrompt && reviewStack.length > 0 && (
        <div className="app-toast" role="status" aria-live="polite">
          <span className="app-toast-icon" aria-hidden><Icon name="tag" size={20} /></span>
          <div className="app-toast-body">
            <b>{t(lang, reviewStack.length === 1 ? 'review.hintTitle.1' : 'review.hintTitle', { n: reviewStack.length })}</b>
            <p>{t(lang, 'review.hint')}</p>
            <div className="app-toast-actions">
              <button type="button" className="btn small primary" onClick={() => { setSourceHint(false); setSalesView('review') }}><Icon name="tag" />{t(lang, 'sales.viewReview')}</button>
              <button type="button" className="btn small" onClick={() => setSourceHint(false)}>{t(lang, 'hand.later')}</button>
            </div>
          </div>
          <button type="button" className="app-toast-close" aria-label={t(lang, 'decks.shareClose')} onClick={() => setSourceHint(false)}><Icon name="x" size={14} /></button>
        </div>
      )}

      {cardLightbox && (
        <div
          className="card-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={t(lang, 'card.enlarge')}
          onClick={closeCardLightbox}
        >
          {(lbNav.prev || lbNav.next) && (['prev', 'next'] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              className={`card-lightbox-nav ${dir}`}
              disabled={!lbNav[dir]}
              title={t(lang, `card.${dir}`)}
              aria-label={t(lang, `card.${dir}`)}
              onClick={(e) => {
                e.stopPropagation()
                const to = lbNav[dir]
                if (to) openCardLightbox(to, dir)
              }}
            ><Icon name={dir === 'prev' ? 'chevron-left' : 'chevron-right'} size={22} /></button>
          ))}
          <div className="card-lightbox-inner" onClick={(e) => e.stopPropagation()}>
            <Ambient src={lbThumb ?? cardArt(cardLightbox.image)} />
            <button
              type="button"
              className="card-lightbox-close"
              onClick={closeCardLightbox}
              title={t(lang, 'card.enlargeClose')}
              aria-label={t(lang, 'card.enlargeClose')}
            ><Icon name="x" size={18} /></button>
            <div key={cardLightbox.id} className={`card-lightbox-left${lbFrom ? ` from-${lbFrom}` : ''}`}>
            <CardTilt key={cardLightbox.id} foil={isFoilOnly(cardLightbox)}>
            <div
              className={`card-lightbox-art${artReady ? '' : ' loading'}${lbThumb ? ' has-thumb' : ''}`}
              style={!artReady && lbThumb ? { backgroundImage: `url("${lbThumb}")` } : undefined}
            >
              {cardLightbox.image ? (
                <img
                  key={cardLightbox.id}
                  src={cardArt(cardLightbox.image)}
                  alt={displayName(cardLightbox)}
                  className={bfTurn ? 'bf-on' : undefined}
                  onError={(e) => {
                    // Offline and not cached yet: the bundled thumbnail is better than nothing.
                    if (lbThumb && e.currentTarget.src !== lbThumb) e.currentTarget.src = lbThumb
                    else setArtReady(true)
                  }}
                  onLoad={(e) => {
                    setArtReady(true)
                    const im = e.currentTarget
                    const types = cardLightbox.types || []
                    const supers = cardLightbox.superTypes || []
                    const bf = types.includes('Battlefield') || supers.includes('Battlefield')
                    setBfTurn(bf && im.naturalHeight > im.naturalWidth)
                  }}
                />
              ) : (
                <div className="card-lightbox-noart">{t(lang, 'card.noArt')}</div>
              )}
            </div>
            </CardTilt>
            {(() => {
              const e = errataFor(cardLightbox)
              if (!e) return null
              return (
                <div className="card-errata">
                  <div className="card-errata-head">
                    <strong>{t(lang, 'card.errata')}</strong>
                    <button type="button" className="card-errata-src" onClick={() => openLink(e.source)}>
                      {t(lang, 'card.errataSource')}<Icon name="external-link" size={12} />
                    </button>
                  </div>
                  <p className="card-errata-text"><RulesText text={e.newText} /></p>
                  <details className="card-errata-old">
                    <summary>{t(lang, 'card.errataPrinted')}</summary>
                    <p className="card-errata-text"><RulesText text={e.oldText} /></p>
                  </details>
                </div>
              )
            })()}
            <CardRules lang={lang} card={cardLightbox} cards={cards} rulings={rulings} rules={rulesFile} onRule={openRule} openLink={openLink} />
            </div>
            <div className="card-lightbox-meta">
              <div className="name-with-ban">
                {priceBook?.cards[cardLightbox.id]?.cmUrl ? (
                  <button
                    type="button"
                    className="card-lightbox-title card-lightbox-title-link"
                    onClick={() => openCm(priceBook?.cards[cardLightbox.id], lang)}
                    title={t(lang, 'card.ocrOpenCm')}
                  >{displayName(cardLightbox)}</button>
                ) : (
                  <h2 className="card-lightbox-title">{displayName(cardLightbox)}</h2>
                )}
                <SetBadge c={cardLightbox} />
                <BanBadge status={banStatus(cardLightbox)} lang={lang} />
                <ErrataBadge show={!!errataFor(cardLightbox)} lang={lang} />
              </div>
              <p className="sub">{cardLightbox.code} · {cardLightbox.setName || cardLightbox.set}</p>
              <DeckUses uses={decksByCard.get(cardLightbox.id)} lang={lang} onOpenDeck={openDeck} />
              <div className="card-facts">
                {cardLightbox.energy != null && (
                  <span className="card-fact" title={t(lang, 'card.energy')}><RulesText text={`[${cardLightbox.energy}]`} /></span>
                )}
                {!!cardLightbox.power && (
                  <span className="card-fact" title={t(lang, 'card.power')}><RulesText text={powerText(cardLightbox)} /></span>
                )}
                {cardLightbox.might != null && (
                  <span className="card-fact" title={t(lang, 'card.might')}><RulesText text={`[S] ${cardLightbox.might}`} /></span>
                )}
                {(cardLightbox.domains || []).map((d) => (
                  <span key={d} className="card-fact" title={t(lang, 'card.domains')}>
                    {RUNE_ICON[d === 'Chaos' ? 'C' : d] && <RulesText text={`[${d === 'Chaos' ? 'C' : d}]`} />}{d}
                  </span>
                ))}
                {[...(cardLightbox.types || []), cardLightbox.rarity].filter(Boolean).map((x) => (
                  <span key={x} className="card-fact">{x}</span>
                ))}
              </div>
              {(() => {
                const pl = priceLabel(lang, priceBook?.cards[cardLightbox.id])
                const foilOnly = isFoilOnly(cardLightbox)
                const tiles = [
                  !foilOnly && pl?.low && { k: 'card.priceLow', v: pl.low },
                  !foilOnly && pl?.avg30 && { k: 'card.priceAvg', v: pl.avg30 },
                  pl?.foil && { k: 'card.priceFoil', v: pl.foil },
                ].filter(Boolean) as { k: string; v: string }[]
                if (!tiles.length) return <p className="card-ocr-status muted">{t(lang, 'card.noPrice')}</p>
                return (
                  <div className="card-price-tiles">
                    {tiles.map((x) => (
                      <div key={x.k} className="deck-stat"><span>{t(lang, x.k)}</span><b>{x.v}</b></div>
                    ))}
                  </div>
                )
              })()}
              <button type="button" className={`chip ${wish[cardLightbox.id] ? 'active' : ''}`} onClick={() => bumpWish(cardLightbox.id, 'qty', 1)}>
                <Icon name="heart" />{t(lang, 'wish.add')}{wish[cardLightbox.id] ? ` (${wish[cardLightbox.id].qty + wish[cardLightbox.id].foil})` : ''}
              </button>
              {wish[cardLightbox.id] && (
                <div className={`wish-alert${wishHits.has(cardLightbox.id) ? ' hit' : ''}`}>
                  <span className="wish-alert-label"><Icon name="bell" size={13} />{t(lang, 'alert.below')}</span>
                  <MoneyInput lang={lang} value={wishTargets[cardLightbox.id] ?? null} label={t(lang, 'alert.target')} placeholder={t(lang, 'alert.targetPh')} onChange={(v) => setWishTarget(cardLightbox.id, v)} />
                  {wishHits.has(cardLightbox.id) && <span className="wish-alert-hit">{t(lang, 'alert.hit', { eur: fmtEur(lang, wishHits.get(cardLightbox.id)) ?? '' })}</span>}
                </div>
              )}
              <CopyEditor
                lang={lang}
                owned={collection[cardLightbox.id]}
                lots={copies[cardLightbox.id] || []}
                foilOnly={isFoilOnly(cardLightbox)}
                price={priceBook?.cards[cardLightbox.id]}
                onChange={(lots) => setCardLots(cardLightbox.id, lots)}
                onAdd={isPlainRune(cardLightbox) ? undefined : (foil, lots) => addSourcedCopy(cardLightbox.id, foil, lots)}
              />
              <button type="button" className="btn small buy-open" title={t(lang, 'buy.hint')} onClick={() => { const id = cardLightbox.id; setCardLightbox(null); openBuyAsk([id]) }}>
                <Icon name="card-plus" />{t(lang, 'buy.openCard')}
              </button>
              {(() => {
                // Errata text first: it is the wording the keywords are judged by.
                const text = errataFor(cardLightbox)?.newText || cardLightbox.rulesText || ''
                const kws = [...new Set([...detectKeywordsInText(text), ...keywordsForCard(cardLightbox)])]
                if (!kws.length) return null
                return (
                  <div className="card-keywords">
                    <div className="card-keywords-head">
                      <strong>{t(lang, 'card.keywords')}</strong>
                    </div>
                    <ul className="card-keywords-list">
                      {kws.map((id) => (
                        <li key={id} className="card-keyword on-card">
                          <span className="card-keyword-name">{t(lang, `kw.${id}.name`)}</span>
                          {kwRules.has(id) && <RuleRef to={{ doc: 'core', id: kwRules.get(id)! }} links={{ lang, onRule: openRule }}>{t(lang, 'rulings.rule', { n: kwRules.get(id)! })}</RuleRef>}
                          <p className="card-keyword-blurb"><RulesText text={t(lang, `kw.${id}.blurb`)} /></p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )
              })()}
              {priceBook?.cards[cardLightbox.id]?.cmUrl && (
                <button
                  type="button"
                  className="btn"
                  style={{ marginTop: 10 }}
                  onClick={() => openCm(priceBook?.cards[cardLightbox.id], lang)}
                ><Icon name="external-link" />{t(lang, 'price.openCm')}</button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
