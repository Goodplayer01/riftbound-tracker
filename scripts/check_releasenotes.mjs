// Checks for src/releaseNotes.ts: the version being released has its entry, in both languages, newest first.
import { readFileSync } from 'node:fs'
import { RELEASE_NOTES } from '../src/releaseNotes.ts'

const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'))
const fail = (m) => { throw new Error(m) }
const num = (v) => v.split('.').reduce((s, n) => s * 1000 + Number(n), 0)

if (!RELEASE_NOTES.some((r) => r.version === version)) fail(`src/releaseNotes.ts has no entry for ${version}`)
RELEASE_NOTES.forEach((r, i) => {
  if (!/^\d+\.\d+\.\d+$/.test(r.version) || !/^\d{4}-\d{2}-\d{2}$/.test(r.date)) fail(`broken entry ${r.version} ${r.date}`)
  if (!r.de.length || r.de.length !== r.en.length) fail(`${r.version}: German and English differ`)
  const next = RELEASE_NOTES[i + 1]
  if (next && (num(next.version) >= num(r.version) || next.date > r.date)) fail(`${r.version}: not newest first`)
})

console.log('check_releasenotes ok')
