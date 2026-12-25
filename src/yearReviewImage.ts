/** The picture of the year to share: its digits as windows onto the user's cards, one card and a few numbers. It leaves
 *  the PC, so nothing on it names a player, a store or an amount of money (`YearFact` has none of them). */
import { loadUrl, SHARE_BG } from './deckScreenshot'
import { t, type Lang } from './i18n'
import { publicAsset } from './RulesText'
import type { YearFact, YearReview } from './yearReview'

const W = 1080
const H = 1350
const PAD = 76
const FONT = '"Inter Variable", system-ui, sans-serif'
const MUTED = 'rgb(255 255 255 / .62)'

/** "Platz 1", "1st place". */
export function placeText(lang: Lang, n: number) {
  const ending: Partial<Record<Intl.LDMLPluralRule, string>> = { one: 'st', two: 'nd', few: 'rd' }
  return t(lang, 'year.place', { n: lang === 'de' ? n : `${n}${ending[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)] ?? 'th'}` })
}

/** A number of the year and what it counts: "19" + "Matches", "Platz 1" + "von 12". */
export function factText(lang: Lang, f: YearFact): [string, string] {
  if (f.key === 'place') return [placeText(lang, f.n), t(lang, 'year.placeOf', { n: f.of ?? 0 })]
  const n = f.n.toLocaleString(lang === 'de' ? 'de-DE' : 'en-GB')
  return [f.key === 'winRate' ? `${n} %` : n, t(lang, `year.fact.${f.key}`)]
}

/** The largest font size up to `max` at which every text fits the width. */
function fit(ctx: CanvasRenderingContext2D, weight: number, texts: string[], width: number, max: number) {
  ctx.font = `${weight} ${max}px ${FONT}`
  return Math.floor(max * Math.min(1, ...texts.map((x) => width / ctx.measureText(x).width)))
}

/** Numbers with what they count below them, as big as their column lets them be. */
function drawNumbers(ctx: CanvasRenderingContext2D, list: [string, string][], cols: number, x: number, y: number, w: number, h: number, max: number) {
  const colW = w / cols
  const rowH = h / Math.ceil(list.length / cols)
  const big = fit(ctx, 780, list.map(([n]) => n), colW - 20, max)
  const small = fit(ctx, 550, list.map(([, what]) => what), colW - 20, 16 + max * 0.14)
  list.forEach(([n, what], i) => {
    const cx = x + (i % cols) * colW
    const cy = y + rowH * (Math.floor(i / cols) + 0.5) + big * 0.36 - small * 0.78
    ctx.fillStyle = '#fff'
    ctx.font = `780 ${big}px ${FONT}`
    ctx.letterSpacing = `${-big * 0.04}px`
    ctx.fillText(n, cx - big * 0.04, cy)
    ctx.fillStyle = MUTED
    ctx.font = `550 ${small}px ${FONT}`
    ctx.letterSpacing = '0px'
    ctx.fillText(what, cx, cy + small * 1.56)
  })
}

