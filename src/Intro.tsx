import { useEffect, useRef, useState } from 'react'
import { cardArt, preloadArt } from './cardImages'
import { calm, GLIDE, SPRING } from './motion'
import { publicAsset } from './RulesText'
import { SantaHat } from './SantaHat'
import { loadHand, saveHand } from './storage'

/** The hand of cards behind Dante, by their place beside the middle one: the most valuable card of the collection lies
 *  there, the next two beside it. */
const HAND = [0, -1, 1]
/** ms from the first frame: the hand is open, the app may come in. */
const OPEN = 880
/** ms: pictures of the page that are not there by then come in later. */
const PATIENCE = 1800
/** ms a whole hand is seen at least */
const LOOK = 450
/** ms the hand waits for its pictures at most, before it opens. They lie on the disk, so it is a moment nobody sees. */
const DRAW = 400
/** Kept until the app is closed: a reload (after an import) goes straight to the page. */
const SEEN = 'rb.introSeen'

let pickUp: ((pictures: string[]) => void) | null = null

/** The most valuable cards, for this start if its hand is still empty, and for the next one. */
export function layHand(pictures: string[]) {
  saveHand(pictures)
  pictures.forEach(preloadArt)
  pickUp?.(pictures)
}

/** The start of the app: a hand of cards opens behind Dante. Then he and the name fly to their place in the sidebar and
 *  the cards are dealt: each one turns into a block of the home page. Everything moves by transform and opacity alone,
 *  so it stays smooth while the app loads beneath. A click or a key cuts it short. */
export function Intro() {
  const [gone, setGone] = useState(() => sessionStorage.getItem(SEEN) != null)
  const [hand, setHand] = useState(loadHand)
  const [drawn, setDrawn] = useState(!hand.length)
  // Turned over in front of the user: the first start that knows of any cards.
  const [late, setLate] = useState(false)
  const el = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (gone || hand.length) return
    pickUp = (pictures) => { if (pictures.length && !el.current?.classList.contains('leaving')) { setLate(true); setHand(pictures) } }
    return () => { pickUp = null }
  }, [gone, hand])
  useEffect(() => {
    if (gone || drawn) return
    const open = () => setDrawn(true)
    const timer = setTimeout(open, DRAW)
    void Promise.allSettled(hand.map((url) => { const img = new Image(); img.src = cardArt(url)!; return img.decode() })).then(open)
    return () => clearTimeout(timer)
  }, [gone, drawn, hand])
  useEffect(() => {
    if (gone) return
    let frame = 0
    let start = 0
    let whole = 0
    let hurry = false
    let held: Animation[] | null = null
    const end = () => { sessionStorage.setItem(SEEN, '1'); setGone(true) }
    const look = (at: number) => {
      if (el.current!.querySelector('.intro-stage')) start ||= at
      const app = document.querySelector<HTMLElement>('.app')
      if (app && calm()) return end()
      if (app) held ??= hold(app)
      whole = pictured(el.current!) ? whole || at : 0
      if (app && start && (hurry || (at - start > OPEN && (at - start > PATIENCE || (whole && at - whole > LOOK && pictured(app)))))) { void deal(el.current!, app, held!).then(end, end); return }
      frame = requestAnimationFrame(look)
    }
    frame = requestAnimationFrame(look)
    const skip = () => { hurry = true }
    addEventListener('pointerdown', skip, true)
    addEventListener('keydown', skip, true)
    return () => { cancelAnimationFrame(frame); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true) }
  }, [gone])
  if (gone) return null
  return (
    <div className="intro" ref={el} aria-hidden="true">
      <div className="intro-canvas" />
      {drawn && <div className="intro-stage">
        <div className="intro-glow" />
        {HAND.map((i, n) => (
          <div key={i} className="intro-card" style={{ '--i': i, '--up': i ? undefined : '-16px', zIndex: 3 - Math.abs(i) } as React.CSSProperties}>
            <div className="intro-face">
              {hand[n] && <img className={late ? 'late' : undefined} src={cardArt(hand[n])} alt="" onLoad={show} />}
              <i />
            </div>
          </div>
        ))}
        <div className="intro-dante">
          <div>
            <img src={publicAsset('dante.png')} alt="" />
            <SantaHat />
          </div>
        </div>
        <div className="intro-name"><b>Deakrix</b></div>
      </div>}
    </div>
  )
}

