import { cardMatchesDomains, deckDropIndex, moveDeckTo } from '../src/domainMatch.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

assert(cardMatchesDomains(['Fury'], []) === true, 'none selected shows all')
assert(cardMatchesDomains(['Fury'], ['Calm']) === false, 'miss')
assert(cardMatchesDomains(['Fury', 'Calm'], ['Order', 'Calm']) === true, 'or match')
assert(cardMatchesDomains(['Body'], ['Fury', 'Body']) === true, 'any selected')
assert(cardMatchesDomains(undefined, ['Fury']) === false, 'no domains')

const rows = [{ top: 0, height: 70 }, { top: 78, height: 70 }, { top: 156, height: 70 }]
assert(deckDropIndex(-20, rows, 2) === 0, 'above list is first')
assert(deckDropIndex(2, rows, 2) === 0, 'top edge is first')
assert(deckDropIndex(900, rows, 0) === 2, 'below list is last')
assert([0, 40, 46, 120, 124].map((top) => deckDropIndex(top, rows, 0)).join('') === '00112', 'down: a row makes room once half of it is covered')
assert([156, 116, 110, 38, 32].map((top) => deckDropIndex(top, rows, 2)).join('') === '22110', 'up: the same way')
assert(deckDropIndex(0, rows, 5) === 0 && deckDropIndex(0, [], 0) === 0, 'a row that is not there')
const toFront = moveDeckTo([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 'c', 0)
assert(toFront.map((x) => x.id).join('') === 'cab', 'index first')
const toEnd = moveDeckTo([{ id: 'a' }, { id: 'b' }, { id: 'c' }], 'a', 2)
assert(toEnd.map((x) => x.id).join('') === 'bca', 'index last')
assert(moveDeckTo([{ id: 'a' }, { id: 'b' }], 'a', 0)[0].id === 'a', 'index same')
console.log('ok')
