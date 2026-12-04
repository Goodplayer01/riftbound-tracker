const { app, BrowserWindow, shell, ipcMain, Menu, nativeImage, protocol, net, dialog, clipboard, ClipboardItem } = require('electron')
const path = require('path')
const fs = require('fs')
const crypto = require('crypto')

const isDev = !app.isPackaged
let mainWindow

/** Fixed windowed size — widened in v0.2.17 so DE tab row (incl. Händler) + stats fit one line @ 125% DPI. */
const WINDOWED_WIDTH = 1560
const WINDOWED_HEIGHT = 860

/** Reentrancy guard — unmaximize inside applyWindowedBounds fires 'unmaximize' again. */
let applyingWindowed = false

// Windows taskbar identity — must match package.json build.appId
if (process.platform === 'win32') {
  app.setAppUserModelId('com.goodplayer01.riftboundtracker')
}

// rbimg://card/?u=<card image URL> serves card images from a disk cache (see cachedCardImage).
// Must be registered before app ready; "standard" + "secure" lets file:// pages load it like https.
protocol.registerSchemesAsPrivileged([
  { scheme: 'rbimg', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
])

const gotSingleInstanceLock = app.requestSingleInstanceLock()
if (!gotSingleInstanceLock) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const win = mainWindow
    if (!win || win.isDestroyed()) return
    if (win.isMinimized()) win.restore()
    if (!win.isVisible()) win.show()
    win.focus()
  })
}

function resolveAppIcon() {
  const candidates = []
  if (app.isPackaged) {
    // Prefer icon outside asar (extraResources / asarUnpack)
    candidates.push(path.join(process.resourcesPath, 'icon.ico'))
    candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'electron', 'icon.ico'))
    candidates.push(path.join(process.resourcesPath, 'app.asar.unpacked', 'build', 'icon.ico'))
  }
  candidates.push(path.join(__dirname, 'icon.ico'))
  candidates.push(path.join(__dirname, '..', 'build', 'icon.ico'))

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate
    } catch {}
  }
  return null
}

/** IPC channel keeps its old 'fullscreen' name; the state it reports is now "maximized". */
function pushFullscreenState() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  try {
    mainWindow.webContents.send('window:fullscreen', mainWindow.isMaximized())
  } catch {}
}

/** Restore the fixed windowed bounds after leaving the maximized state. */
function applyWindowedBounds() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (applyingWindowed) return

  applyingWindowed = true
  try {
    if (mainWindow.isMaximized()) {
      try { mainWindow.unmaximize() } catch {}
    }
    mainWindow.setResizable(true)
    // Clear max limits so setSize can shrink from fullscreen display size.
    mainWindow.setMinimumSize(0, 0)
    mainWindow.setMaximumSize(0, 0)
    mainWindow.setSize(WINDOWED_WIDTH, WINDOWED_HEIGHT)
    mainWindow.setMinimumSize(WINDOWED_WIDTH, WINDOWED_HEIGHT)
    mainWindow.setMaximumSize(WINDOWED_WIDTH, WINDOWED_HEIGHT)
    mainWindow.setResizable(false)
    mainWindow.setMaximizable(false)
    mainWindow.center()
  } catch (e) {
    console.error('applyWindowedBounds failed', e)
  } finally {
    applyingWindowed = false
  }
}

/** Maximize to the work area (taskbar stays visible), not true fullscreen. */
function maximizeWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) return
  if (mainWindow.isMaximized()) return
  try {
    mainWindow.setResizable(true)
    mainWindow.setMaximizable(true)
    mainWindow.setMinimumSize(0, 0)
    mainWindow.setMaximumSize(0, 0)
    mainWindow.maximize()
  } catch (e) {
    console.error('maximizeWindow failed', e)
  }
}

