// Categories of the deck list: reading, sorting into sections, dropping a deck. No test framework, see CLAUDE.md.
import { cleanDeckGroups, dropDeck, groupDecks, inListOrder, withGroup } from '../src/deckGroups.ts'

function assert(ok, what) {
  if (!ok) { console.error('FAILED:', what); process.exitCode = 1 }
}
const ids = (list) => list.map((d) => d.id).join('')

// Stored categories: broken and doubled entries go, folded is kept.
const clean = cleanDeckGroups([{ id: 'a', name: 'Ready', closed: true }, null, { id: 'b' }, { id: 'a', name: 'Again' }, { id: 'c', name: 'Test', closed: 'x' }])
assert(JSON.stringify(clean) === '[{"id":"a","name":"Ready","closed":true},{"id":"c","name":"Test"}]', 'broken entries are dropped')
assert(cleanDeckGroups({}).length === 0 && cleanDeckGroups(null).length === 0, 'something else is no list')

const A = { id: 'A', name: 'Ready' }, B = { id: 'B', name: 'Test' }
const decks = [{ id: '1' }, { id: '2', group: 'B' }, { id: '3', group: 'A' }, { id: '4', group: 'gone' }, { id: '5', group: 'B' }]

// Sections: every category in its order, then the rest; an unknown category counts as none.
const s = groupDecks(decks, [A, B])
assert(s.map((x) => `${x.group?.id ?? '-'}${ids(x.decks)}`).join(' ') === 'A3 B25 -14', 'sections in the order of the categories')
assert(ids(inListOrder(decks, [A, B])) === '32514', 'all decks in the order of the list')
assert(groupDecks(decks, []).length === 1 && ids(groupDecks(decks, [])[0].decks) === '12345', 'without categories one section in the stored order')
assert(groupDecks([{ id: '3', group: 'A' }], [A, B]).map((x) => x.group?.id).join() === 'A,B', 'an empty category stays, no section for no decks')
assert(groupDecks([], [])[0].group === null, 'no decks at all: one empty section')

assert(!('group' in withGroup({ id: '1', group: 'A' }, null)) && withGroup({ id: '1' }, 'A').group === 'A', 'a deck without a category has no field for it')

// Dropping: `to` counts the rows above. Without deck 1 they are A 3 B 2 5 none 4, without deck 3 A B 2 5 none 1 4.
const drop = (id, to, groups = [A, B]) => dropDeck(decks, groups, id, to)
const where = (list, id) => list.find((d) => d.id === id).group ?? '-'
let r = drop('1', 1); assert(ids(r) === '13254' && where(r, '1') === 'A', 'under a heading: first of that category')
r = drop('1', 0); assert(ids(r) === '13254' && where(r, '1') === 'A', 'above the first heading there is nothing')
r = drop('1', 2); assert(ids(r) === '31254' && where(r, '1') === 'A', 'before the next heading: last of the category')
r = drop('1', 4); assert(ids(r) === '32154' && where(r, '1') === 'B', 'between two decks')
r = drop('3', 6); assert(ids(r) === '25134' && where(r, '3') === '-', 'out of its category, between those without one')
r = drop('2', 99); assert(ids(r) === '35142' && where(r, '2') === '-', 'at the very end')
// A folded category shows its heading only: A(0) B(1) none(2) 4(3).
r = drop('1', 2, [{ ...A, closed: true }, { ...B, closed: true }]); assert(ids(r) === '31254' && where(r, '1') === 'B', 'on a folded category: first in it')
r = drop('1', 3, [{ ...A, closed: true }, { ...B, closed: true }]); assert(ids(r) === '32514' && where(r, '1') === '-', 'after folded ones')
// Without categories it is a plain list.
assert(ids(drop('5', 0, [])) === '51234' && ids(drop('1', 4, [])) === '23451', 'plain list')
assert(drop('x', 1) === decks, 'an unknown deck changes nothing')
assert(decks[0].group === undefined && ids(decks) === '12345', 'the list handed in is left alone')

if (!process.exitCode) console.log('deck groups ok')
