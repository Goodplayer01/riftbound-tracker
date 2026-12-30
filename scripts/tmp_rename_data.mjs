// Throwaway: writes or reads the app's own storage through the debugging port. node tmp_rename_data.mjs write|read
const mode = process.argv[2]
let page
for (let i = 0; i < 60 && !page; i++) {
  try { page = (await (await fetch('http://127.0.0.1:9222/json')).json()).find((p) => p.type === 'page' && p.url.startsWith('file:')) } catch {}
  if (!page) await new Promise((r) => setTimeout(r, 1000))
}
if (!page) throw new Error('app did not open')
const ws = new WebSocket(page.webSocketDebuggerUrl)
await new Promise((r) => { ws.onopen = r })
let id = 0
const call = (method, params) => new Promise((r) => { const n = ++id; ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id === n) r(m.result) }); ws.send(JSON.stringify({ id: n, method, params })) })
const run = async (expression) => (await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value
await new Promise((r) => setTimeout(r, 6000))
if (mode === 'write') {
  await run(`localStorage.setItem('rb.collection.v1', JSON.stringify({ 'ogn-001-298': { qty: 3, foil: 1 } })); location.href`)
  await new Promise((r) => setTimeout(r, 3000))
}
console.log(JSON.stringify(await run(`({ url: location.href, title: document.title, brand: document.querySelector('.brand-text')?.innerText, version: document.querySelector('.sidebar')?.innerText.match(/v\\d+\\.\\d+\\.\\d+/)?.[0], collection: localStorage.getItem('rb.collection.v1') })`)))
process.exit(0)
