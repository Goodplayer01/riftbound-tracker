import { readFileSync } from 'node:fs'
import { dayMarks, dayNumber, dayOf, valueMarks } from '../src/axis.ts'
import { historyPoints, PRICES_FROM } from '../src/priceHistory.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}
const same = (a, b, msg) => assert(JSON.stringify(a) === JSON.stringify(b), `${msg}: ${JSON.stringify(a)}`)

// Values: round steps that hold the whole line, never a tail like 0.30000000000000004.
same(valueMarks(612, 823), [600, 700, 800, 900], 'round hundreds')
same(valueMarks(3.12, 3.41), [3.1, 3.2, 3.3, 3.4, 3.5], 'cents')
same(valueMarks(0, 0), [0, 0.25], 'an empty collection')
same(valueMarks(620, 620), [600, 800], 'a value that never moved')
for (const [lo, hi] of [[0, 1], [0.02, 9.7], [98.5, 101.2], [599, 847], [1200, 98000], [0, 250000]]) {
  const m = valueMarks(lo, hi)
  assert(m[0] <= lo && m.at(-1) >= hi, `${lo} to ${hi} fits between ${m}`)
  assert(m.length >= 3 && m.length <= 7, `${lo} to ${hi}: ${m.length} marks`)
  assert(m.every((v, i) => !i || Math.abs(v - m[i - 1] - (m[1] - m[0])) < 1e-6), `${lo} to ${hi}: even steps`)
}

// Days: one apart, also over the change of the clocks in March and October.
assert(dayNumber('2026-10-26T12:00:00') - dayNumber('2026-10-24T12:00:00') === 2, 'two days over the end of summer time')
assert(dayOf(dayNumber('2026-12-31T08:00:00')).toISOString().startsWith('2026-12-31'), 'there and back')

const day = (d) => dayNumber(`${d}T12:00:00`)
const names = (from, to, most) => dayMarks(day(from), day(to), most).map((m) => dayOf(m.day).toISOString().slice(0, 10))
same(names('2026-12-24', '2026-12-31', 9), ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'], 'a week, every day')
same(names('2026-12-01', '2026-12-31', 9), ['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'], 'a month, Mondays')
assert(names('2026-10-23', '2026-12-30', 9).every((d) => new Date(d).getUTCDay() === 1), 'ten weeks, every other Monday')
same(names('2026-10-23', '2027-10-23', 7), ['2026-11-01', '2027-01-01', '2027-03-01', '2027-05-01', '2027-07-01', '2027-09-01'], 'a year, every other month')
same(names('2026-10-23', '2032-10-23', 7), ['2027-01-01', '2028-01-01', '2029-01-01', '2030-01-01', '2031-01-01', '2032-01-01'], 'six years, every January')
for (const [from, to] of [['2026-12-30', '2026-12-31'], ['2026-10-23', '2026-12-30'], ['2026-10-23', '2027-03-01'], ['2026-10-23', '2029-05-01']]) {
  for (const most of [3, 5, 9]) assert(names(from, to, most).length <= most, `${from} to ${to}: at most ${most}`)
}

// The history starts where today's price source starts: across that day nearly half of all prices moved at once.
const file = JSON.parse(readFileSync(new URL('../public/price-history.json', import.meta.url), 'utf8'))
const points = historyPoints(file, null)
assert(points.length > 30 && points.every((p) => p.at >= PRICES_FROM), 'no snapshot of the old price source')
assert(points.length === file.points.filter((p) => p.at >= PRICES_FROM).length, 'all others are there')
const book = { updatedAt: '2099-01-01T04:00:00Z', cards: { 'ogn-001-298': { low: 2, foilLow: 5 } } }
assert(historyPoints(file, book).at(-1).n['ogn-001-298'] === 2, 'a newer price book becomes the last point')

console.log('check_axis: ok')
