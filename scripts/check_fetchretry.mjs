// fetch_retry.mjs against a small server of its own: what gets another try, what does not.
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { getBytes, getText } from './fetch_retry.mjs'

const asked = {}
const server = createServer((req, res) => {
  const n = asked[req.url] = (asked[req.url] ?? 0) + 1
  const answer = (status, text) => { res.writeHead(status); res.end(text) }
  if (req.url === '/fine') return answer(200, 'fine')
  if (req.url === '/hiccup') return n < 3 ? answer(503, 'busy') : answer(200, 'there')
  if (req.url === '/limit') return n < 2 ? answer(429, 'slow down') : answer(200, 'there')
  if (req.url === '/gone') return answer(404, 'gone')
  if (req.url === '/down') return answer(500, 'down')
  // Never answers the first time, then stops in the middle of the text, then it works.
  if (req.url === '/hangs') {
    if (n === 1) return undefined
    if (n === 2) { res.writeHead(200); res.write('hal'); return undefined }
    return answer(200, 'whole')
  }
  return req.socket.destroy()
})
await new Promise((go) => server.listen(0, '127.0.0.1', go))
const at = `http://127.0.0.1:${server.address().port}`
const fast = { limit: 250, pauses: [1, 1] }
const log = console.log
console.log = () => {}
try {
  assert.equal(await getText(`${at}/fine`, fast), 'fine')
  assert.equal(asked['/fine'], 1)
  assert.equal(await getText(`${at}/hiccup`, fast), 'there')
  assert.equal(await getText(`${at}/limit`, fast), 'there')
  assert.equal(await getText(`${at}/hangs`, fast), 'whole', 'a page that hangs, also in the middle, is asked again')
  assert.equal(asked['/hangs'], 3)
  assert.deepEqual([...await getBytes(`${at}/fine`, fast)], [...Buffer.from('fine')])

  await assert.rejects(getText(`${at}/gone`, fast), /\/gone: HTTP 404/)
  assert.equal(asked['/gone'], 1, 'a page that is not there is asked once')
  await assert.rejects(getText(`${at}/down`, fast), /\/down: HTTP 500/)
  assert.equal(asked['/down'], 3, 'three tries, then it is an error')
  await assert.rejects(getText(`${at}/cut`, fast), /\/cut: /)
  assert.equal(asked['/cut'], 3)
} finally {
  console.log = log
  server.closeAllConnections()
  server.close()
}
console.log('check_fetchretry: ok')
