// Checks for src/liveJson.ts: what is at hand comes first, the live copy from main follows when it is another one.
import assert from 'node:assert/strict'
import { live, loadLiveJson } from '../src/liveJson.ts'

globalThis.window = { location: { href: 'file:///app/index.html' } }
const isFile = (x) => !!x && typeof x.v === 'number'
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

/** `kept`: the browser's copy, `net`: the file on main, `bundled`: the one in the app; a string is not JSON, null is not there. */
function serve({ kept = null, net = null, bundled = null, slow = 30 }) {
  const asked = []
  const answer = (x) => ({ ok: x != null, text: async () => (typeof x === 'string' ? x : JSON.stringify(x)) })
  globalThis.fetch = async (url, init) => {
    const from = String(url).startsWith('https:') ? init.cache : 'bundled'
    asked.push(from)
    if (from === 'bundled') return answer(bundled)
    if (from === 'force-cache' && kept != null) return answer(kept)
    await wait(slow)
    if (net == null) throw new TypeError('Failed to fetch')
    return answer(net)
  }
  return asked
}
async function run(files) {
  const asked = serve(files)
  const seen = []
  const ok = await loadLiveJson('x.json', isFile, (d) => seen.push(d.v))
  return { ok, seen, asked }
}

// The copy of the last start, then the newer one from main. The bundled file is not needed.
assert.deepEqual(await run({ kept: { v: 2 }, net: { v: 3 }, bundled: { v: 1 } }), { ok: true, seen: [2, 3], asked: ['force-cache', 'no-cache'] })
// Nothing new: shown once.
assert.deepEqual((await run({ kept: { v: 3 }, net: { v: 3 }, bundled: { v: 1 } })).seen, [3])
// First start: the bundled file is there while the net is still working, and main is asked only once.
assert.deepEqual(await run({ net: { v: 3 }, bundled: { v: 1 }, slow: 200 }), { ok: true, seen: [1, 3], asked: ['force-cache', 'bundled'] })
// Offline, with and without a kept copy.
assert.deepEqual((await run({ kept: { v: 2 }, bundled: { v: 1 } })).seen, [2])
assert.deepEqual((await run({ bundled: { v: 1 } })).seen, [1])
assert.deepEqual((await run({ bundled: { v: 1 }, slow: 200 })).seen, [1])
// A broken file, kept or live, never replaces a good one.
assert.deepEqual((await run({ kept: '{"v":', net: { v: 3 }, bundled: { v: 1 } })).seen, [1, 3])
assert.deepEqual((await run({ kept: { v: 2 }, net: '<html>', bundled: { v: 1 } })).seen, [2])
assert.deepEqual((await run({ kept: { v: 2 }, net: { other: true } })).seen, [2])
// Nothing anywhere.
assert.equal((await run({})).ok, false)

// Asked for once per start, everybody who uses it hears of both copies.
{
  const asked = serve({ kept: { v: 2 }, net: { v: 3 } })
  const file = live('x.json', isFile)
  const heard = []
  file.heard.add(() => heard.push(file.data?.v))
  file.load()
  file.load()
  assert.equal(file.data, null)
  await wait(150)
  assert.deepEqual(heard, [2, 3])
  file.load()
  await wait(60)
  assert.equal(asked.length, 2)
  assert.equal(file.failed, false)
}
// Nothing there: it says so, and the next one who needs it asks again.
{
  serve({})
  const file = live('x.json', isFile)
  let told = 0
  file.heard.add(() => told++)
  file.load()
  await wait(100)
  assert.deepEqual([file.failed, told], [true, 1])
  serve({ bundled: { v: 1 } })
  file.load()
  await wait(100)
  assert.deepEqual([file.failed, file.data], [false, { v: 1 }])
}

console.log('check_livejson ok')
