import { springStep } from '../src/tilt.ts'

function assert(cond, msg) {
  if (!cond) throw new Error(msg)
}

/** Runs the springs at a frame rate until they rest; returns the seconds it took and the widest swing of the first one. */
function run(springs, to, held, fps) {
  let min = Infinity
  let max = -Infinity
  for (let n = 1; n <= fps * 5; n++) {
    const rest = springStep(springs, to, held, 1 / fps)
    min = Math.min(min, springs[0].at)
    max = Math.max(max, springs[0].at)
    if (rest) return { s: n / fps, min, max }
  }
  throw new Error(`no rest after 5 s at ${fps} fps: ${JSON.stringify(springs)}`)
}

for (const fps of [24, 60, 144, 240]) {
  const springs = [{ at: 0, v: 0 }, { at: 0, v: 0 }, { at: 0, v: 0 }]
  const up = run(springs, [1, -1, 1], true, fps)
  assert(springs.map((p) => p.at).join() === '1,-1,1' && springs.every((p) => p.v === 0), `${fps} fps: rests exactly on the pointer`)
  assert(up.s < 0.8 && up.max < 1.05, `${fps} fps: quick and firm under the pointer: ${JSON.stringify(up)}`)

  const across = run(springs, [-1, 1, 1], true, fps)
  assert(across.min > -1.1, `${fps} fps: from corner to corner without flying past: ${JSON.stringify(across)}`)

  const back = run(springs, [0, 0, 0], false, fps)
  assert(springs.every((p) => p.at === 0 && p.v === 0), `${fps} fps: exactly flat in the end, so the picture is sharp again`)
  assert(back.max > 0.03 && back.max < 0.25 && back.s < 1.5, `${fps} fps: let go it swings a little past flat and settles: ${JSON.stringify(back)}`)
}

// Let go in the middle of a fast move: never much further than the card can lean.
const thrown = [{ at: 0, v: 0 }]
for (let i = 0; i < 6; i++) springStep(thrown, [1], true, 1 / 60)
const { max } = run(thrown, [0], false, 60)
assert(max < 1, `a card let go in motion does not lean further than under the pointer: ${max}`)

// The first frame has no time behind it, the one after a hidden window far too much.
const p = [{ at: 0.5, v: 0 }]
assert(!springStep(p, [1], true, 0) && p[0].at === 0.5, 'no time, no movement')
springStep(p, [1], true, 60)
assert(p[0].at > 0.5 && p[0].at < 1, `a long pause does not fling the card: ${p[0].at}`)

// Resting springs stay where they are, and one that still moves keeps all of them going.
assert(springStep([{ at: 0, v: 0 }], [0], false, 1 / 60), 'already there')
assert(!springStep([{ at: 1, v: 0 }, { at: 0, v: 0 }], [1, 1], true, 1 / 60), 'one is still on its way')
assert(!springStep([{ at: 0, v: 3 }], [0], false, 1 / 60), 'passing through the target is not resting')

console.log('check_tilt ok')
