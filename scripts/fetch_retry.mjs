// Downloads for the bake scripts. A page that answers too late or with an error of its own gets three tries, so one
// hiccup does not cost a day. A clear "no" (403, 404, ...) fails at once.
const PAUSES = [3000, 15000]

/** What `read` makes of the answer, e.g. its text. The time limit covers the whole download. */
export async function fetchRetry(url, read, { agent = 'riftbound-tracker-bake', limit = 30000, pauses = PAUSES } = {}) {
  for (let i = 0; ; i++) {
    let final = false
    try {
      const r = await fetch(url, { headers: { 'User-Agent': agent }, signal: AbortSignal.timeout(limit) })
      if (!r.ok) {
        final = r.status < 500 && r.status !== 408 && r.status !== 429
        throw new Error(`HTTP ${r.status}`)
      }
      return await read(r)
    } catch (e) {
      if (final || i >= pauses.length) throw new Error(`${url}: ${e.message}`, { cause: e })
      console.log(`${url}: ${e.message}, next try in ${pauses[i] / 1000} s`)
      await new Promise((go) => setTimeout(go, pauses[i]))
    }
  }
}

export const getText = (url, options) => fetchRetry(url, (r) => r.text(), options)
export const getBytes = (url, options) => fetchRetry(url, async (r) => new Uint8Array(await r.arrayBuffer()), options)
