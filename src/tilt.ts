/** A value on a spring: where it is and how fast it moves (per second). */
type Spring = { at: number; v: number }

/** Firm under the pointer, looser on the way back: a card let go swings a little past flat. */
const HELD = { k: 220, c: 26 }
const FREE = { k: 120, c: 13 }

/** Moves the springs on by `dt` seconds; true once all of them rest, exactly on their targets. */
export function springStep(springs: Spring[], to: number[], held: boolean, dt: number): boolean {
  const { k, c } = held ? HELD : FREE
  // After a long frame (hidden window, busy PC) the card goes on from where it was instead of flying off.
  const s = Math.min(dt, 1 / 30)
  springs.forEach((p, i) => {
    p.v += ((to[i] - p.at) * k - p.v * c) * s
    p.at += p.v * s
  })
  const rest = springs.every((p, i) => Math.abs(to[i] - p.at) < 0.004 && Math.abs(p.v) < 0.05)
  if (rest) springs.forEach((p, i) => { p.at = to[i]; p.v = 0 })
  return rest
}
