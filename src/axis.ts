/** Round marks for the axes of a chart over time (ValueChart.tsx). */

const DAY = 86400000

/** Round values from at or below `lo` to at or above `hi`, about `count` steps apart. */
export function valueMarks(lo: number, hi: number, count = 4): number[] {
  const rough = (hi - lo || Math.abs(hi) || 1) / count
  const unit = 10 ** Math.floor(Math.log10(rough))
  const step = unit * ([1, 2, 2.5, 5].find((m) => m * unit >= rough) ?? 10)
  const first = Math.floor(lo / step + 1e-9)
  const last = Math.max(first + 1, Math.ceil(hi / step - 1e-9))
  // Multiplied, not added up, and rounded: 3 × 0.1 is 0.30000000000000004.
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toFixed(6)))
}

/** A local calendar day as a number, so two days are always one apart, also when the clocks change. */
export function dayNumber(at: string | Date) {
  const d = new Date(at)
  return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY
}
/** The day behind such a number, to be shown in UTC. */
export const dayOf = (n: number) => new Date(n * DAY)

/** Which days to name below a chart from day `from` to day `to`, at most `most` of them: every day, every other day,
 *  Mondays, every other Monday, else the first of a month (every month, then 2, 3, 6 or 12 months apart). */
export function dayMarks(from: number, to: number, most: number): { day: number; unit: 'day' | 'month' }[] {
  for (const step of [1, 2, 7, 14]) {
    // Weeks begin on Monday (day 4 was one), shorter steps count back from the last day.
    const anchor = step < 7 ? to : 4
    const out: { day: number; unit: 'day' }[] = []
    for (let day = from + ((((anchor - from) % step) + step) % step); day <= to; day += step) out.push({ day, unit: 'day' })
    if (out.length <= most) return out
  }
  const start = dayOf(from)
  const months: { day: number; n: number }[] = []
  for (let n = start.getUTCFullYear() * 12 + start.getUTCMonth(); ; n++) {
    const day = Date.UTC(Math.floor(n / 12), n % 12, 1) / DAY
    if (day > to) break
    if (day >= from) months.push({ day, n })
  }
  let step = 1
  for (const next of [1, 2, 3, 6, 12]) {
    step = next
    if (months.filter((m) => m.n % step === 0).length <= most) break
  }
  return months.filter((m) => m.n % step === 0).map((m) => ({ day: m.day, unit: 'month' }))
}
