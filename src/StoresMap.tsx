import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { StoreHit } from './stores'

export type MapCenter = { lat: number; lng: number }

type Props = {
  center: MapCenter | null
  radiusKm: number
  hits: StoreHit[]
  emptyHint: string
  /** Fit markers and skip the radius circle (Ganz Deutschland). */
  fitHits?: boolean
  /** Store whose pin stands out (pointer over its card in the list). */
  highlightId?: string | null
  /** Lines under the store name in the hover tooltip (its next events). */
  tooltipLines?: (h: StoreHit) => string[]
  /** The store under the pointer, null when it leaves the pin. */
  onPoint: (id: string | null) => void
  /** A click on a pin. */
  onPick: (id: string) => void
}

const DE_CENTER: [number, number] = [51.1657, 10.4515]
const DE_ZOOM = 6

function storeDivIcon() {
  return L.divIcon({
    className: 'stores-marker',
    html: '<span class="stores-marker-dot"></span>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  })
}

function centerDivIcon() {
  return L.divIcon({
    className: 'stores-marker stores-marker-center',
    html: '<span class="stores-marker-pin"></span>',
    iconSize: [22, 22],
    iconAnchor: [11, 11],
  })
}

export function StoresMap({ center, radiusKm, hits, emptyHint, fitHits = false, highlightId = null, tooltipLines, onPoint, onPick }: Props) {
  // The markers are only built for new results, so they always call the newest functions.
  const calls = useRef({ onPoint, onPick })
  calls.current = { onPoint, onPick }
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const circleRef = useRef<L.Circle | null>(null)
  const centerMarkerRef = useRef<L.Marker | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const lastFitKey = useRef<string>('')
  const markerById = useRef(new Map<string, L.Marker>())

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      zoomControl: true,
      attributionControl: true,
      scrollWheelZoom: true,
    }).setView(DE_CENTER, DE_ZOOM)

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map)

    markersLayerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    const ro = new ResizeObserver(() => {
      map.invalidateSize({ animate: false })
    })
    ro.observe(containerRef.current)

    const t = window.setTimeout(() => map.invalidateSize({ animate: false }), 80)

    return () => {
      window.clearTimeout(t)
      ro.disconnect()
      map.remove()
      mapRef.current = null
      circleRef.current = null
      centerMarkerRef.current = null
      markersLayerRef.current = null
      lastFitKey.current = ''
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const layer = markersLayerRef.current
    if (!map || !layer) return

    layer.clearLayers()
    markerById.current.clear()

    if (!center) {
      if (circleRef.current) {
        map.removeLayer(circleRef.current)
        circleRef.current = null
      }
      if (centerMarkerRef.current) {
        map.removeLayer(centerMarkerRef.current)
        centerMarkerRef.current = null
      }
      map.setView(DE_CENTER, DE_ZOOM)
      lastFitKey.current = ''
      return
    }

    const { lat, lng } = center
    const meters = Math.max(500, radiusKm * 1000)

    if (!circleRef.current) {
      circleRef.current = L.circle([lat, lng], {
        radius: meters,
        color: '#e0a33a',
        weight: 2,
        fillColor: '#e0a33a',
        fillOpacity: 0.12,
      }).addTo(map)
    } else {
      circleRef.current.setLatLng([lat, lng])
      circleRef.current.setRadius(meters)
    }

    if (!centerMarkerRef.current) {
      centerMarkerRef.current = L.marker([lat, lng], { icon: centerDivIcon(), zIndexOffset: 600 }).addTo(map)
    } else {
      centerMarkerRef.current.setLatLng([lat, lng])
    }

    const placed: L.LatLngTuple[] = []
    for (const h of hits) {
      if (h.lat == null || h.lng == null) continue
      placed.push([h.lat, h.lng])
      const m = L.marker([h.lat, h.lng], { icon: storeDivIcon() })
      m.on('mouseover', () => calls.current.onPoint(h.id))
      m.on('mouseout', () => calls.current.onPoint(null))
      m.on('click', () => calls.current.onPick(h.id))
      const lines = tooltipLines?.(h) || []
      m.bindTooltip(
        `<strong>${escapeHtml(h.name)}</strong>` + lines.map((l) => `<br/>${escapeHtml(l)}`).join(''),
        { direction: 'top', offset: [0, -10], className: 'stores-tooltip' },
      )
      markerById.current.set(h.id, m)
      layer.addLayer(m)
    }

    if (fitHits) {
      if (circleRef.current) {
        map.removeLayer(circleRef.current)
        circleRef.current = null
      }
      if (centerMarkerRef.current) {
        map.removeLayer(centerMarkerRef.current)
        centerMarkerRef.current = null
      }
      const fitKey = `hits:${placed.map((pt) => pt.join(',')).join('|')}`
      if (fitKey !== lastFitKey.current) {
        lastFitKey.current = fitKey
        if (placed.length) {
          try {
            map.fitBounds(L.latLngBounds(placed), { padding: [28, 28], maxZoom: 8 })
          } catch {
            map.setView(DE_CENTER, DE_ZOOM)
          }
        } else {
          map.setView(DE_CENTER, DE_ZOOM)
        }
      }
      map.invalidateSize({ animate: false })
      return
    }

    // Fit to circle when center changes or radius jumps a lot; avoid fighting live drag.
    const fitKey = `${lat.toFixed(4)},${lng.toFixed(4)}`
    if (fitKey !== lastFitKey.current) {
      lastFitKey.current = fitKey
      try {
        map.fitBounds(circleRef.current.getBounds(), { padding: [28, 28], maxZoom: 12 })
      } catch {
        map.setView([lat, lng], 10)
      }
    } else if (circleRef.current) {
      // Keep circle in view when radius grows beyond current viewport
      const b = circleRef.current.getBounds()
      if (!map.getBounds().contains(b)) {
        map.fitBounds(b, { padding: [28, 28], maxZoom: 12 })
      }
    }

    map.invalidateSize({ animate: false })
  }, [center, radiusKm, hits, fitHits, tooltipLines])

  // Only a class on the pin that stands out: rebuilding the markers would close an open tooltip. It runs after every
  // rebuild, so the new pin gets it too.
  useEffect(() => {
    const m = highlightId ? markerById.current.get(highlightId) : undefined
    const pin = m?.getElement()
    if (!m || !pin) return
    pin.classList.add('stores-marker-sel')
    m.setZIndexOffset(1000)
    return () => {
      pin.classList.remove('stores-marker-sel')
      m.setZIndexOffset(0)
    }
  }, [highlightId, center, radiusKm, hits, fitHits, tooltipLines])

  return (
    <div className="stores-map-wrap">
      <div ref={containerRef} className="stores-map" role="img" aria-label="map" />
      {!center && <div className="stores-map-empty">{emptyHint}</div>}
    </div>
  )
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}
