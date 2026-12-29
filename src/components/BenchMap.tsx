'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Map as MLMap, Marker, NavigationControl, AttributionControl, type GeoJSONSource, type LngLatBounds, type MapLayerMouseEvent, setWorkerUrl } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'

// Turbopack rewrites the URL MapLibre uses to find its own worker, and the
// rewritten path 404s to Next's HTML page, which the browser rejects as the
// wrong MIME type — the map then renders black with only "Worker failed to
// load" in the console. scripts/copy-maplibre-worker.mjs copies the worker
// into public/ on predev and prebuild, so point MapLibre straight at it.
setWorkerUrl('/maplibre-gl-worker.mjs')

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { darkMapStyle, SATELLITE_LAYER_ID, SATELLITE_IS_HIGH_RES } from '@/lib/mapStyle'
import type { MapBench } from '@/lib/types'
import { BenchSheet } from '@/components/BenchSheet'
import { MapSearch } from '@/components/MapSearch'

const UK_CENTRE: [number, number] = [-2.5, 54.0]

type Props = {
  initialBenches?: MapBench[]
  focusBenchId?: string
  focusCentre?: [number, number]
}

export function BenchMap({ initialBenches = [], focusBenchId, focusCentre }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<MLMap | null>(null)
  const benchCache = useRef<Map<string, MapBench>>(new Map())
  const syncedKeys = useRef<Set<string>>(new Set())
  const fetchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const reloadRef = useRef<() => void>(() => {})

  const [ready, setReady] = useState(false)
  const [loading, setLoading] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [count, setCount] = useState(0)
  const [selected, setSelected] = useState<MapBench | null>(null)
  const [locating, setLocating] = useState(false)
  const [userPos, setUserPos] = useState<[number, number] | null>(null)
  const [noWebgl, setNoWebgl] = useState(false)
  const [satellite, setSatellite] = useState(false)

  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()

  /** Push the accumulated benches into the map's two GeoJSON sources. */
  const paint = useCallback(() => {
    const map = mapRef.current
    if (!map || !map.getSource('benches')) return

    const all = [...benchCache.current.values()]
    const toFeature = (b: MapBench) => ({
      type: 'Feature' as const,
      id: b.id,
      geometry: { type: 'Point' as const, coordinates: [b.lng, b.lat] },
      properties: {
        id: b.id,
        name: b.name ?? '',
        rating: b.avg_rating ?? 0,
        ratings: b.rating_count,
        photos: b.photo_count,
        checkins: b.checkin_count,
        secret: b.is_secret ? 1 : 0,
        secret_title: b.secret_title ?? '',
        streak: b.required_streak,
      },
    })

    const ordinary = all.filter((b) => !b.is_secret)
    const secret = all.filter((b) => b.is_secret)

    ;(map.getSource('benches') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: ordinary.map(toFeature),
    })
    ;(map.getSource('secret-benches') as GeoJSONSource).setData({
      type: 'FeatureCollection',
      features: secret.map(toFeature),
    })

    // Not setCount here: at wide zooms the viewport query is thinned, so the
    // number of markers is far lower than the number of benches in view. The
    // real figure comes from benches_in_bbox_count in loadBenches.
  }, [])

  /** Ask OpenStreetMap for benches in this viewport, then reload from the DB. */
  const syncFromOsm = useCallback(
    async (bounds: LngLatBounds, onDone: () => void) => {
      const key = [
        Math.round(bounds.getSouth() * 10),
        Math.round(bounds.getWest() * 10),
        Math.round(bounds.getNorth() * 10),
        Math.round(bounds.getEast() * 10),
      ].join(':')

      if (syncedKeys.current.has(key)) return
      syncedKeys.current.add(key)

      setSyncing(true)
      try {
        const { data: sessionData } = await supabase.auth.getSession()
        const token =
          sessionData.session?.access_token ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

        const res = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/sync-benches`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            },
            body: JSON.stringify({
              minLat: bounds.getSouth(),
              minLng: bounds.getWest(),
              maxLat: bounds.getNorth(),
              maxLng: bounds.getEast(),
            }),
          }
        )
        const json = await res.json().catch(() => null)
        if (json && (json.synced > 0 || json.tiles_synced > 0)) onDone()
      } catch {
        // Offline or Overpass is busy — the cached benches still show.
      } finally {
        setSyncing(false)
      }
    },
    [supabase]
  )

  const loadBenches = useCallback(async () => {
    const map = mapRef.current
    if (!map) return

    const zoom = map.getZoom()
    // The landing view sits at 5.4, so gating at 7.5 meant a first-time visitor
    // was met by an empty country and "0 benches here". Load from 5 and let the
    // clusterer do the work: the viewport query is capped at 1000 rows, which is
    // plenty to show benches are everywhere, and panning fills in the rest.
    if (zoom < 5) {
      setLoading(false)
      return
    }

    const bounds = map.getBounds()
    setLoading(true)

    const box = {
      min_lat: bounds.getSouth(),
      min_lng: bounds.getWest(),
      max_lat: bounds.getNorth(),
      max_lng: bounds.getEast(),
    }

    // Two queries: the markers to draw, and how many benches are really in view.
    // Wide viewports hold far more than PostgREST will return (it caps a response
    // at 1000 rows), so benches_in_bbox thins them to an even spread across the
    // area and the honest total comes from the count.
    const [{ data, error }, { data: total }] = await Promise.all([
      supabase.rpc('benches_in_bbox', { ...box, max_rows: 1000 }),
      supabase.rpc('benches_in_bbox_count', box),
    ])

    if (typeof total === 'number') setCount(total)

    if (!error && data) {
      for (const b of data as MapBench[]) benchCache.current.set(b.id, b)
      paint()

      // Thin coverage at street zoom usually means this area was never pulled
      // from OpenStreetMap. Fetch it, then repaint.
      if (zoom >= 11 && (data as MapBench[]).length < 25) {
        void syncFromOsm(bounds, () => reloadRef.current())
      }
    }
    setLoading(false)
  }, [supabase, paint, syncFromOsm])

  const scheduleLoad = useCallback(() => {
    if (fetchTimer.current) clearTimeout(fetchTimer.current)
    fetchTimer.current = setTimeout(() => void loadBenches(), 320)
  }, [loadBenches])

  // Lets the OSM sync callback reach the current loader without a cycle
  useEffect(() => {
    reloadRef.current = () => void loadBenches()
  }, [loadBenches])

  // ---- map setup ----
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    // MapLibre 6 needs WebGL2 and throws from the constructor without it. That
    // exception escapes the effect and takes the whole page down to Next's error
    // screen, so check first and show something useful instead.
    try {
      const probe = document.createElement('canvas')
      if (!probe.getContext('webgl2')) {
        setNoWebgl(true)
        return
      }
    } catch {
      setNoWebgl(true)
      return
    }

    const map = new MLMap({
      container: containerRef.current,
      style: darkMapStyle,
      center: focusCentre ?? UK_CENTRE,
      zoom: focusCentre ? 15 : 5.4,
      minZoom: 4,
      maxZoom: 19,
      attributionControl: false,
      maxBounds: [
        [-14, 47.5],
        [5, 62.5],
      ],
    })
    mapRef.current = map

    // Compact: with satellite on, the full credit (OSM, OpenFreeMap, EOX,
    // Copernicus, CC BY 4.0) wraps to three lines on a phone, covering a
    // quarter of the map and the zoom control. Collapsing it to the standard
    // "i" pill keeps every word of the required wording intact one tap away
    // rather than shortening legally required text, and /about carries the
    // same credits in full, always visible.
    map.addControl(new AttributionControl({ compact: true }), 'bottom-right')
    map.addControl(
      new NavigationControl({ showCompass: false }),
      'bottom-right'
    )

    map.on('load', () => {
      // --- ordinary benches, clustered ---
      map.addSource('benches', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
        cluster: true,
        clusterRadius: 52,
        clusterMaxZoom: 15,
      })

      map.addLayer({
        id: 'cluster-glow',
        type: 'circle',
        source: 'benches',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#c8ff4d',
          'circle-opacity': 0.12,
          'circle-radius': [
            'interpolate', ['linear'], ['get', 'point_count'],
            2, 18, 50, 28, 500, 40, 3000, 54,
          ],
        },
      })

      map.addLayer({
        id: 'clusters',
        type: 'circle',
        source: 'benches',
        filter: ['has', 'point_count'],
        paint: {
          'circle-color': '#1e2620',
          'circle-stroke-color': '#c8ff4d',
          'circle-stroke-width': 1.5,
          'circle-radius': [
            'interpolate', ['linear'], ['get', 'point_count'],
            2, 13, 50, 19, 500, 27, 3000, 36,
          ],
        },
      })

      map.addLayer({
        id: 'cluster-count',
        type: 'symbol',
        source: 'benches',
        filter: ['has', 'point_count'],
        layout: {
          'text-field': ['get', 'point_count_abbreviated'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 12,
        },
        paint: { 'text-color': '#f4f7f2' },
      })

      map.addLayer({
        id: 'bench-points',
        type: 'circle',
        source: 'benches',
        filter: ['!', ['has', 'point_count']],
        paint: {
          'circle-color': [
            'case',
            ['>', ['get', 'photos'], 0], '#ff9a3c',
            '#c8ff4d',
          ],
          'circle-radius': [
            'interpolate', ['linear'], ['zoom'],
            11, 3.5, 14, 5.5, 17, 9,
          ],
          'circle-stroke-color': '#080a08',
          'circle-stroke-width': 1.5,
          'circle-opacity': 0.95,
        },
      })

      // --- secret benches: never clustered, always gold ---
      map.addSource('secret-benches', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      })

      map.addLayer({
        id: 'secret-halo',
        type: 'circle',
        source: 'secret-benches',
        paint: {
          'circle-color': '#ffd166',
          'circle-opacity': 0.18,
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 10, 12, 18, 17, 30],
        },
      })

      map.addLayer({
        id: 'secret-points',
        type: 'circle',
        source: 'secret-benches',
        paint: {
          'circle-color': '#ffd166',
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 4.5, 12, 7, 17, 11],
          'circle-stroke-color': '#080a08',
          'circle-stroke-width': 2,
        },
      })

      map.addLayer({
        id: 'secret-label',
        type: 'symbol',
        source: 'secret-benches',
        minzoom: 9,
        layout: {
          'text-field': ['get', 'secret_title'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-offset': [0, 1.4],
          'text-anchor': 'top',
          'text-max-width': 10,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#ffd166',
          'text-halo-color': '#080a08',
          'text-halo-width': 1.6,
        },
      })

      const openBench = (e: MapLayerMouseEvent) => {
        const f = e.features?.[0]
        if (!f) return
        const id = f.properties?.id as string
        const bench = benchCache.current.get(id)
        if (bench) setSelected(bench)
      }

      map.on('click', 'bench-points', openBench)
      map.on('click', 'secret-points', openBench)

      map.on('click', 'clusters', async (e: MapLayerMouseEvent) => {
        const f = e.features?.[0]
        if (!f) return
        const source = map.getSource('benches') as GeoJSONSource
        const zoom = await source.getClusterExpansionZoom(
          f.properties?.cluster_id as number
        )
        map.easeTo({
          center: (f.geometry as GeoJSON.Point).coordinates as [number, number],
          zoom: Math.min(zoom + 0.4, 18),
        })
      })

      for (const layer of ['bench-points', 'secret-points', 'clusters']) {
        map.on('mouseenter', layer, () => {
          map.getCanvas().style.cursor = 'pointer'
        })
        map.on('mouseleave', layer, () => {
          map.getCanvas().style.cursor = ''
        })
      }

      for (const b of initialBenches) benchCache.current.set(b.id, b)
      paint()
      // Bring back whichever basemap they last chose.
      try {
        if (localStorage.getItem('benchmog:satellite') === '1') {
          map.setLayoutProperty(SATELLITE_LAYER_ID, 'visibility', 'visible')
          setSatellite(true)
        }
      } catch {
        // private browsing — fall back to the painted map
      }

      // MapLibre renders the compact attribution expanded on first load and
      // only collapses it once the "i" is clicked, which still buries the zoom
      // control on a phone. Start it collapsed; the pill is right there.
      map.getContainer()
        .querySelector('.maplibregl-ctrl-attrib.maplibregl-compact')
        ?.classList.remove('maplibregl-compact-show')

      setReady(true)
      void loadBenches()
    })

    map.on('moveend', scheduleLoad)

    return () => {
      if (fetchTimer.current) clearTimeout(fetchTimer.current)
      map.remove()
      mapRef.current = null
    }
    // Set up once; handlers read refs so they stay current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Open the sheet for a bench linked to directly
  useEffect(() => {
    if (!ready || !focusBenchId) return
    const bench = benchCache.current.get(focusBenchId)
    if (bench) setSelected(bench)
  }, [ready, focusBenchId])

  const locate = useCallback(() => {
    if (!navigator.geolocation) return
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords
        setUserPos([longitude, latitude])
        mapRef.current?.easeTo({ center: [longitude, latitude], zoom: 16, duration: 900 })
        setLocating(false)
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 }
    )
  }, [])

  // Keep a marker on the user's position
  useEffect(() => {
    const map = mapRef.current
    if (!map || !userPos || !ready) return

    const el = document.createElement('div')
    el.className = 'relative h-4 w-4'
    el.innerHTML = `
      <span class="absolute inset-0 rounded-full bg-sky-400/50 animate-pulse-ring"></span>
      <span class="absolute inset-0 rounded-full border-2 border-ink-950 bg-sky-400"></span>`

    const marker = new Marker({ element: el }).setLngLat(userPos).addTo(map)
    return () => {
      marker.remove()
    }
  }, [userPos, ready])

  const flyTo = useCallback((lng: number, lat: number, zoom = 15) => {
    mapRef.current?.flyTo({ center: [lng, lat], zoom, duration: 1200 })
  }, [])

  /** Imagery is a layer in the same style, so this never reloads the map. */
  const toggleSatellite = useCallback(() => {
    const map = mapRef.current
    if (!map) return
    setSatellite((on) => {
      const next = !on
      if (map.getLayer(SATELLITE_LAYER_ID)) {
        map.setLayoutProperty(SATELLITE_LAYER_ID, 'visibility', next ? 'visible' : 'none')
      }
      try {
        localStorage.setItem('benchmog:satellite', next ? '1' : '0')
      } catch {
        // private browsing — the choice just will not persist
      }
      return next
    })
  }, [])

  return (
    <div className="relative h-[calc(100dvh-5rem)] w-full">
      {/* h-full, not `absolute inset-0`: MapLibre adds .maplibregl-map to this
          element and its stylesheet sets `position: relative`, which beats the
          Tailwind `absolute` and leaves inset-0 with nothing to size against.
          The div then collapses to 0px and, because the same rule sets
          `overflow: hidden`, clips the canvas away entirely — the map renders
          into its buffer but nothing is visible. The parent already supplies
          the height, so fill it directly. */}
      <div ref={containerRef} className="h-full w-full" />

      {noWebgl && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-ink-950 px-6">
          <div className="max-w-sm text-center">
            <p className="font-display text-lg text-chalk">The map needs WebGL2</p>
            <p className="mt-2 text-sm leading-relaxed text-moss">
              Your browser has it switched off or does not support it. Everything
              else still works — you can browse the{' '}
              <a href="/feed" className="text-acid underline underline-offset-2">feed</a>{' '}
              and the{' '}
              <a href="/leaderboard" className="text-acid underline underline-offset-2">leaderboard</a>.
            </p>
          </div>
        </div>
      )}

      {/* Top bar */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 pt-safe">
        <div className="pointer-events-auto mx-auto flex max-w-2xl items-center gap-2 px-3 pb-2">
          <MapSearch onPick={flyTo} />
        </div>

        <div className="mx-auto flex max-w-2xl items-center gap-2 px-3 text-[11px]">
          <span className="pointer-events-auto rounded-full border border-ink-700 bg-ink-900/90 px-2.5 py-1 font-medium text-chalk-dim backdrop-blur">
            {count.toLocaleString('en-GB')} benches here
          </span>
          {(loading || syncing) && (
            <span className="pointer-events-auto rounded-full border border-acid/30 bg-acid/10 px-2.5 py-1 font-medium text-acid backdrop-blur">
              {syncing ? 'pulling from OpenStreetMap…' : 'loading…'}
            </span>
          )}
        </div>
      </div>

      {/* Locate me */}
      <button
        onClick={toggleSatellite}
        aria-label={satellite ? 'Switch to the map view' : 'Switch to satellite imagery'}
        aria-pressed={satellite}
        title={
          satellite && !SATELLITE_IS_HIGH_RES
            ? 'Sentinel-2 imagery, 10 m per pixel — good for terrain, too coarse to see a bench'
            : undefined
        }
        className={`absolute bottom-44 right-3 z-20 flex h-12 w-12 items-center justify-center rounded-2xl border shadow-lg backdrop-blur transition active:scale-95 ${
          satellite
            ? 'border-acid/50 bg-acid/15 text-acid'
            : 'border-ink-700 bg-ink-900/90 text-chalk-dim'
        }`}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="3" />
          <path d="M12 2a10 10 0 0 1 10 10M12 22A10 10 0 0 1 2 12" />
          <path d="M4.9 4.9a10 10 0 0 1 14.2 14.2" opacity="0.5" />
        </svg>
      </button>

      <button
        onClick={locate}
        aria-label="Find benches near me"
        className="absolute bottom-28 right-3 z-20 flex h-12 w-12 items-center justify-center rounded-2xl border border-ink-700 bg-ink-900/90 text-acid shadow-lg backdrop-blur transition active:scale-95"
      >
        {locating ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-acid border-t-transparent" />
        ) : (
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3.2" />
            <path d="M12 2v3M12 19v3M2 12h3M19 12h3" />
          </svg>
        )}
      </button>

      {/* Low-zoom hint */}
      {ready && count === 0 && !loading && (
        <div className="pointer-events-none absolute inset-x-0 bottom-32 z-10 flex justify-center px-6">
          <p className="rounded-2xl border border-ink-700 bg-ink-900/90 px-4 py-2.5 text-center text-xs text-chalk-dim backdrop-blur">
            Zoom in for every bench here, or tap the crosshair to jump to your location.
          </p>
        </div>
      )}

      {selected && (
        <BenchSheet
          bench={selected}
          userPos={userPos}
          onClose={() => setSelected(null)}
          onOpenFull={() => router.push(`/bench/${selected.id}`)}
        />
      )}
    </div>
  )
}
