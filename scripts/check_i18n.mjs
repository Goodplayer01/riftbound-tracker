// Texts of the app: both languages say the same things, and a single one is not called "1 decks".
import { messages, t } from '../src/i18n.ts'

let bad = 0
const assert = (ok, what) => { if (!ok) { bad++; console.error('FAIL', what) } }

const { de, en } = messages
assert(Object.keys(de).every((k) => k in en), `only German: ${Object.keys(de).filter((k) => !(k in en)).join(', ')}`)
assert(Object.keys(en).every((k) => k in de), `only English: ${Object.keys(en).filter((k) => !(k in de)).join(', ')}`)

const holes = (s) => [...new Set(s.match(/\{\w+\}/g) ?? [])].sort().join('')
for (const key of Object.keys(de)) assert(holes(de[key]) === holes(en[key] ?? ''), `${key}: ${holes(de[key])} in German, ${holes(en[key] ?? '')} in English`)

// The form for a single one goes with a text of its own and knows no hole that one lacks.
for (const key of Object.keys(de).filter((k) => k.endsWith('.1'))) {
  const many = key.slice(0, -2)
  assert(many in de, `${key} without ${many}`)
  assert((de[key].match(/\{\w+\}/g) ?? []).every((h) => (de[many] ?? '').includes(h)), `${key} has a hole ${many} does not have`)
}

assert(t('de', 'decks.count', { n: 1 }) === '1 Deck' && t('en', 'decks.count', { n: 1 }) === '1 deck', 'one deck')
assert(t('de', 'decks.count', { n: 2 }) === '2 Decks' && t('en', 'decks.count', { n: 0 }) === '0 decks', 'several decks, and none')
assert(t('en', 'mu.gamesFew', { n: '1' }).startsWith('Only one'), 'a number that is text already')
assert(t('de', 'decks.lackOf', { cards: 30, n: 1 }) === '30 Karten, 1 davon fehlt', 'the other numbers stay')
assert(t('de', 'decks.inPill', { deck: 'A $& B', n: 1 }) === 'In A $& B ×1', 'a text without a form of its own, and a name that looks like code')
assert(t('de', 'no.such.text') === 'no.such.text', 'an unknown text shows its key')

if (bad) process.exit(1)
console.log('i18n: ok')