function createWindow() {
  const iconPath = resolveAppIcon()
  const icon = iconPath ? nativeImage.createFromPath(iconPath) : undefined
  mainWindow = new BrowserWindow({
    width: WINDOWED_WIDTH,
    height: WINDOWED_HEIGHT,
    minWidth: WINDOWED_WIDTH,
    minHeight: WINDOWED_HEIGHT,
    maxWidth: WINDOWED_WIDTH,
    maxHeight: WINDOWED_HEIGHT,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: 'Deakrix Riftbound Tracker',
    backgroundColor: '#1c1c1e',
    frame: false,
    autoHideMenuBar: true,
    icon: icon && !icon.isEmpty() ? icon : iconPath || undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  Menu.setApplicationMenu(null)
  mainWindow.center()

  if (isDev) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL || 'http://127.0.0.1:5173')
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
    return { action: 'deny' }
  })

  // Plain links (e.g. the map's attribution) would load inside the frameless window with no way back.
  mainWindow.webContents.on('will-navigate', (e, url) => {
    e.preventDefault()
    if (/^https?:\/\//i.test(url)) shell.openExternal(url)
  })

  mainWindow.on('maximize', pushFullscreenState)

  mainWindow.on('unmaximize', () => {
    // Defer like the old fullscreen path: resizing mid-transition is fragile on Win32.
    pushFullscreenState()
    setTimeout(() => {
      applyWindowedBounds()
      pushFullscreenState()
    }, 50)
  })
}

async function setupAutoUpdater() {
  if (isDev) return
  try {
    const { autoUpdater } = require('electron-updater')
    autoUpdater.autoDownload = false
    autoUpdater.autoInstallOnAppQuit = true
    autoUpdater.on('checking-for-update', () => {
      mainWindow?.webContents.send('updater', { status: 'checking' })
    })
    autoUpdater.on('update-available', (info) => {
      mainWindow?.webContents.send('updater', { status: 'available', version: info.version })
    })
    autoUpdater.on('update-not-available', (info) => {
      mainWindow?.webContents.send('updater', { status: 'not-available', version: info?.version })
    })
    autoUpdater.on('download-progress', (p) => {
      mainWindow?.webContents.send('updater', {
        status: 'downloading',
        percent: Math.round(p.percent || 0),
        version: p.version,
      })
    })
    autoUpdater.on('update-downloaded', (info) => {
      mainWindow?.webContents.send('updater', { status: 'downloaded', version: info.version })
    })
    autoUpdater.on('error', (err) => {
      mainWindow?.webContents.send('updater', { status: 'error', message: String(err) })
    })
    await autoUpdater.checkForUpdatesAndNotify()
  } catch (e) {
    console.error('updater failed', e)
  }
}

ipcMain.handle('app:getVersion', () => app.getVersion())
// The renderer's location.reload() is blocked by the will-navigate lock; a reload started here is not.
ipcMain.handle('app:reload', (e) => e.sender.reload())
ipcMain.handle('updater:install', () => {
  try {
    const { autoUpdater } = require('electron-updater')
    // isSilent=true + isForceRunAfter=true → NSIS /S + relaunch
    autoUpdater.quitAndInstall(true, true)
  } catch {}
})
ipcMain.handle('updater:download', async () => {
  if (isDev) return { ok: false, error: 'dev' }
  try {
    const { autoUpdater } = require('electron-updater')
    await autoUpdater.downloadUpdate()
    return { ok: true }
  } catch (e) {
    mainWindow?.webContents.send('updater', { status: 'error', message: String(e) })
    return { ok: false, error: String(e) }
  }
})

