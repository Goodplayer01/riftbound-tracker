/** An event's player list to share: a picture for chats and the same as text with tabs, which a spreadsheet takes as
 *  columns. It holds what the event window shows at that moment, so its order and filter count. */
import { loadUrl, SHARE_BG, shareScale } from './deckScreenshot.ts'
import { t, type Lang } from './i18n.ts'

export type SheetRow = {
  name: string
  tag: string | null
  /** "21–17–2", empty without official matches */
  record: string
  /** "55 %" and how good that is (`wrClass`), "few" with too few matches to say much */
  rate: string
  rating: 'good' | 'ok' | 'meh' | 'bad' | 'few'
  /** what the player played last, and when ("19.12.") */
  legend?: { name: string; image: string | null }
  day?: string
  waiting: boolean
  me: boolean
}
export type EventSheet = {
  title: string
  when: string
  facts: string[]
  rows: SheetRow[]
  /** time of the export */
  asOf: string
}

const PAD = 40
const COL_W = 470
const COL_GAP = 26
const ROW_H = 38
const LEGEND_W = 80
const LEGEND_H = 128
const HEAD_H = 118
const LABEL_H = 24
const FOOT_H = 62

const FONT = '"Inter Variable", system-ui, sans-serif'
const MUTED = '#98989f'
const AMBER = '#ffb340'
const RATING = { good: '#30d158', ok: '#a3e38a', meh: '#ffb86b', bad: '#ff453a', few: MUTED }

