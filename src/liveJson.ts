const REMOTE_BASE = 'https://raw.githubusercontent.com/Goodplayer01/riftbound-tracker/main/public/'
const REMOTE_TIMEOUT_MS = 15000
/** A copy the browser kept from the last start is there long before that. */
const AT_HAND_MS = 120

async function getText(url: string | URL, init?: RequestInit) {
  try {
    const r = await fetch(url, init)
    return r.ok ? await r.text() : null
  } catch {
    return null
  }
}

/** A data file from public/, live from main so new data reaches every app without a release. `show` gets what is at
 *  hand right away (the copy of the last start, else the bundled one), then the live file when it is another one: nothing
 *  on screen waits for the network. A file that does not pass `isValid` counts as none. False when there was nothing. */
export async function loadLiveJson<T>(file: string, isValid: (x: unknown) => x is T, show: (data: T) => void): Promise<boolean> {
  let shown: string | null = null
  const take = (text: string | null) => {
    if (text == null || text === shown) return
    let data: unknown
    try { data = JSON.parse(text) } catch { return }
    if (!isValid(data)) return
    shown = text
    show(data)
  }
  const url = REMOTE_BASE + file
  const signal = AbortSignal.timeout(REMOTE_TIMEOUT_MS)
  // Without a kept copy this asks the net, and what comes late is the live file already.
  const kept = getText(url, { cache: 'force-cache', signal })
  const early = await Promise.race([kept, new Promise<null>((done) => setTimeout(done, AT_HAND_MS, null))])
  take(early)
  if (shown == null) take(await getText(new URL(file, window.location.href)))
  take(early == null ? await kept : await getText(url, { cache: 'no-cache', signal }))
  return shown != null
}

/** A data file the app asks for once per start. `heard` are those who use it (useLive.ts). */
export type Live<T> = { data: T | null; failed: boolean; heard: Set<() => void>; load: () => void }

export function live<T>(file: string, isValid: (x: unknown) => x is T): Live<T> {
  let asked = false
  const tell = () => { for (const fn of self.heard) fn() }
  const self: Live<T> = {
    data: null,
    failed: false,
    heard: new Set(),
    load() {
      if (asked) return
      asked = true
      void loadLiveJson(file, isValid, (data) => { self.data = data; tell() }).then((ok) => {
        // Nothing at all: the next one who needs it asks again.
        asked = ok
        self.failed = !ok
        if (!ok) tell()
      })
    },
  }
  return self
}