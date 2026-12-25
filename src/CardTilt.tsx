import { useEffect, useRef, type ReactNode } from 'react'
import { springStep } from './tilt'

/** Left to right and top to bottom from -1 to 1, the light from 0 to 1 (styles.css turns them into the look). */
const VARS = ['--tilt-x', '--tilt-y', '--tilt-light']

/**
 * The large card art, leaning towards the pointer like a card in the hand, with a light that follows; `foil` adds
 * the shine of a foil print. A pointer move only writes CSS variables, once per frame: no render, no layout.
 * Touch and reduced motion keep the plain picture. Needs the card's id as `key`: the next card starts flat, also
 * under a pointer that rests on it (arrow keys), and leans with the next move.
 */
export function CardTilt({ foil, children }: { foil: boolean; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)')
    const springs = VARS.map(() => ({ at: 0, v: 0 }))
    let to = [0, 0, 0]
    let frame = 0
    let last = 0

    const step = (now: number) => {
      const held = to[2] > 0
      const rest = springStep(springs, to, held, last && (now - last) / 1000)
      last = rest ? 0 : now
      frame = rest ? 0 : requestAnimationFrame(step)
      VARS.forEach((name, i) => el.style.setProperty(name, springs[i].at.toFixed(4)))
      // Flat again: nothing stays on the picture, no transform and no layer, so it is as sharp as before.
      el.classList.toggle('on', held || !rest)
    }
    const lean = (x: number, y: number, light: number) => {
      to = [x, y, light]
      frame ||= requestAnimationFrame(step)
    }
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || calm.matches) return
      // Measured on every move: the panel scrolls, grows and turns Battlefields under the pointer.
      const r = el.getBoundingClientRect()
      const at = (v: number, from: number, size: number) => Math.max(-1, Math.min(1, ((v - from) / size) * 2 - 1))
      lean(at(e.clientX, r.left, r.width), at(e.clientY, r.top, r.height), 1)
    }
    const leave = () => { if (to[2]) lean(0, 0, 0) }

    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    return () => {
      cancelAnimationFrame(frame)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
    }
  }, [])

  return <div ref={box} className="card-tilt" data-foil={foil || undefined}>{children}</div>
}