/** The Legends of the list by how many players they had last, most played first. */
export function sheetLegends(rows: SheetRow[]) {
  const m = new Map<string, { name: string; image: string | null; n: number }>()
  for (const { legend } of rows) {
    if (!legend) continue
    const l = m.get(legend.name) ?? { ...legend, n: 0 }
    l.n++
    m.set(legend.name, l)
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
}

/** Columns and size of the picture in logical px, for `players` rows and `legends` Legends. */
export function sheetLayout(players: number, legends: number) {
  const cols = players > 120 ? 4 : players > 40 ? 3 : 2
  const width = PAD * 2 + cols * COL_W + (cols - 1) * COL_GAP
  const perLine = Math.floor((width - PAD * 2) / LEGEND_W)
  const strip = legends ? LABEL_H + Math.ceil(legends / perLine) * LEGEND_H + 14 : 0
  const lines = Math.ceil(players / cols)
  const top = PAD + HEAD_H + strip
  return { cols, lines, perLine, width, top, height: top + lines * ROW_H + FOOT_H }
}

export function sheetText(lang: Lang, s: EventSheet) {
  // One cell each; a space in front keeps a spreadsheet from reading a name like "=1+1" as a formula.
  const cell = (x: string) => x.replace(/\s+/g, ' ').replace(/^[=+@-]/, ' $&')
  const head = [t(lang, 'ev.player'), t(lang, 'ev.record'), t(lang, 'ev.rate'), t(lang, 'ev.lastLegend'), t(lang, 'ev.playedOn')]
  return [
    s.title,
    s.when,
    s.facts.join(' · '),
    '',
    head.join('\t'),
    ...s.rows.map((r) => [`${r.name}${r.tag ? `#${r.tag}` : ''}${r.waiting ? ` (${t(lang, 'ev.waiting')})` : ''}`, r.record, r.rate, r.legend?.name ?? '', r.day ?? ''].map(cell).join('\t')),
  ].join('\n')
}

/** PNG data URL, null when it cannot be drawn. */
export async function renderEventSheet(lang: Lang, s: EventSheet): Promise<string | null> {
  if (!s.rows.length) return null
  const legends = sheetLegends(s.rows)
  const art = new Map(await Promise.all(legends.map(async (l) => [l.name, await loadUrl(l.image)] as const)))
  await document.fonts.load(`700 20px ${FONT}`)
  const { lines, perLine, width, top, height } = sheetLayout(s.rows.length, legends.length)
  const scale = Math.min(2, shareScale(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.floor(width * scale)
  canvas.height = Math.floor(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.scale(scale, scale)
  ctx.imageSmoothingQuality = 'high'
  ctx.fillStyle = SHARE_BG
  ctx.fillRect(0, 0, width, height)
  ctx.textBaseline = 'alphabetic'

  /** Writes a text, cut with "…" when it is wider than `max`; answers how wide it got. */
  const write = (text: string, x: number, y: number, font: string, color: string, max = Infinity, align: CanvasTextAlign = 'left') => {
    ctx.font = `${font} ${FONT}`
    ctx.fillStyle = color
    ctx.textAlign = align
    let shown = text
    if (ctx.measureText(shown).width > max) {
      const chars = [...text]
      while (chars.length > 1 && ctx.measureText(`${chars.join('')}…`).width > max) chars.pop()
      shown = `${chars.join('').trimEnd()}…`
    }
    ctx.fillText(shown, x, y)
    return ctx.measureText(shown).width
  }
  const card = (name: string, x: number, y: number, w: number, h: number) => {
    ctx.save()
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, w * 0.08)
    ctx.clip()
    ctx.fillStyle = '#2c2c2e'
    ctx.fillRect(x, y, w, h)
    const img = art.get(name)
    if (img) ctx.drawImage(img, x, y, w, h)
    ctx.restore()
  }

  const inner = width - PAD * 2
  write(s.title, PAD, PAD + 26, '700 34px', '#fff', inner)
  write(s.when, PAD, PAD + 58, '500 17px', AMBER, inner)
  write(s.facts.join('  ·  '), PAD, PAD + 84, '500 16px', MUTED, inner)

  // Said right above: these are not the decks of this event.
  if (legends.length) write(t(lang, 'ev.field'), PAD, PAD + HEAD_H + 6, '600 14px', MUTED)
  legends.forEach((l, i) => {
    const x = PAD + (i % perLine) * LEGEND_W
    const y = PAD + HEAD_H + LABEL_H + Math.floor(i / perLine) * LEGEND_H
    card(l.name, x, y, 60, 84)
    write(`${l.n}×`, x + 30, y + 102, '700 15px', '#fff', LEGEND_W, 'center')
    write(l.name, x + 30, y + 117, '500 11.5px', MUTED, LEGEND_W - 6, 'center')
  })

  s.rows.forEach((r, i) => {
    const x = PAD + Math.floor(i / lines) * (COL_W + COL_GAP)
    const y = top + (i % lines) * ROW_H
    const base = y + 24
    ctx.beginPath()
    ctx.roundRect(x, y + 1, COL_W, ROW_H - 3, 9)
    ctx.fillStyle = r.me ? 'rgb(255 159 10 / .2)' : 'rgb(255 255 255 / .045)'
    ctx.fill()
    // The record is never cut, the name takes what is left.
    const w = write(r.name, x + 12, base, '600 15px', '#fff', r.record ? 168 : 250)
    const left = (r.record ? 172 : 254) - w
    const small = r.waiting ? t(lang, 'ev.waiting') : r.tag ? `#${r.tag}` : ''
    if (small && left > 34) write(small, x + 12 + w + 4, base, '500 12px', MUTED, left)
    if (r.record) {
      write(r.record, x + 256, base, '600 14.5px', '#fff', 80, 'right')
      write(r.rate, x + 306, base, '600 13.5px', RATING[r.rating], 60, 'right')
    } else write('–', x + 306, base, '500 14px', MUTED, 40, 'right')
    if (r.legend) {
      card(r.legend.name, x + 322, y + 4, 21, 29)
      write(r.legend.name, x + 351, base, '500 14px', '#fff', COL_W - 351 - 8)
    }
  })

  const foot = height - 26
  const right = write(`${t(lang, 'ev.asOf', { time: s.asOf })} · Deakrix Riftbound Tracker`, width - PAD, foot, '500 13.5px', MUTED, inner / 2, 'right')
  write(t(lang, 'ev.sheetNote'), PAD, foot, '500 13.5px', MUTED, inner - right - 24)
  return canvas.toDataURL('image/png')
}