// CardTrader API (read only GETs) with the user's own token from the Store tab.
ipcMain.handle('net:cardtrader', async (_e, path, token) => {
  if (typeof path !== 'string' || !/^\/[a-z_/]+(\?[\w=&%.-]*)?$/i.test(path)) {
    return { ok: false, error: 'invalid path' }
  }
  if (typeof token !== 'string' || !token.trim() || /[\r\n]/.test(token)) {
    return { ok: false, error: 'no token' }
  }
  try {
    const res = await fetch('https://api.cardtrader.com/api/v2' + path, {
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer ' + token.trim(),
        'User-Agent': 'DeakrixRiftboundTracker/' + app.getVersion(),
      },
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) {
      return { ok: false, error: 'HTTP ' + res.status, status: res.status }
    }
    return { ok: true, data: await res.json() }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})
ipcMain.handle('updater:check', async () => {
  if (isDev) {
    mainWindow?.webContents.send('updater', { status: 'not-available', version: app.getVersion() })
    return { ok: true, dev: true }
  }
  try {
    const { autoUpdater } = require('electron-updater')
    const result = await autoUpdater.checkForUpdates()
    return { ok: true, version: result?.updateInfo?.version }
  } catch (e) {
    mainWindow?.webContents.send('updater', { status: 'error', message: String(e) })
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('window:minimize', () => {
  mainWindow?.minimize()
})
/** Toggle maximized ↔ fixed windowed size. Returns isMaximized (old channel name kept for the preload API). */
ipcMain.handle('window:toggleFullscreen', () => {
  if (!mainWindow || mainWindow.isDestroyed()) return false
  if (mainWindow.isMaximized()) {
    mainWindow.unmaximize()
    return false
  }
  maximizeWindow()
  return true
})
ipcMain.handle('window:isFullScreen', () => !!mainWindow?.isMaximized())
ipcMain.handle('window:close', () => {
  mainWindow?.close()
})


// Riftbound event search on events.playriftbound.com (the "Events" page on playriftbound.com).
// The endpoint only runs persisted queries by id; ids are the sha256 of the query body in the site's
// query manifest. shortcut: ids are pinned here. When Riot changes the search query the Store tab says the
// search is not reachable; when only the organizer query changes, stores keep their events without contacts.
// Then copy the new ids from the manifest chunk of the events page.
const RB_EVENTS_URL = 'https://events.playriftbound.com/api/gql'
const RB_EVENTS_QUERIES = {
  search: { name: 'CompeteTournamentSearch', hash: '868030f676276bec926c740aada7129713d4097f6e2dd7c3a0451c4fb43852eb' },
  organizer: { name: 'OrganizerSummary', hash: '3c1b5c84a25e8c304922e4130a99a196e6eac6c90d740690ba1afd0f040010cf' },
  // One event with its registered players (the public event page; no login needed).
  event: { name: 'GetCompeteTournamentForRiftboundPlayer', hash: '8e2ea589083e8d44d76670224074d45fa5ad562dc209cb757786b256e84aa191' },
}

ipcMain.handle('net:rbEvents', async (_e, req) => {
  let op
  let variables
  if (req && req.op === 'search') {
    const { lat, lng, distanceMeters, after } = req
    const ok = [lat, lng, distanceMeters].every((n) => typeof n === 'number' && Number.isFinite(n))
      && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && distanceMeters > 0 && distanceMeters <= 1500000
    if (!ok || (after != null && (typeof after !== 'string' || !/^[A-Za-z0-9+/=_-]{1,200}$/.test(after)))) {
      return { ok: false, error: 'invalid search' }
    }
    op = RB_EVENTS_QUERIES.search
    variables = {
      sport: 'rb',
      first: 50,
      filter: { rb: {
        coords: { latitude: lat, longitude: lng },
        // Same as the site: events that started up to an hour ago still count.
        startDate: new Date(Date.now() - 3600000).toISOString(),
        distanceMeters: Math.round(distanceMeters),
      } },
      ...(after ? { after } : {}),
    }
  } else if (req && req.op === 'organizer' && typeof req.id === 'string' && /^[0-9a-f-]{36}$/i.test(req.id)) {
    op = RB_EVENTS_QUERIES.organizer
    variables = { id: req.id }
  } else if (req && req.op === 'event' && typeof req.id === 'string' && /^\d{1,30}$/.test(req.id)) {
    op = RB_EVENTS_QUERIES.event
    variables = { tournamentId: req.id, includeAdminFields: false }
  } else {
    return { ok: false, error: 'invalid request' }
  }
  try {
    const res = await fetch(RB_EVENTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/graphql-response+json,application/json;q=0.9',
        // The endpoint rejects requests without Apollo client headers.
        'apollographql-client-name': 'Esports Web',
        'apollographql-client-version': app.getVersion(),
        'User-Agent': 'DeakrixRiftboundTracker/' + app.getVersion() + ' (store events)',
      },
      body: JSON.stringify({
        operationName: op.name,
        variables,
        extensions: { persistedQuery: { version: 1, sha256Hash: op.hash } },
      }),
      signal: AbortSignal.timeout(20000),
    })
    const json = await res.json().catch(() => null)
    if (!res.ok || !json || json.errors?.length) {
      return { ok: false, error: json?.errors?.[0]?.message || 'HTTP ' + res.status }
    }
    return { ok: true, data: json.data }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

// eloshowdown.com public API: community Elo of event players. Read only and anonymous (60 requests an
// hour per IP, so every user has their own quota); only these three fixed requests are allowed.
const ELO_API = 'https://eloshowdown.com/api/v1'
ipcMain.handle('net:elo', async (_e, req) => {
  const slug = /^[a-z0-9-]{1,80}$/
  let url
  if (req && req.op === 'meta') url = ELO_API + '/meta'
  else if (req && req.op === 'lookup' && typeof req.id === 'string' && /^[0-9a-f-]{36}$/i.test(req.id)) {
    url = ELO_API + '/lookup?riftbound_id=' + req.id
  } else if (req && req.op === 'leaderboard' && typeof req.season === 'string' && typeof req.community === 'string'
    && slug.test(req.season) && slug.test(req.community)) {
    url = ELO_API + '/leaderboard/?season=' + req.season + '&community=' + req.community + '&limit=200'
  } else {
    return { ok: false, error: 'invalid request' }
  }
  try {
    const res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': 'DeakrixRiftboundTracker/' + app.getVersion() + ' (event player Elo)' },
      signal: AbortSignal.timeout(15000),
    })
    if (!res.ok) return { ok: false, status: res.status, error: 'HTTP ' + res.status }
    return { ok: true, data: await res.json() }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

function publicShopHost(host) {
  if (!host || host.includes(':') || !host.includes('.')) return false
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) return false
  const h = host.toLowerCase()
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return false
  return true
}

ipcMain.handle('net:fetchJson', async (_e, url) => {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) {
    return { ok: false, error: 'invalid url' }
  }
  let parsed
  try {
    parsed = new URL(url)
  } catch {
    return { ok: false, error: 'invalid url' }
  }
  const allowed = new Set([
    'nominatim.openstreetmap.org',
  ])
  // Open shop searches only, and only for the fixed Riftbound queries:
  // Shopify predictive search and the WooCommerce Store API.
  const shopQueries = new Set(['riftbound', 'riftbound display'])
  const shopifySuggest = parsed.pathname === '/search/suggest.json'
    && shopQueries.has(parsed.searchParams.get('q') || '')
  const wooSearch = parsed.pathname === '/wp-json/wc/store/v1/products'
    && shopQueries.has(parsed.searchParams.get('search') || '')
  const shopSearch = (shopifySuggest || wooSearch) && publicShopHost(parsed.hostname)
  if (!allowed.has(parsed.hostname) && !shopSearch) {
    return { ok: false, error: 'host not allowed' }
  }
  try {
    const res = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'DeakrixRiftboundTracker/' + app.getVersion() + ' (store locator)',
      },
      signal: AbortSignal.timeout(12000),
    })
    if (!res.ok) {
      return { ok: false, error: 'HTTP ' + res.status }
    }
    const data = await res.json()
    return { ok: true, data }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})


function cardImageHostAllowed(host) {
  return host === 'cmsassets.rgpub.io' ||
    host.endsWith('.rgpub.io') ||
    host === 'cdn.piltoverarchive.com' ||
    host.endsWith('.piltoverarchive.com') ||
    host === 'static.dotgg.gg' ||
    host === 'riftcompare.com'
}

/** Returns the parsed URL when it is an https card image on an allowed host, else null. */
function parseCardImageUrl(url) {
  if (typeof url !== 'string' || !/^https:\/\//i.test(url)) return null
  try {
    const parsed = new URL(url)
    return cardImageHostAllowed(parsed.hostname) ? parsed : null
  } catch {
    return null
  }
}

function sniffImageMime(buf) {
  if (buf.length >= 4 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png'
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg'
  if (buf.length >= 4 && buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif'
  if (buf.length >= 12 && buf.toString('ascii', 4, 12).startsWith('ftypavi')) return 'image/avif'
  return null
}

let imageCacheDir = null
function getImageCacheDir() {
  if (!imageCacheDir) {
    imageCacheDir = path.join(app.getPath('userData'), 'card-image-cache')
    fs.mkdirSync(imageCacheDir, { recursive: true })
  }
  return imageCacheDir
}

/** In-flight downloads, so a grid asking for the same image twice fetches it once. */
const imageDownloads = new Map()

/**
 * Card image bytes from the disk cache, downloading on first use.
 * Card image URLs are content-addressed (a new image gets a new URL), so entries never expire.
 */
async function cachedCardImage(url) {
  const file = path.join(getImageCacheDir(), crypto.createHash('sha1').update(url).digest('hex'))
  try {
    const buf = await fs.promises.readFile(file)
    const mime = sniffImageMime(buf)
    if (mime) return { buf, mime }
  } catch {}
  let pending = imageDownloads.get(url)
  if (!pending) {
    pending = (async () => {
      const res = await net.fetch(url, {
        headers: {
          Accept: 'image/*,*/*',
          'User-Agent': 'DeakrixRiftboundTracker/' + app.getVersion() + ' (card images)',
        },
        signal: AbortSignal.timeout(20000),
      })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length > 12 * 1024 * 1024) throw new Error('image too large')
      const mime = sniffImageMime(buf)
      if (!mime) throw new Error('not an image')
      const tmp = file + '.' + process.pid + '.tmp'
      try {
        await fs.promises.writeFile(tmp, buf)
        await fs.promises.rename(tmp, file)
      } catch {
        fs.promises.unlink(tmp).catch(() => {})
      }
      return { buf, mime }
    })().finally(() => imageDownloads.delete(url))
    imageDownloads.set(url, pending)
  }
  return pending
}

function handleCardImageProtocol() {
  protocol.handle('rbimg', async (req) => {
    const target = parseCardImageUrl(new URL(req.url).searchParams.get('u'))
    if (!target) return new Response('not allowed', { status: 403 })
    try {
      const { buf, mime } = await cachedCardImage(target.href)
      return new Response(buf, {
        headers: {
          'Content-Type': mime,
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Access-Control-Allow-Origin': '*',
        },
      })
    } catch (e) {
      return new Response(String(e), { status: 502 })
    }
  })
}

ipcMain.handle('net:fetchImageDataUrl', async (_e, url) => {
  const parsed = parseCardImageUrl(url)
  if (!parsed) return { ok: false, error: 'invalid url' }
  try {
    const { buf, mime } = await cachedCardImage(parsed.href)
    return { ok: true, dataUrl: 'data:' + mime + ';base64,' + buf.toString('base64') }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

/** Deck share image into the system clipboard, ready to paste into Discord / WhatsApp. Only PNG data URLs. */
// Electron 44 dropped clipboard.writeImage; write() takes W3C style ClipboardItems (Windows gets PNG and a bitmap).
ipcMain.handle('clipboard:writeImage', async (_e, dataUrl) => {
  const prefix = 'data:image/png;base64,'
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(prefix)) return { ok: false }
  const png = Buffer.from(dataUrl.slice(prefix.length), 'base64')
  if (!png.length) return { ok: false }
  try {
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([png], { type: 'image/png' }) })])
    return { ok: true }
  } catch {
    return { ok: false }
  }
})

ipcMain.handle('shell:openExternal', async (_e, url) => {
  if (typeof url !== 'string' || !/^(https?:\/\/|mailto:)/i.test(url)) return { ok: false }
  await shell.openExternal(url)
  return { ok: true }
})

// Backups: JSON files in Documents, outside the app's profile, so they survive an uninstall.
// The renderer builds the JSON (src/backup.ts); this side only stores, lists and reads files.
const BACKUP_KINDS = ['auto', 'manual', 'before-import']
const BACKUP_KEEP = 14
const BACKUP_MAX_BYTES = 50 * 1024 * 1024
const BACKUP_NAME = /^(auto|manual|before-import)-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.json$/

/** The user's own backup folder, kept in the profile (not in localStorage, so a restored backup never moves it). */
const backupSettingsFile = () => path.join(app.getPath('userData'), 'backup-settings.json')
let backupDirOverride

function backupDir() {
  if (backupDirOverride === undefined) {
    try {
      backupDirOverride = JSON.parse(fs.readFileSync(backupSettingsFile(), 'utf8')).dir || null
    } catch {
      backupDirOverride = null
    }
  }
  return backupDirOverride || path.join(app.getPath('documents'), 'Deakrix Riftbound Tracker', 'Backups')
}

const pad2 = (n) => String(n).padStart(2, '0')
function localStamp(d = new Date()) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}_${pad2(d.getHours())}-${pad2(d.getMinutes())}-${pad2(d.getSeconds())}`
}

/** Temp file + rename: a crash mid write never leaves a half backup under a real name. */
async function writeFileSafe(file, text) {
  const tmp = file + '.tmp'
  await fs.promises.writeFile(tmp, text, 'utf8')
  await fs.promises.rename(tmp, file)
}

async function listBackups() {
  let names = []
  try {
    names = await fs.promises.readdir(backupDir())
  } catch {
    return []
  }
  const out = []
  for (const name of names) {
    if (!BACKUP_NAME.test(name)) continue
    try {
      const st = await fs.promises.stat(path.join(backupDir(), name))
      // "<kind>-<19 char stamp>.json"
      out.push({ name, kind: name.slice(0, -25), size: st.size, at: st.mtimeMs })
    } catch {
      // Deleted meanwhile.
    }
  }
  return out.sort((a, b) => b.name.slice(-24).localeCompare(a.name.slice(-24)))
}

ipcMain.handle('backup:list', async () => ({ ok: true, dir: backupDir(), files: await listBackups() }))

ipcMain.handle('backup:write', async (_e, kind, text) => {
  if (!BACKUP_KINDS.includes(kind) || typeof text !== 'string' || text.length > BACKUP_MAX_BYTES) return { ok: false, error: 'invalid' }
  try {
    const stamp = localStamp()
    const files = await listBackups()
    // One automatic backup per day is enough.
    if (kind === 'auto' && files.some((f) => f.name.startsWith(`auto-${stamp.slice(0, 10)}_`))) return { ok: true, skipped: true }
    await fs.promises.mkdir(backupDir(), { recursive: true })
    const name = `${kind}-${stamp}.json`
    await writeFileSafe(path.join(backupDir(), name), text)
    for (const old of files.filter((f) => f.kind === kind).slice(BACKUP_KEEP - 1)) {
      await fs.promises.unlink(path.join(backupDir(), old.name)).catch(() => {})
    }
    return { ok: true, name }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('backup:read', async (_e, name) => {
  if (typeof name !== 'string' || !BACKUP_NAME.test(name)) return { ok: false, error: 'invalid' }
  try {
    return { ok: true, text: await fs.promises.readFile(path.join(backupDir(), name), 'utf8') }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('backup:exportAs', async (_e, text) => {
  if (typeof text !== 'string' || text.length > BACKUP_MAX_BYTES) return { ok: false, error: 'invalid' }
  const res = await dialog.showSaveDialog(mainWindow, {
    defaultPath: path.join(app.getPath('documents'), `riftbound-backup-${localStamp().slice(0, 10)}.json`),
    filters: [{ name: 'JSON', extensions: ['json'] }],
  })
  if (res.canceled || !res.filePath) return { ok: false, canceled: true }
  try {
    await writeFileSafe(res.filePath, text)
    return { ok: true, path: res.filePath }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('backup:importFile', async () => {
  const res = await dialog.showOpenDialog(mainWindow, {
    defaultPath: app.getPath('documents'),
    filters: [{ name: 'JSON', extensions: ['json'] }],
    properties: ['openFile'],
  })
  const file = res.filePaths?.[0]
  if (res.canceled || !file) return { ok: false, canceled: true }
  try {
    if ((await fs.promises.stat(file)).size > BACKUP_MAX_BYTES) return { ok: false, error: 'too large' }
    return { ok: true, name: path.basename(file), text: await fs.promises.readFile(file, 'utf8') }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

/** Picks the backup folder (also the old one after a reinstall) and returns its backups, newest first. */
ipcMain.handle('backup:chooseFolder', async () => {
  const res = await dialog.showOpenDialog(mainWindow, { defaultPath: backupDir(), properties: ['openDirectory', 'createDirectory'] })
  const dir = res.filePaths?.[0]
  if (res.canceled || !dir) return { ok: false, canceled: true }
  try {
    await writeFileSafe(backupSettingsFile(), JSON.stringify({ dir }))
    backupDirOverride = dir
    return { ok: true, dir, files: await listBackups() }
  } catch (e) {
    return { ok: false, error: String(e) }
  }
})

ipcMain.handle('backup:openFolder', async () => {
  await fs.promises.mkdir(backupDir(), { recursive: true })
  return { ok: !(await shell.openPath(backupDir())) }
})

app.whenReady().then(() => {
  if (!gotSingleInstanceLock) {
    app.quit()
    return
  }
  handleCardImageProtocol()
  createWindow()
  setupAutoUpdater()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
