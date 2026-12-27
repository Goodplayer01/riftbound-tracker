/**
 * The app's own icon set, drawn for it on a 24 px grid. The rules that keep it one family:
 * - 1.8 px outline with round ends; the plain signs (plus, check, x, chevrons: `BOLD`) get 2.3 px.
 * - One soft area per icon (`TONE`, the text colour at 22 %) for its body, so it still reads at 12 px.
 * - Cards are upright with the proportions of a real card. Deck, binder, sale, lending and the test hand
 *   are all built from that card.
 */
const TONE = 'fill="currentColor" fill-opacity=".22" stroke="none"'
const SOLID = 'fill="currentColor" stroke="none"'

/** Outline that is also the soft area. */
const body = (d: string) => `<path d="${d}" ${TONE} /><path d="${d}" />`
const line = (d: string) => `<path d="${d}" />`
const tone = (d: string) => `<path d="${d}" ${TONE} />`
const dot = (x: number, y: number, r = 1.3) => `<circle cx="${x}" cy="${y}" r="${r}" ${SOLID} />`

const TRAY = 'M4 14.5V17a3.5 3.5 0 0 0 3.5 3.5h9A3.5 3.5 0 0 0 20 17v-2.5'
const SHEET = 'M13.5 3h-6A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5v-10z'
const FOLD = 'M13.5 3v3.5a2 2 0 0 0 2 2H19'
const LENS = 'M4 10.75a6.75 6.75 0 1 1 13.5 0 6.75 6.75 0 0 1-13.5 0z'

