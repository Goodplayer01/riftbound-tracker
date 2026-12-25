// Saves the tournament deck list (src/deckSheet.ts) as an A4 PDF, at a place the user picks. The page comes from the
// renderer, so it counts as hostile: checked here, then printed without scripts, network, files or navigation.
// Electron is only required inside the functions, so scripts/check_decksheet.mjs can load this file in Node.
const fs = require('fs')
const path = require('path')

const HTML_MAX = 200_000
const RENDER_MS = 15_000

/** Everything before the title is fixed: no page gets in without its Content Security Policy. */
const HEAD = `<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>`
const START = ['de', 'en'].map((lang) => `<!doctype html>\n<html lang="${lang}">\n${HEAD}`)
/** The sheet's own tags. Typed text arrives escaped, so any other "<" (link, image, frame, form, script) is not ours. */
const TAG = /<\/?(?:html|head|title|style|body|header|main|section|footer|div|span|h[1-3]|ul|li|dl|dt|dd|b|i|small)(?=[\s>])/g

/** The request with a clean file name, or null when it is not a sheet the app built. */
function cleanRequest(req) {
  const { html, name } = req ?? {}
  if (typeof html !== 'string' || typeof name !== 'string' || html.length > HTML_MAX) return null
  const start = START.find((s) => html.startsWith(s))
  if (!start || html.slice(start.length).replace(TAG, '').includes('<')) return null
  return { html, name: safeName(name) }
}

/** A file name without path, reserved, invisible or direction changing characters, and never a device like CON. */
function safeName(name) {
  const clean = name.slice(0, 500).replace(/[\p{C}<>:"/\\|?*]/gu, ' ').replace(/\s+/g, ' ')
  const short = Array.from(clean).slice(0, 100).join('').replace(/^[. ]+|[. ]+$/g, '')
  return !short || /^(con|prn|aux|nul|(com|lpt)[\d¹²³])(\.|$)/i.test(short) ? `Deck ${short}`.trim() : short
}

/** The page as a PDF, from a hidden window that is gone afterwards whatever happens. */
async function renderPdf(html) {
  const { BrowserWindow, session } = require('electron')
  // A data URL needs no file on the disk and may not read any.
  const url = `data:text/html;charset=utf-8;base64,${Buffer.from(html).toString('base64')}`
  // Without "persist:" the session only lives in memory.
  const ses = session.fromPartition('deck-sheet', { cache: false })
  ses.webRequest.onBeforeRequest((details, done) => done({ cancel: details.url !== url }))
  ses.setPermissionRequestHandler((_wc, _permission, done) => done(false))
  const win = new BrowserWindow({
    show: false,
    webPreferences: { session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false },
  })
  let timer
  try {
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    win.webContents.on('will-frame-navigate', (e) => e.preventDefault())
    const print = async () => {
      await win.loadURL(url)
      return win.webContents.printToPDF({ pageSize: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 }, generateTaggedPDF: true })
    }
    const late = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), RENDER_MS) })
    return await Promise.race([print(), late])
  } finally {
    clearTimeout(timer)
    win.destroy()
  }
}

let busy = false

async function savePdf(parent, req) {
  const sheet = cleanRequest(req)
  if (!sheet || busy) return { ok: false, error: sheet ? 'busy' : 'invalid' }
  busy = true
  try {
    const { app, dialog, shell } = require('electron')
    const pdf = await renderPdf(sheet.html)
    const res = await dialog.showSaveDialog(parent, {
      defaultPath: path.join(app.getPath('documents'), `${sheet.name}.pdf`),
      filters: [{ name: 'PDF', extensions: ['pdf'] }],
    })
    if (res.canceled || !res.filePath) return { ok: false, canceled: true }
    await fs.promises.writeFile(res.filePath, pdf)
    // The dialog takes any name, so only what Windows opens as a PDF.
    if (/\.pdf$/i.test(res.filePath)) void shell.openPath(res.filePath)
    return { ok: true, path: res.filePath }
  } catch (e) {
    return { ok: false, error: String(e) }
  } finally {
    busy = false
  }
}

module.exports = { savePdf, renderPdf, cleanRequest }
