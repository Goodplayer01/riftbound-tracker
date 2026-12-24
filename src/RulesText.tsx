import type { ReactNode } from 'react'
import type { Card } from './types'

/** Resolve public/ assets against the page URL (Electron loadFile + asar).
 *  Never append ?query — Chromium file:// / asar lookups treat the query as
 *  part of the path and break every domain icon. Cache-bust is unnecessary
 *  because updates replace the whole asar. Matches cards.json / prices.json. */
export function publicAsset(rel: string) {
  return new URL(rel, window.location.href).href
}

export const RUNE_ICON: Record<string, string> = {
  Fury: publicAsset('domains/fury.svg'),
  Calm: publicAsset('domains/calm.svg'),
  Mind: publicAsset('domains/mind.svg'),
  Body: publicAsset('domains/body.svg'),
  Order: publicAsset('domains/order.svg'),
  C: publicAsset('domains/chaos.svg'),
}

/** Bracket shorthand from the rules bake → printed symbols. Unknown brackets stay text. */
function ruleSymbol(token: string, key: number): ReactNode {
  if (token === 'S') {
    return <img key={key} className="rb-sym rb-might" src={publicAsset('symbols/might.svg')} alt="" title="Might" />
  }
  if (token === 'A') {
    return <img key={key} className="rb-sym" src={publicAsset('symbols/wild.svg')} alt="" title="Any domain" />
  }
  if (token === 'T') {
    return <img key={key} className="rb-sym" src={publicAsset('symbols/exhaust.svg')} alt="" title="Exhaust" />
  }
  const rune = RUNE_ICON[token]
  if (rune) {
    const label = token === 'C' ? 'Chaos' : token
    return <img key={key} className="rb-sym rb-rune" src={rune} alt="" title={label} />
  }
  if (/^\d{1,2}$/.test(token)) {
    return <span key={key} className="rb-energy" title="Energy">{token}</span>
  }
  return null
}

/** A card's Power cost as rune symbols, "2× Fury/Mind" for a card of two domains (either one pays). */
export function powerText(c: Card) {
  const runes = c.domains.map((d) => `[${d === 'Chaos' ? 'C' : d}]`)
  if (!c.power) return ''
  return runes.length === 1 ? runes[0].repeat(c.power) : `${c.power}× ${runes.join('/') || '[A]'}`
}

/** Rules text with its bracket shorthand drawn as the printed symbols. */
export function RulesText({ text }: { text: string }) {
  const parts: ReactNode[] = []
  const re = /\[([^\]]+)\]/g
  let last = 0
  let n = 0
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0
    if (i > last) parts.push(text.slice(last, i))
    const sym = ruleSymbol(m[1], n)
    n += 1
    parts.push(sym ?? m[0])
    last = i + m[0].length
  }
  if (last < text.length) parts.push(text.slice(last))
  return <>{parts}</>
}