const PATHS = {
  // Tabs and places
  'house': body('M4 11.4a2.5 2.5 0 0 1 .9-1.92l5.5-4.6a2.5 2.5 0 0 1 3.2 0l5.5 4.6a2.5 2.5 0 0 1 .9 1.92V18a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 18z') + line('M9.5 20.2v-4.7a2.5 2.5 0 0 1 5 0v4.7'),
  'binder': line('M7.5 3H17a2.5 2.5 0 0 1 2.5 2.5v13A2.5 2.5 0 0 1 17 21H7.5A2.5 2.5 0 0 1 5 18.5v-13A2.5 2.5 0 0 1 7.5 3z') + line('M3 8h4M3 16h4') + body('M11.4 7h3.2A1.4 1.4 0 0 1 16 8.4v7.2a1.4 1.4 0 0 1-1.4 1.4h-3.2a1.4 1.4 0 0 1-1.4-1.4V8.4A1.4 1.4 0 0 1 11.4 7z'),
  'cards-grid': body('M6 3h3a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z') + line('M15 3h3a2 2 0 0 1 2 2v3.5a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z') + line('M6 13.5h3a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3.5a2 2 0 0 1 2-2z') + body('M15 13.5h3a2 2 0 0 1 2 2V19a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3.5a2 2 0 0 1 2-2z'),
  'card-coin': line('M8.5 20.5H6.5A2.5 2.5 0 0 1 4 18V5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5v2') + body('M10.5 16a5 5 0 1 1 10 0 5 5 0 0 1-10 0z') + line('M15.5 14.2v3.6'),
  'deck': line('M9 6.2 5.1 7.25a2.2 2.2 0 0 0-1.55 2.7l2.5 9.3a2.2 2.2 0 0 0 2.7 1.55l4.9-1.3') + body('M11.2 3.3h7.1a2.2 2.2 0 0 1 2.2 2.2v11.1a2.2 2.2 0 0 1-2.2 2.2h-7.1A2.2 2.2 0 0 1 9 16.6V5.5a2.2 2.2 0 0 1 2.2-2.2z') + `<path d="m14.75 8.2 2 2.85-2 2.85-2-2.85z" ${SOLID} />`,
  'trophy': body('M7 3.5h10v6a5 5 0 0 1-10 0z') + line('M7 5.5H3.8c0 3.2 1.3 5 3.6 5.3M17 5.5h3.2c0 3.2-1.3 5-3.6 5.3M12 14.5v3M8 20.5h8M9.3 20.3c.2-1.8 1.2-2.8 2.7-2.8s2.5 1 2.7 2.8'),
  'lend': body('M12.3 2.8h4.4a1.8 1.8 0 0 1 1.8 1.8v6a1.8 1.8 0 0 1-1.8 1.8h-4.4a1.8 1.8 0 0 1-1.8-1.8v-6a1.8 1.8 0 0 1 1.8-1.8z') + line('M2.8 14.8h2.7c1.3 0 2.3.4 3.2 1.1l.6.5h3.3a1.65 1.65 0 0 1 0 3.3H9.8M14.1 18.2l4.6-2.7a1.65 1.65 0 0 1 1.8 2.75l-4.7 3a5 5 0 0 1-2.7.8H8.7c-1.2 0-2-.2-3-.7l-2.9-1.4'),
  'calendar': tone('M6.5 5h11a3 3 0 0 1 3 3v2.3h-17V8a3 3 0 0 1 3-3z') + line('M6.5 5h11a3 3 0 0 1 3 3v9.5a3 3 0 0 1-3 3h-11a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3zM3.5 10.3h17M8 2.8v4M16 2.8v4') + dot(15.8, 15.5, 1.6),
  'book-open': tone('M12 6.5c1.8-1.5 4.4-2 7.5-2a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1c-3.1 0-5.7.5-7.5 2z') + line('M12 6.5c-1.8-1.5-4.4-2-7.5-2a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1c3.1 0 5.7.5 7.5 2 1.8-1.5 4.4-2 7.5-2a1 1 0 0 0 1-1v-12a1 1 0 0 0-1-1c-3.1 0-5.7.5-7.5 2zM12 6.5v14'),
  'database': body('M4.5 6c0-1.65 3.36-3 7.5-3s7.5 1.35 7.5 3-3.36 3-7.5 3-7.5-1.35-7.5-3z') + line('M4.5 6v12c0 1.65 3.36 3 7.5 3s7.5-1.35 7.5-3V6M4.5 12c0 1.65 3.36 3 7.5 3s7.5-1.35 7.5-3'),
  'map-pin': body('M12 21.3c-1.3 0-7.5-5.6-7.5-11.1a7.5 7.5 0 0 1 15 0c0 5.5-6.2 11.1-7.5 11.1z') + line('M9.5 10.2a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0z'),
  'map-pinned': body('M12 16.7c-1 0-5.5-4.2-5.5-8.3a5.5 5.5 0 0 1 11 0c0 4.1-4.5 8.3-5.5 8.3z') + dot(12, 8.4, 1.6) + line('M6 14.9c-1.9.6-3 1.5-3 2.5 0 2 4 3.6 9 3.6s9-1.6 9-3.6c0-1-1.1-1.9-3-2.5'),
  'globe': tone('M12 3c2.3 0 4 4 4 9s-1.7 9-4 9-4-4-4-9 1.7-9 4-9z') + line('M3 12a9 9 0 1 1 18 0 9 9 0 0 1-18 0zM12 3c2.3 0 4 4 4 9s-1.7 9-4 9-4-4-4-9 1.7-9 4-9zM3 12h18'),
  'users': body('M5.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0z') + body('M2.8 19.3c0-3.2 2.7-5.1 6.2-5.1s6.2 1.9 6.2 5.1a.7.7 0 0 1-.7.7h-11a.7.7 0 0 1-.7-.7z') + line('M15.6 4.7a3.5 3.5 0 0 1 0 6.6M18 14.7c2 .8 3.2 2.4 3.2 4.6'),

  // Cards and play
  'card-plus': tone('M6.5 3h7A2.5 2.5 0 0 1 16 5.5V11.8a5.7 5.7 0 0 0-4.7 5.7c0 1.1.3 2.1.8 3H6.5A2.5 2.5 0 0 1 4 18V5.5A2.5 2.5 0 0 1 6.5 3z') + line('M10.5 20.5h-4A2.5 2.5 0 0 1 4 18V5.5A2.5 2.5 0 0 1 6.5 3h7A2.5 2.5 0 0 1 16 5.5V11M17 14v7M13.5 17.5h7'),
  'card-missing': `<path d="M8 3h8a2.5 2.5 0 0 1 2.5 2.5v13A2.5 2.5 0 0 1 16 21H8a2.5 2.5 0 0 1-2.5-2.5v-13A2.5 2.5 0 0 1 8 3z" stroke-dasharray="3.39 3.4" stroke-dashoffset="-2.3" />` + `<path d="m12 8.3 2.6 3.7-2.6 3.7L9.4 12z" ${SOLID} />`,
  'hand': line('M8 5.4 3.9 7a1.7 1.7 0 0 0-1 2.2l3.9 9.7a1.7 1.7 0 0 0 1.9 1M16 5.4 20.1 7a1.7 1.7 0 0 1 1 2.2l-3.9 9.7a1.7 1.7 0 0 1-1.9 1') + body('M9.8 3h4.4A1.8 1.8 0 0 1 16 4.8v12.6a1.8 1.8 0 0 1-1.8 1.8H9.8A1.8 1.8 0 0 1 8 17.4V4.8A1.8 1.8 0 0 1 9.8 3z'),
  'swords': line('m12 8.7 5.2-5.2h3.3v3.3L15.3 12M8.7 12l-1.1 1.1 3.3 3.3 1.1-1.1M7 12.5l4.5 4.5M8.1 15.9 4 20') + body('M3.5 3.5h3.3l9.6 9.6-3.3 3.3-9.6-9.6z') + line('m17 12.5-4.5 4.5M15.9 15.9 20 20'),
  'match-log': line('M4 6h16M4 12h7M4 18h4.5') + body('m12.3 19.7.6-3.1 5.7-5.7a1.77 1.77 0 0 1 2.5 2.5l-5.7 5.7z'),
  'shuffle': line('M3.5 17.5h1.8c5.7 0 6.7-11 13.2-11h1.8M3.5 6.5h1.8c2.1 0 3.6 1.5 4.8 3.3M13.5 14.3c1.2 1.8 2.8 3.2 5 3.2h1.8M17.7 3.5l3 3-3 3M17.7 14.5l3 3-3 3'),
  'package': tone('m12 3 8 4.3-8 4.4-8-4.4z') + line('M10.9 3.6 5.2 6.66A2.3 2.3 0 0 0 4 8.7v6.6a2.3 2.3 0 0 0 1.2 2.03l5.7 3.07a2.3 2.3 0 0 0 2.2 0l5.7-3.07A2.3 2.3 0 0 0 20 15.3V8.7a2.3 2.3 0 0 0-1.2-2.04L13.1 3.6a2.3 2.3 0 0 0-2.2 0zM4.4 7.5l7.6 4.2 7.6-4.2M12 11.7v8.9'),
  'sparkle': `<path d="M12 2.5c1 5.6 3.9 8.5 9.5 9.5-5.6 1-8.5 3.9-9.5 9.5-1-5.6-3.9-8.5-9.5-9.5 5.6-1 8.5-3.9 9.5-9.5z" ${SOLID} />`,

  // Money and lists
  'heart': body('M12 20.5S3 15.4 3 9.2A4.9 4.9 0 0 1 12 6.6a4.9 4.9 0 0 1 9 2.6c0 6.2-9 11.3-9 11.3z'),
  'bell': body('M6 10a6 6 0 0 1 12 0c0 3.2.8 4.9 1.8 6.1.5.6.1 1.4-.7 1.4H4.9c-.8 0-1.2-.8-.7-1.4C5.2 14.9 6 13.2 6 10z') + line('M12 2.5V4M10 20.8a2.5 2.5 0 0 0 4 0'),
  'tag': body('M12.6 3.5H19A1.5 1.5 0 0 1 20.5 5v6.4a2.5 2.5 0 0 1-.73 1.77l-6.9 6.9a2.5 2.5 0 0 1-3.54 0l-5.4-5.4a2.5 2.5 0 0 1 0-3.54l6.9-6.9a2.5 2.5 0 0 1 1.77-.73z') + dot(16, 8, 1.5),
  'trending-up': tone('m3 17 5.5-5.5 4 4L21 7v11.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z') + line('m3 17 5.5-5.5 4 4L21 7M15.5 6.5H21V12'),
  'chart-column': body('M5 12.5h1.5A1.5 1.5 0 0 1 8 14v5a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19v-5A1.5 1.5 0 0 1 5 12.5z') + body('M11.25 3.5h1.5a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5h-1.5a1.5 1.5 0 0 1-1.5-1.5V5a1.5 1.5 0 0 1 1.5-1.5z') + body('M17.5 8.5H19a1.5 1.5 0 0 1 1.5 1.5v9a1.5 1.5 0 0 1-1.5 1.5h-1.5A1.5 1.5 0 0 1 16 19v-9a1.5 1.5 0 0 1 1.5-1.5z'),
  'sold': body('M19.67 15.18A3.55 3.55 0 0 1 15.18 19.67A3.55 3.55 0 0 1 8.82 19.67A3.55 3.55 0 0 1 4.33 15.18A3.55 3.55 0 0 1 4.33 8.82A3.55 3.55 0 0 1 8.82 4.33A3.55 3.55 0 0 1 15.18 4.33A3.55 3.55 0 0 1 19.67 8.82A3.55 3.55 0 0 1 19.67 15.18z') + line('m8.3 12.3 2.6 2.6 4.9-5.2'),
  'list-x': line('M4 6h16M4 12h8M4 18h6.5M15 13.5l5.5 5.5M20.5 13.5 15 19'),

  // Files
  'upload': tone(`${TRAY}z`) + line(TRAY) + line('M12 15.5V3.8M7.5 8.3 12 3.8l4.5 4.5'),
  'download': tone(`${TRAY}z`) + line(TRAY) + line('M12 3.5v11.7M7.5 10.7l4.5 4.5 4.5-4.5'),
  'file-down': body(SHEET) + line(FOLD) + line('M12 11.5v5.7M9.4 14.7l2.6 2.6 2.6-2.6'),
  'file-up': body(SHEET) + line(FOLD) + line('M12 17.5v-5.7M9.4 14.3l2.6-2.6 2.6 2.6'),
  'folder-open': line('M3 17.7V6.5A2.5 2.5 0 0 1 5.5 4h3.1a2 2 0 0 1 1.6.8l.9 1.2a2 2 0 0 0 1.6.8h4.8A2.5 2.5 0 0 1 20 9.3v1.2') + body('M7.6 10.5h12a1.6 1.6 0 0 1 1.5 2.1l-1.9 5.8a2.3 2.3 0 0 1-2.2 1.6H5a2 2 0 0 1-1.9-2.6l2.3-5.3a2.3 2.3 0 0 1 2.2-1.6z'),
  'image-down': tone('m3.5 16 4-4a2 2 0 0 1 2.8 0l3.2 3.2V20H6a2.5 2.5 0 0 1-2.5-2.5z') + line('M12 20H6a2.5 2.5 0 0 1-2.5-2.5v-11A2.5 2.5 0 0 1 6 4h12a2.5 2.5 0 0 1 2.5 2.5V11M3.5 16l4-4a2 2 0 0 1 2.8 0l2.4 2.4M17.5 14v6.7M14.8 18.2l2.7 2.7 2.7-2.7') + dot(14.8, 8.6, 1.5),
  'copy': body('M11 8.5h7a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-7A2.5 2.5 0 0 1 8.5 18v-7A2.5 2.5 0 0 1 11 8.5z') + line('M5.5 15.5a2 2 0 0 1-2-2V6A2.5 2.5 0 0 1 6 3.5h7.5a2 2 0 0 1 2 2'),
  'trash': body('m6 6.5.75 11.7A2.5 2.5 0 0 0 9.25 20.5h5.5a2.5 2.5 0 0 0 2.5-2.3L18 6.5z') + line('M4 6.5h16M9 6.3V5a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 5v1.3M10.2 11v5M13.8 11v5'),
  'eraser': tone('m8.6 7.1 8.3 8.3-4.6 4.6H8.8l-5-5a2.3 2.3 0 0 1 0-3.2z') + line('M8.8 20l-5-5a2.3 2.3 0 0 1 0-3.2l7.7-7.7a2.3 2.3 0 0 1 3.2 0l5.2 5.2a2.3 2.3 0 0 1 0 3.2L12.3 20M8.6 7.1l8.3 8.3M8.8 20h11.7'),

  // Actions
  'search': `<path d="${LENS}" ${TONE} />` + line(LENS) + line('m15.7 15.7 4.8 4.8'),
  'zoom-in': `<path d="${LENS}" ${TONE} />` + line(LENS) + line('m15.7 15.7 4.8 4.8M10.75 8v5.5M8 10.75h5.5'),
  'zap': body('M13 3.2 5.2 13a.9.9 0 0 0 .7 1.45H11l-.9 6.1a.4.4 0 0 0 .7.3L18.8 11a.9.9 0 0 0-.7-1.45H13l.7-6a.4.4 0 0 0-.7-.35z'),
  'eye-off': line('M9.7 5.9A9.4 9.4 0 0 1 12 5.6c5.4 0 8.5 4.4 9.3 6a.9.9 0 0 1 0 .8 14 14 0 0 1-2.2 3.1M6.3 7.5a14 14 0 0 0-3.6 4.1.9.9 0 0 0 0 .8c.8 1.6 3.9 6 9.3 6a9.5 9.5 0 0 0 4.7-1.2M9.8 10a3 3 0 0 0 4.2 4.2M4 4l16 16'),
  'external-link': tone('M6.5 6h9A2.5 2.5 0 0 1 18 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 4 17.5v-9A2.5 2.5 0 0 1 6.5 6z') + line('M10 6H6.5A2.5 2.5 0 0 0 4 8.5v9A2.5 2.5 0 0 0 6.5 20h9a2.5 2.5 0 0 0 2.5-2.5V14M14 4h6v6M20 4l-9 9'),
  'undo': line('M4.5 12a7.75 7.75 0 1 0 2.6-5.8L4 9M4 4.2V9h4.8'),
  'history': tone('M4.5 12a7.75 7.75 0 1 1 15.5 0 7.75 7.75 0 0 1-15.5 0z') + line('M4.5 12a7.75 7.75 0 1 0 2.6-5.8L4 9M4 4.2V9h4.8M12.25 7.8v4.5l2.9 1.8'),
  'refresh': line('M4 12a8 8 0 0 1 13.9-5.4L20 9M20 4.2V9h-4.8M20 12a8 8 0 0 1-13.9 5.4L4 15M4 19.8V15h4.8'),
  'swap': line('M4 8h15.5M16 4.5 19.5 8 16 11.5M20 16H4.5M8 12.5 4.5 16 8 19.5'),
  'draw': line('M12 3.5v11.7M7 10.5l5 5 5-5M5 20h14'),
  'arrow-left': line('M20 12H4.5M11 5.5 4.5 12l6.5 6.5'),
  'arrow-up-right': line('M7 17 17 7M8.5 7H17v8.5'),
  'arrow-down-left': line('M17 7 7 17M15.5 17H7V8.5'),
  'plus': line('M12 5v14M5 12h14'),
  'minus': line('M5 12h14'),
  'check': line('m5 12.8 4.6 4.7L19.3 7'),
  'x': line('m6.5 6.5 11 11M17.5 6.5l-11 11'),
  'grip': dot(9, 5.5, 1.7) + dot(15, 5.5, 1.7) + dot(9, 12, 1.7) + dot(15, 12, 1.7) + dot(9, 18.5, 1.7) + dot(15, 18.5, 1.7),
  'chevron-down': line('m6 9.2 6 6 6-6'),
  'chevron-up': line('m6 14.8 6-6 6 6'),
  'chevron-left': line('m14.8 6-6 6 6 6'),
  'chevron-right': line('m9.2 6 6 6-6 6'),
} as const

export type IconName = keyof typeof PATHS

/** Plain signs: nothing but a stroke, so they need more weight than the drawn icons beside them. */
const BOLD: ReadonlySet<IconName> = new Set<IconName>(['plus', 'minus', 'check', 'x', 'chevron-down', 'chevron-up', 'chevron-left', 'chevron-right'])

export function Icon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={`ico${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={BOLD.has(name) ? 2.3 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  )
}
