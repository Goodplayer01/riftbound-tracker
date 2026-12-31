import { useId, type CSSProperties } from 'react'
import { publicAsset } from './RulesText'
import type { Card } from './types'

/** Official Display / box art under public/sets/{CODE}.png (Riot Merch). */
const SET_ART_IDS = new Set(['OGN', 'OGS', 'SFD', 'UNL', 'VEN', 'RAD'])
/** False while a set only has the emblem with its code. */
export const hasSetArt = (setId: string) => SET_ART_IDS.has(setId) || setId === 'PROMO' || setId.endsWith('-NN')

/** Colours of the set tags and tiles, taken from each set's display box (light tones, so the code reads on dark and
 *  amber backgrounds): [main, second] where a box has two (on a tag the second one colours the border and blends into
 *  the fill). Nexus Night sets ("OGN-NN") use their base set's colours; unknown sets keep the amber tag. */
export const SET_RGB: Record<string, [string, string?]> = {
  OGN: ['129 140 248'], // Origins: navy box (indigo, so it does not look like the blue Errata pill)
  OGS: ['148 170 196'], // Proving Grounds: slate box
  SFD: ['244 238 228', '240 90 90'], // Spiritforged: white and red box
  UNL: ['192 132 252'], // Unleashed: purple box
  VEN: ['110 231 150', '248 90 110'], // Vendetta: green and red box
  RAD: ['103 232 249'], // Radiance: sky blue box (cyan, apart from Errata)
}

/** Set code pill next to the card name; full set name on hover. */
export function SetBadge({ c }: { c: Card }) {
  if (!c.set) return null
  const tones = SET_RGB[c.set.split('-')[0]]
  const style = tones ? ({ '--set-rgb': tones[0], '--set-rgb2': tones[1] ?? tones[0] } as CSSProperties) : undefined
  return (
    <span className={`ban-badge set-badge${tones ? ' set-tinted' : ''}`} style={style} title={c.setName || c.set}>
      {c.set}
    </span>
  )
}

/** Binder art of a set: its display box, or for sets without one an emblem: the Nexus Night sets (hex night sky with
 *  moon and gem, the base set's code on a ribbon, so OGN-NN and RAD-NN tell apart at a glance), the Promos set (a gold
 *  medal with a star), and any new set until its box is out (its code on a plain hex). The emblems are drawn for the
 *  app, not Riot artwork. */
export function SetEmblem({ setId }: { setId: string }) {
  // Gradient ids must be unique per instance: several emblems share one page.
  const uid = useId().replace(/:/g, '')
  if (SET_ART_IDS.has(setId)) {
    return (
      <img
        className="binder-set-art"
        src={publicAsset(`sets/${setId}.png`)}
        alt=""
        loading="lazy"
        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
      />
    )
  }
  if (setId === 'PROMO') return <PromoEmblem uid={uid} />
  if (setId.endsWith('-NN')) return <NexusEmblem uid={uid} code={setId.split('-')[0]} />
  return <PlainEmblem uid={uid} code={setId} />
}

function PlainEmblem({ uid, code }: { uid: string; code: string }) {
  const id = (n: string) => `${n}-${uid}`
  return (
    <svg className="binder-set-art" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label={code}>
      <defs>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe6a8" />
          <stop offset=".5" stopColor="#e0a64a" />
          <stop offset="1" stopColor="#8a5a1c" />
        </linearGradient>
        <radialGradient id={id('face')} cx="50%" cy="30%" r="75%">
          <stop offset="0" stopColor="#4b4b54" />
          <stop offset="1" stopColor="#1c1c20" />
        </radialGradient>
      </defs>
      <path d="M48 3 87 25.5v45L48 93 9 70.5v-45Z" fill={`url(#${id('rim')})`} />
      <path d="M48 8.5 82 28v40L48 87.5 14 68V28Z" fill={`url(#${id('face')})`} />
      <text x="48" y="57" textAnchor="middle" fontFamily="system-ui, Segoe UI, sans-serif" fontWeight="800" fontSize={code.length > 4 ? 16 : 25} letterSpacing=".5" fill="#ffe6a8">{code}</text>
    </svg>
  )
}

