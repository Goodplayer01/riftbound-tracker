import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { calm } from './motion'
import type { StoreHit } from './stores'

type Pin = { mark: L.Marker; h: StoreHit }

const GERMANY = L.latLngBounds([47.27, 5.87], [55.06, 15.04])
/** Farther out than this the pins are smaller, so hundreds of them do not hide the country. */
const FAR = 7
/** Room around what the map shows, and how close it goes at most. */
const FIT = { padding: [28, 28] as L.PointTuple, maxZoom: 12 }
const around = (at: { lat: number; lng: number }, km: number) => L.latLng(at.lat, at.lng).toBounds(km * 2000)
const icon = (size: number, className: string, html: string) => L.divIcon({ className: `stores-marker ${className}`, html, iconSize: [size, size], iconAnchor: [size / 2, size / 2] })
const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** A tooltip near the edge of the map moves over, or under its pin, instead of being cut off. Its tip stays at the pin. */
function keepInside(tip: L.Tooltip, box: HTMLElement) {
  const el = tip.getElement()
  if (!el) return
  const turn = (direction: L.Direction) => { tip.options.direction = direction; tip.options.offset = [0, direction === 'top' ? -10 : 10]; tip.update() }
  el.style.setProperty('--over', '0px')
  turn('top')
  const edge = box.getBoundingClientRect()
  if (el.getBoundingClientRect().top < edge.top + 6) turn('bottom')
  const { left, right } = el.getBoundingClientRect()
  el.style.setProperty('--over', `${Math.min(0, edge.right - 8 - right) + Math.max(0, edge.left + 8 - left)}px`)
}

/** The stores on a map: around a place with its radius, or all over Germany. New pins pop up, the others stay. */
export function StoresMap({ label, center, radiusKm, hits, busy, litId, linesOf, onPoint, onPick }: {
  label: string
  /** null: all of Germany. */
  center: { lat: number; lng: number } | null
  radiusKm: number
  hits: StoreHit[]
  /** A search is running: waves go out from the place. */
  busy: boolean
  /** Store whose pin stands out (pointer over its card in the list). */
  litId: string | null
  /** Lines under the store's name in the tooltip. */
  linesOf: (h: StoreHit) => string[]
  /** The store under the pointer, null when it leaves the pin. */
  onPoint: (id: string | null) => void
  /** A click on a pin. */
  onPick: (id: string) => void
}) {
  // A pin lives longer than one render, so it always calls the newest functions.
  const calls = useRef({ linesOf, onPoint, onPick })
  calls.current = { linesOf, onPoint, onPick }
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const ring = useRef<L.SVGOverlay>(null)
  const pins = useRef(new Map<string, Pin>())
  /** The map has been somewhere: from now on it flies. */
  const been = useRef(false)

  function show(part: L.LatLngBounds) {
    const m = map.current!
    if (been.current && !calm()) {
      // New pins wait until it has arrived.
      const wrap = box.current!.parentElement!
      m.flyToBounds(part, { ...FIT, duration: 0.9 })
      wrap.dataset.flying = ''
      m.once('moveend', () => { delete wrap.dataset.flying })
    } else m.fitBounds(part, { ...FIT, animate: false })
    been.current = true
  }

  useEffect(() => {
    // Half steps, so Germany fills the map. Its pictures are only ever made smaller, so they stay sharp.
    const m = L.map(box.current!, { zoomSnap: 0.5 })
    map.current = m
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(m)
    m.on('zoomend', () => box.current!.toggleAttribute('data-far', m.getZoom() < FAR))
    const sized = new ResizeObserver(() => m.invalidateSize({ animate: false }))
    sized.observe(box.current!)
    return () => {
      sized.disconnect()
      m.remove()
      map.current = null
      pins.current.clear()
      been.current = false
    }
  }, [])

  // The place with its radius.
  useEffect(() => {
    if (!center) return show(GERMANY)
    const part = around(center, radiusKm)
    // Leaflet stretches its own circles while it flies, lines and all. Laid over the map like a picture it stays sharp.
    const el = document.createElement('div')
    el.className = 'stores-ring'
    const circle = L.svgOverlay(el as unknown as SVGElement, part).addTo(map.current!)
    const mark = L.marker([center.lat, center.lng], { icon: icon(22, 'stores-marker-center', '<span class="stores-marker-pin"></span>'), zIndexOffset: 600, interactive: false, keyboard: false }).addTo(map.current!)
    ring.current = circle
    show(part)
    return () => {
      circle.remove()
      mark.remove()
      ring.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the radius has its own effect
  }, [center])

  // The circle follows the slider. The map only follows when it does not fit any more, or has become small in it.
  useEffect(() => {
    const m = map.current!
    if (!center || !ring.current) return
    const part = around(center, radiusKm)
    ring.current.setBounds(part)
    if (!m.getBounds().contains(part)) return show(part)
    const timer = window.setTimeout(() => { if (Math.min(m.getBoundsZoom(part, false, L.point(FIT.padding)), FIT.maxZoom) - m.getZoom() >= 1) show(part) }, 500)
    return () => window.clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new place brings its own circle
  }, [radiusKm])

  useEffect(() => {
    const m = map.current!
    const gone = new Map(pins.current)
    let fresh = 0
    for (const h of hits) {
      if (h.lat == null || h.lng == null) continue
      const had = pins.current.get(h.id)
      if (had) {
        gone.delete(h.id)
        if (had.h.lat !== h.lat || had.h.lng !== h.lng) had.mark.setLatLng([h.lat, h.lng])
        had.h = h
        continue
      }
      // The nearest first, one after the other.
      const mark = L.marker([h.lat, h.lng], { icon: icon(18, '', `<span class="stores-marker-dot" style="animation-delay:${Math.min(fresh++ * 22, 440)}ms"></span>`) })
      const pin: Pin = { mark, h }
      pins.current.set(h.id, pin)
      mark.on('mouseover', () => calls.current.onPoint(h.id))
        .on('mouseout', () => calls.current.onPoint(null))
        .on('click', () => calls.current.onPick(h.id))
        // What it says is only put together when somebody wants to read it.
        .bindTooltip(() => `<strong>${escapeHtml(pin.h.name)}</strong>${calls.current.linesOf(pin.h).map((l) => `<br/>${escapeHtml(l)}`).join('')}`, { direction: 'top', offset: [0, -10], className: 'stores-tooltip' })
        .on('tooltipopen', (e) => keepInside(e.tooltip, box.current!))
        .addTo(m)
    }
    for (const [id, { mark }] of gone) {
      pins.current.delete(id)
      const el = mark.getElement()
      if (!el || calm()) { mark.remove(); continue }
      el.classList.add('going')
      window.setTimeout(() => mark.remove(), 170)
    }
  }, [hits])

  // Only a class on the pin that stands out: its tooltip stays open.
  useEffect(() => {
    const mark = litId == null ? undefined : pins.current.get(litId)?.mark
    const el = mark?.getElement()
    if (!mark || !el) return
    el.classList.add('stores-marker-sel')
    mark.setZIndexOffset(1000)
    return () => {
      el.classList.remove('stores-marker-sel')
      mark.setZIndexOffset(0)
    }
  }, [litId, hits])

  return <div className={`stores-map-wrap${busy ? ' searching' : ''}`}><div ref={box} className="stores-map" role="img" aria-label={label} /></div>
}
