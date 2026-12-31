import type { CSSProperties, ReactNode } from 'react'
import { cardThumb } from './cardImages'
import { displayCardName } from './deckHelpers'
import { Icon } from './Icon'
import { fmtEur, fmtEurAbout, t, type Lang } from './i18n'
import { hasSetArt, SET_RGB, SetEmblem } from './SetEmblem'
import type { Card } from './types'

/** How far a set is, plain runes left out. `eur` is what the owned cards are worth, `missingEur` one copy of each card
 *  that is not there yet. */
export type SetProgress = { id: string; name: string; total: number; owned: number; pct: number; eur: number | null; foilOwned: number; foilTotal: number; missingEur: number | null }
export type RarityProgress = { rarity: string; total: number; owned: number }

export function raritySlug(rarity: string) {
  return 'rar-' + rarity.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const NEXUS = '-NN'
/** Sets without tag colours of their own glow grey. */
const PLAIN = '150 152 164'

/** Rings from the outside in, each filled as far as its share. A set that is not complete always keeps a gap. */
function Rings({ parts, children }: { parts: [kind: string, share: number][]; children?: ReactNode }) {
  return (
    <span className="set-rings">
      <svg viewBox="0 0 108 108" aria-hidden>
        {parts.map(([kind, share], i) => {
          const r = 49 - i * 12
          const around = 2 * Math.PI * r
          return (
            <g key={kind} className={kind}>
              <circle cx="54" cy="54" r={r} />
              {share > 0 && <circle cx="54" cy="54" r={r} className="on" style={{ strokeDasharray: `${share < 1 ? Math.min(share * around, around - 15) : around} ${around}` }} />}
            </g>
          )
        })}
      </svg>
      {children}
    </span>
  )
}

/** A set's rings: outside its cards, inside its foils, the percentage in the middle. */
export function SetRings({ s }: { s: SetProgress }) {
  return (
    <Rings parts={[['cards', s.total ? s.owned / s.total : 0], ['foils', s.foilTotal ? s.foilOwned / s.foilTotal : 0]]}>
      {s.total > 0 && s.owned === s.total ? <Icon name="check" size={26} /> : <b>{s.pct}<small>%</small></b>}
    </Rings>
  )
}

/** "● Cards 218 / 370 ● Foils 100 / 370": the numbers and at the same time the key to the rings. */
export function SetCounts({ lang, s }: { lang: Lang; s: SetProgress }) {
  return (
    <>
      <span className="set-count"><i className="cards" />{t(lang, 'collection.cards', { owned: s.owned, total: s.total })}</span>
      <span className="set-count"><i className="foils" />{t(lang, 'collection.foils', { owned: s.foilOwned, total: s.foilTotal })}</span>
    </>
  )
}

/** What the set still costs, or that it is complete. */
export function setRest(lang: Lang, s: SetProgress) {
  if (s.total > 0 && s.owned === s.total) return t(lang, 'home.deckComplete')
  return s.missingEur != null ? t(lang, 'collection.missingEur', { eur: fmtEurAbout(lang, s.missingEur) }) : ''
}

/** Three cards that can stand for a set: Legends first, then the rarest. */
export function setFaces(cards: Card[], setId: string) {
  const rank = (c: Card) => (c.types.includes('Legend') ? 0 : c.rarity === 'Epic' ? 1 : c.rarity === 'Rare' ? 2 : 3)
  const names = new Set<string>()
  return cards
    .filter((c) => c.set === setId && c.image && !c.types.includes('Rune') && !c.types.includes('Battlefield'))
    .sort((a, b) => rank(a) - rank(b) || a.cn - b.cn)
    .filter((c) => !names.has(displayCardName(c)) && names.add(displayCardName(c)))
    .slice(0, 3)
}

/** The sets as tiles in their box's colours. A click opens the binder, one on a rarity opens it at that rarity. A Nexus
 *  Night set is a line in its base set's tile. */
export function SetShelf({ lang, sets, rarities, cards, onOpen }: {
  lang: Lang
  sets: SetProgress[]
  rarities: Record<string, RarityProgress[]>
  cards: Card[]
  onOpen: (id: string, rarity?: string) => void
}) {
  const byId = new Map(sets.map((s) => [s.id, s]))
  const tiles = sets.filter((s) => !s.id.endsWith(NEXUS) || !byId.has(s.id.slice(0, -NEXUS.length)))
  return (
    <div className="set-grid">
      {tiles.map((s, i) => {
        const nexus = byId.get(s.id + NEXUS)
        const [tone, second] = SET_RGB[s.id.split('-')[0]] ?? [PLAIN]
        const fan = hasSetArt(s.id) ? [] : setFaces(cards, s.id)
        return (
          <article key={s.id} data-set={s.id} className="set-tile" style={{ '--i': i, '--set': tone, '--set2': second ?? tone } as CSSProperties}>
            <div className="set-head">
              <SetRings s={s} />
              <div className="set-text">
                <small>{s.id}</small>
                <h3><button type="button" className="set-open" onClick={() => onOpen(s.id)}>{s.name}</button></h3>
                <SetCounts lang={lang} s={s} />
              </div>
              {fan.length > 0
                ? <span className="set-fan" aria-hidden>{fan.map((c) => <img key={c.id} src={cardThumb(c)} alt="" loading="lazy" decoding="async" />)}</span>
                : <SetEmblem setId={s.id} />}
            </div>
            <p className="set-money">{s.eur != null && <b>~{fmtEur(lang, s.eur)}</b>}<span>{setRest(lang, s)}</span></p>
            <div className="set-rarities">
              {(rarities[s.id] || []).map((r) => (
                <button key={r.rarity} type="button" className={raritySlug(r.rarity)} title={t(lang, 'collection.filterRarity', { rarity: r.rarity })} onClick={() => onOpen(s.id, r.rarity)}>
                  <span className="rarity-label">{r.rarity}</span>
                  <span className="rarity-track"><span style={{ width: `${r.total ? (r.owned / r.total) * 100 : 0}%` }} /></span>
                  <small>{r.owned} / {r.total}</small>
                </button>
              ))}
            </div>
            {nexus && (
              <button type="button" data-set={nexus.id} className="set-nexus" onClick={() => onOpen(nexus.id)}>
                <Rings parts={[['cards', nexus.total ? nexus.owned / nexus.total : 0]]}><SetEmblem setId={nexus.id} /></Rings>
                <b>Nexus Night</b>
                <small>{nexus.owned} / {nexus.total}</small>
                <span>{setRest(lang, nexus)}</span>
              </button>
            )}
          </article>
        )
      })}
    </div>
  )
}