function NexusEmblem({ uid, code }: { uid: string; code: string }) {
  const id = (n: string) => `${n}-${uid}`
  return (
    <svg className="binder-set-art" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label={`${code} Nexus Night`}>
      <defs>
        <radialGradient id={id('sky')} cx="50%" cy="34%" r="70%">
          <stop offset="0" stopColor="#4a33a0" />
          <stop offset=".55" stopColor="#21175a" />
          <stop offset="1" stopColor="#0c0a24" />
        </radialGradient>
        <linearGradient id={id('rim')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe6a8" />
          <stop offset=".5" stopColor="#e0a64a" />
          <stop offset="1" stopColor="#8a5a1c" />
        </linearGradient>
        <linearGradient id={id('gem')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c6f6ff" />
          <stop offset=".5" stopColor="#5cc2ec" />
          <stop offset="1" stopColor="#5a45d6" />
        </linearGradient>
        <radialGradient id={id('glow')} cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#7fe3ff" stopOpacity=".6" />
          <stop offset="1" stopColor="#7fe3ff" stopOpacity="0" />
        </radialGradient>
        <mask id={id('moon')}>
          <circle cx="67" cy="25" r="9" fill="#fff" />
          <circle cx="62.5" cy="21.5" r="8.2" fill="#000" />
        </mask>
      </defs>
      <path d="M48 3 87 25.5v45L48 93 9 70.5v-45Z" fill={`url(#${id('rim')})`} />
      <path d="M48 8.5 82 28v40L48 87.5 14 68V28Z" fill={`url(#${id('sky')})`} />
      {/* Stars */}
      <g fill="#fff">
        <circle cx="27" cy="31" r="1.1" opacity=".9" />
        <circle cx="35" cy="21" r=".8" opacity=".7" />
        <circle cx="72" cy="44" r=".9" opacity=".8" />
        <circle cx="23" cy="47" r=".7" opacity=".6" />
        <path d="M30 39l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9Z" opacity=".85" />
      </g>
      <circle cx="67" cy="25" r="9" fill="#ffe9b0" mask={`url(#${id('moon')})`} />
      {/* Nexus crystal */}
      <circle cx="48" cy="45" r="19" fill={`url(#${id('glow')})`} />
      <path d="M48 27 58 45 48 61 38 45Z" fill={`url(#${id('gem')})`} stroke="#e9fbff" strokeOpacity=".7" strokeWidth="1" />
      <path d="M48 27 52 45 48 61 44 45Z" fill="#fff" opacity=".28" />
      {/* Set code ribbon */}
      <path d="M17 64h62l-4 6 4 6H17l4-6Z" fill={`url(#${id('rim')})`} />
      <path d="M20 65.5h56l-3 4.5 3 4.5H20l3-4.5Z" fill="#1a1238" />
      <text x="48" y="73.2" textAnchor="middle" fontFamily="system-ui, Segoe UI, sans-serif" fontWeight="800" fontSize="10" letterSpacing="1" fill="#ffe6a8">{code}</text>
    </svg>
  )
}

function PromoEmblem({ uid }: { uid: string }) {
  const id = (n: string) => `${n}-${uid}`
  return (
    <svg className="binder-set-art" viewBox="0 0 96 96" width="96" height="96" role="img" aria-label="Promos">
      <defs>
        <linearGradient id={id('gold')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff0bf" />
          <stop offset=".5" stopColor="#e6ac4d" />
          <stop offset="1" stopColor="#94601d" />
        </linearGradient>
        <radialGradient id={id('face')} cx="50%" cy="35%" r="70%">
          <stop offset="0" stopColor="#ff9f6b" />
          <stop offset=".55" stopColor="#c4462f" />
          <stop offset="1" stopColor="#5e1a1f" />
        </radialGradient>
        <linearGradient id={id('foil')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffd9ec" />
          <stop offset=".35" stopColor="#dbe6ff" />
          <stop offset=".65" stopColor="#d4fbef" />
          <stop offset="1" stopColor="#fff1c6" />
        </linearGradient>
      </defs>
      {/* Ribbon tails */}
      <path d="M30 58 22 88l10-5 6 9 7-30Z" fill="#9b2c2c" />
      <path d="M66 58l8 30-10-5-6 9-7-30Z" fill="#7a2222" />
      {/* Medal: gold rim with notches, red face */}
      <circle cx="48" cy="42" r="34" fill={`url(#${id('gold')})`} />
      <circle cx="48" cy="42" r="28" fill={`url(#${id('face')})`} stroke="#3a0f12" strokeOpacity=".35" />
      <circle cx="48" cy="42" r="31" fill="none" stroke="#fff3c9" strokeOpacity=".5" strokeDasharray="2 3.2" />
      {/* Iridescent star, the same colours as the Foil pill */}
      <path d="M48 20l6.2 13.2 14.4 1.7-10.7 9.8 2.9 14.3L48 51.9 35.2 59l2.9-14.3-10.7-9.8 14.4-1.7Z" fill={`url(#${id('foil')})`} stroke="#fff" strokeOpacity=".8" strokeWidth="1" />
      <text x="48" y="67" textAnchor="middle" fontFamily="system-ui, Segoe UI, sans-serif" fontWeight="800" fontSize="8.5" letterSpacing="1.2" fill="#fff0bf">PROMO</text>
    </svg>
  )
}
