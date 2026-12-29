'use client'

import { useEffect, useRef } from 'react'
import { Map as MLMap, Marker, AttributionControl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { darkMapStyle } from '@/lib/mapStyle'

/** A small, non-interactive locator map for a single bench. */
export function MiniMap({
  lat,
  lng,
  secret = false,
  zoom = 15,
}: {
  lat: number
  lng: number
  secret?: boolean
  zoom?: number
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!ref.current) return

    const map = new MLMap({
      container: ref.current,
      style: darkMapStyle,
      center: [lng, lat],
      zoom,
      attributionControl: false,
      interactive: false,
    })

    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')

    const el = document.createElement('div')
    el.className = 'relative h-5 w-5'
    el.innerHTML = `
      <span class="absolute inset-0 rounded-full ${secret ? 'bg-gold/40' : 'bg-acid/40'} animate-pulse-ring"></span>
      <span class="absolute inset-[3px] rounded-full border-2 border-ink-950 ${secret ? 'bg-gold' : 'bg-acid'}"></span>`

    new Marker({ element: el }).setLngLat([lng, lat]).addTo(map)

    return () => map.remove()
  }, [lat, lng, zoom, secret])

  return <div ref={ref} className="h-44 w-full" aria-label="Map showing where this bench is" />
}