/** PNG data URL, null when it cannot be drawn. */
export async function renderYearImage(review: YearReview, lang: Lang): Promise<string | null> {
  const digits = [...String(review.year)]
  const { lights, facts, top } = review
  const [card, icon, ...art] = await Promise.all([top?.image, publicAsset('icon.png'), ...digits.map((_, i) => lights[i % lights.length]?.image)].map(loadUrl))
  await document.fonts.load(`800 100px ${FONT}`)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null

  // The card's colours as light over the upper part.
  ctx.fillStyle = SHARE_BG
  ctx.fillRect(0, 0, W, H)
  if (card) {
    ctx.filter = 'blur(90px) saturate(170%)'
    ctx.globalAlpha = 0.5
    ctx.drawImage(card, -140, -260, W + 280, ((W + 280) * card.height) / card.width)
    ctx.filter = 'none'
    ctx.globalAlpha = 1
    const fade = ctx.createLinearGradient(0, 380, 0, H - 160)
    fade.addColorStop(0, `${SHARE_BG}00`)
    fade.addColorStop(1, SHARE_BG)
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, W, H)
  }

  ctx.fillStyle = '#fff'
  ctx.font = `650 44px ${FONT}`
  ctx.letterSpacing = '-1px'
  ctx.fillText(t(lang, 'year.mine'), PAD, 118)

  // Each digit is a window onto one card.
  const size = fit(ctx, 800, [digits.join('')], W - PAD * 2, 600)
  const cap = Math.ceil(size * 0.74)
  let x = PAD - size * 0.03
  digits.forEach((d, i) => {
    const o = document.createElement('canvas').getContext('2d')!
    ctx.font = `800 ${size}px ${FONT}`
    ctx.letterSpacing = '0px'
    const w = Math.ceil(ctx.measureText(d).width)
    o.canvas.width = w
    o.canvas.height = cap
    o.font = ctx.font
    o.fillStyle = '#8e8e93'
    o.fillText(d, 0, cap - 2)
    o.globalCompositeOperation = 'source-atop'
    const img = art[i]
    // The upper part of the card, above its text.
    if (img) o.drawImage(img, img.width * 0.22, img.height * 0.045, img.width * 0.56, (img.width * 0.56 * cap) / w, 0, 0, w, cap)
    const shine = o.createLinearGradient(0, 0, 0, cap)
    shine.addColorStop(0, 'rgb(255 255 255 / .16)')
    shine.addColorStop(1, 'rgb(255 255 255 / .04)')
    o.fillStyle = shine
    o.fillRect(0, 0, w, cap)
    ctx.drawImage(o.canvas, x, 160)
    x += w
  })

  // The card with the first numbers beside it, more than four go on in a row below. Without a card they get its place.
  const texts = facts.map((f) => factText(lang, f))
  const y = 160 + cap + 86
  if (!card) drawNumbers(ctx, texts, 2, PAD, y, W - PAD * 2, 620, 120)
  else {
    const below = texts.length > 4 ? texts.splice(3) : []
    const cardW = below.length ? 384 : 460
    const cardH = Math.round((cardW * 1039) / 744)
    ctx.save()
    ctx.translate(PAD + 14 + cardW / 2, y + cardH / 2)
    ctx.rotate(-0.06)
    ctx.beginPath()
    ctx.roundRect(-cardW / 2, -cardH / 2, cardW, cardH, 18)
    ctx.shadowColor = 'rgb(0 0 0 / .6)'
    ctx.shadowBlur = 70
    ctx.shadowOffsetY = 30
    ctx.fill()
    ctx.shadowColor = 'transparent'
    ctx.clip()
    ctx.drawImage(card, -cardW / 2, -cardH / 2, cardW, cardH)
    ctx.restore()
    const left = PAD + cardW + 96
    drawNumbers(ctx, texts, 1, left, y, W - PAD - left, cardH, 104)
    if (below.length) drawNumbers(ctx, below, below.length, PAD, y + cardH + 38, W - PAD * 2, 128, 62)
  }

  const foot = H - 62
  if (icon) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(PAD + 26, foot - 20, 26, 0, 2 * Math.PI)
    ctx.clip()
    ctx.drawImage(icon, PAD, foot - 46, 52, 52)
    ctx.restore()
  }
  ctx.fillStyle = '#fff'
  ctx.font = `600 26px ${FONT}`
  ctx.fillText('Deakrix Riftbound Tracker', PAD + (icon ? 70 : 0), foot - 11)
  ctx.fillStyle = MUTED
  ctx.font = `500 24px ${FONT}`
  ctx.textAlign = 'right'
  ctx.fillText(t(lang, 'year.asOf', { date: longDay(lang, review.today) }), W - PAD, foot - 11)
  return canvas.toDataURL('image/png')
}

/** "24. Dezember 2026" */
export function longDay(lang: Lang, day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}
