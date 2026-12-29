'use client'

import { useEffect, useRef, useState } from 'react'

type Place = {
  name: string
  detail: string
  lat: number
  lng: number
}

/**
 * Place search powered by Photon (photon.komoot.io), an open geocoder built on
 * OpenStreetMap data and designed for autocomplete. Results are biased to the UK.
 */
export function MapSearch({
  onPick,
}: {
  onPick: (lng: number, lat: number, zoom?: number) => void
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const abortRef = useRef<AbortController | null>(null)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const term = query.trim()
    if (term.length < 3) return

    const timer = setTimeout(async () => {
      abortRef.current?.abort()
      const controller = new AbortController()
      abortRef.current = controller
      setBusy(true)

      try {
        const url = new URL('https://photon.komoot.io/api/')
        url.searchParams.set('q', term)
        url.searchParams.set('limit', '6')
        url.searchParams.set('lang', 'en')
        // Bias towards Great Britain and Ireland
        url.searchParams.set('bbox', '-9.0,49.5,2.2,61.2')

        const res = await fetch(url, { signal: controller.signal })
        const json = await res.json()

        const places: Place[] = (json.features ?? [])
          .filter((f: { geometry?: { coordinates?: number[] } }) => f.geometry?.coordinates)
          .map((f: { properties: Record<string, string>; geometry: { coordinates: number[] } }) => {
            const p = f.properties
            const detail = [p.district, p.city, p.county, p.state]
              .filter((v, i, arr) => v && arr.indexOf(v) === i)
              .slice(0, 2)
              .join(', ')
            return {
              name: p.name ?? p.street ?? 'Unnamed place',
              detail: detail || p.country || '',
              lng: f.geometry.coordinates[0],
              lat: f.geometry.coordinates[1],
            }
          })

        setResults(places)
        setOpen(true)
      } catch {
        // Aborted or offline — leave the previous results alone.
      } finally {
        setBusy(false)
      }
    }, 280)

    return () => clearTimeout(timer)
  }, [query])

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  // Hide stale hits while the box is being cleared rather than clearing state in an effect
  const visible = query.trim().length < 3 ? [] : results

  return (
    <div ref={wrapRef} className="relative w-full">
      <div className="flex items-center gap-2 rounded-2xl border border-ink-700 bg-ink-900/92 px-3 py-2.5 shadow-lg backdrop-blur focus-within:border-acid/50">
        <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0 text-moss" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" />
        </svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => visible.length > 0 && setOpen(true)}
          placeholder="Search a town, hill or coast path…"
          aria-label="Search for a place"
          className="w-full bg-transparent text-sm text-chalk outline-none placeholder:text-moss"
          enterKeyHint="search"
        />
        {busy && (
          <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-moss border-t-transparent" />
        )}
        {query && !busy && (
          <button
            onClick={() => {
              setQuery('')
              setOpen(false)
            }}
            aria-label="Clear search"
            className="shrink-0 text-moss transition hover:text-chalk"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
        )}
      </div>

      {open && visible.length > 0 && (
        <ul className="animate-pop-in absolute inset-x-0 top-full z-30 mt-2 overflow-hidden rounded-2xl border border-ink-700 bg-ink-900/97 shadow-2xl backdrop-blur">
          {visible.map((place, i) => (
            <li key={`${place.lat}-${place.lng}-${i}`}>
              <button
                onClick={() => {
                  onPick(place.lng, place.lat, 14)
                  setOpen(false)
                  setQuery(place.name)
                }}
                className="flex w-full items-baseline gap-2 px-3.5 py-2.5 text-left transition hover:bg-ink-800"
              >
                <span className="truncate text-sm font-medium text-chalk">{place.name}</span>
                {place.detail && (
                  <span className="truncate text-xs text-moss">{place.detail}</span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