/** The back of a card is seen until its picture is there. Battlefields lie on their side, in the hand they stand. */
function show({ currentTarget: img }: { currentTarget: HTMLImageElement }) {
  img.classList.toggle('lying', img.naturalWidth > img.naturalHeight)
  img.classList.add('there')
}

/** What appears with a movement of its own (rings, columns) waits until it can be seen. Not the page and the welcome
 *  screen as a whole, and not the Dante on it, whose place has to be known. */
function hold(app: HTMLElement) {
  const own = app.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation && a.effect?.getTiming().iterations === 1 && !(a.effect as KeyframeEffect).target?.matches('.main, .card-lightbox, .hs-dante'))
  for (const a of own) { a.pause(); a.currentTime = 0 }
  return own
}

const pictured = (app: HTMLElement) => [...app.querySelectorAll('img')].every((i) => i.complete || i.getBoundingClientRect().top > innerHeight)

type Look = { x: number; y: number; w: number; h: number; turn: number }
const middle = (r: DOMRect) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })
/** ms from one place to the other */
const FLIGHT = 640
/** A card grows late, so it is seen flying as a card first. */
const GROW = 'cubic-bezier(.5, 0, .15, 1)'

/** The app comes in. Async, so whatever goes wrong in here ends the intro too: it lies over the whole window. */
async function deal(intro: HTMLElement, app: HTMLElement, held: Animation[]) {
  const all: Animation[] = []
  const move = (el: Element | null | undefined, frames: Keyframe[], duration: number, delay = 0, easing = SPRING) => {
    if (el) all.push(el.animate(frames, { duration, delay, easing, fill: 'both' }))
  }
  const one = <T extends HTMLElement>(sel: string, from: ParentNode = intro) => from.querySelector<T>(sel)
  // The first start: the welcome screen lies over the page and has a big Dante of its own.
  const welcome = one('.card-lightbox.welcome', document)
  intro.classList.add('leaving')

  move(one('.intro-glow'), [{ opacity: 1 }, { opacity: 0 }], 320, 0, 'ease')

  // Dante and the name
  const settle = (el: HTMLElement | null, to: HTMLElement | null | undefined) => {
    if (!el || !to) return
    const a = el.getBoundingClientRect()
    const b = to.getBoundingClientRect()
    move(el, [{ transform: 'none' }, { transform: `translate(${b.left - a.left}px, ${b.top - a.top}px) scale(${b.width / a.width})` }], FLIGHT, 0, GLIDE)
    move(to, [{ opacity: 0 }, { opacity: 0 }], FLIGHT)
  }
  const face = welcome && one('.hs-dante', welcome)
  settle(one('.intro-dante'), welcome ? face : one('.brand-dante', app))
  if (welcome) {
    if (!face) move(one('.intro-dante'), [{ opacity: 1 }, { opacity: 0 }], 260)
    move(one('.intro-name'), [{ opacity: 1 }, { opacity: 0 }], 200)
    move(one('.intro-canvas'), [{ opacity: 1 }, { opacity: 0 }], 420, 0, 'ease')
  } else {
    settle(one('.intro-name'), one('.brand-title', app))
    // The page has the same canvas, so nothing is seen of this.
    one('.intro-canvas')!.style.visibility = 'hidden'
    move(one('.main', app), [{ opacity: 0 }, { opacity: 1 }], 220, 0, 'linear')
    move(one('.santa-hat', app), [{ opacity: 0 }, { opacity: 0 }], FLIGHT)
    move(one('.sidebar', app), [{ transform: 'translateX(-36px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 560)
    app.querySelectorAll('.side-search, .side-nav > *, .side-footer').forEach((row, i) => move(row, [{ transform: 'translateX(-18px)', opacity: 0 }, { transform: 'none', opacity: 1 }], 460, 90 + i * 24))
    move(one('.win-controls', app), [{ opacity: 0 }, { opacity: 1 }], 400, 200)
  }

  // The cards
  const cards = [...intro.querySelectorAll<HTMLElement>('.intro-card')]
  const looks: Look[] = cards.map((c) => {
    const m = new DOMMatrix(getComputedStyle(c).transform)
    const size = Math.hypot(m.a, m.b)
    return { ...middle(c.getBoundingClientRect()), w: c.offsetWidth * size, h: c.offsetHeight * size, turn: Math.atan2(m.b, m.a) }
  })
  const blocks = welcome ? [] : [...app.querySelectorAll<HTMLElement>('.home-page > :not(.home-band), .home-band > *')].filter((b) => b.getBoundingClientRect().top < innerHeight)
  // More blocks than cards: face down under each card of the hand lies another one.
  for (let i = cards.length; i < blocks.length; i++) {
    const twin = cards[i % HAND.length].cloneNode(true) as HTMLElement
    twin.firstElementChild!.replaceChildren()
    cards[0].before(twin)
    cards.push(twin)
  }
  /** `el`, laid out as `own`, goes from one look to another: it turns upright first and grows last. */
  const go = (el: HTMLElement, own: Omit<Look, 'turn'>, from: Look, to: Look, wait: number) => {
    const place = (l: Look) => ({ translate: `${l.x - own.x}px ${l.y - own.y}px` })
    move(el, [place(from), place(to)], FLIGHT, wait, GLIDE)
    move(el, [{ rotate: `${from.turn}rad` }, { rotate: `${to.turn}rad` }], FLIGHT * 0.6, wait, 'ease-out')
    move(el, [{ scale: `${from.w / own.w} ${from.h / own.h}` }, { scale: `${to.w / own.w} ${to.h / own.h}` }], FLIGHT, wait, GROW)
  }
  cards.forEach((card, i) => {
    const from = looks[i % HAND.length]
    const own = { x: card.offsetWidth / 2, y: card.offsetHeight / 2, w: card.offsetWidth, h: card.offsetHeight }
    card.classList.add('dealt')
    const block = blocks[i]
    const wait = i * 38
    if (!block) {
      // Nothing to deal it to: the hand closes and sinks.
      go(card, own, from, { ...looks[0], y: looks[0].y + 90, turn: 0 }, 0)
      move(card, [{ opacity: 1 }, { opacity: 0 }], 300, 0, 'ease')
      return
    }
    const r = block.getBoundingClientRect()
    const to: Look = { ...middle(r), w: r.width, h: r.height, turn: 0 }
    go(card, own, from, to, wait)
    go(block, to, from, to, wait)
    // A picture grows with its card and fills it, without being stretched. What is printed on a back keeps its size.
    const face = card.firstElementChild
    const front = face?.querySelector('.there')
    move(face, Array.from({ length: 11 }, (_, k) => {
      const x = (from.w + (to.w - from.w) * k / 10) / own.w
      const y = (from.h + (to.h - from.h) * k / 10) / own.h
      const size = front ? Math.max(x, y) : from.w / own.w
      return { scale: `${size / x} ${size / y}` }
    }), FLIGHT, wait, GROW)
    if (!front) move(face, [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], FLIGHT, wait, 'linear')
    move(card, [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.6 }, { opacity: 0 }], FLIGHT, wait, 'linear')
    move(block, [{ opacity: 0 }, { opacity: 0, offset: 0.1 }, { opacity: 1, offset: 0.35 }, { opacity: 1 }], FLIGHT, wait, 'linear')
    for (const part of block.children) move(part, [{ opacity: 0 }, { opacity: 0, offset: 0.4 }], FLIGHT, wait, 'ease')
  })
  setTimeout(() => { for (const a of held) a.play() }, 260)
  await Promise.allSettled(all.map((a) => a.finished))
  // What flew goes in the same frame as what it turned into appears; React takes it off the page a little later.
  intro.style.display = 'none'
  for (const a of all) a.cancel()
}
