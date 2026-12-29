// Pulls benches from OpenStreetMap (Overpass API) for a map viewport and
// caches them in Postgres. OSM data is ODbL-licensed; the app credits
// "© OpenStreetMap contributors" wherever it is shown.

import { createClient } from 'jsr:@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

// Ordered by what actually answers. overpass-api.de has been returning 406 to
// every caller and kumi 504/429, so both sit at the back; putting them first
// meant burning two timeouts before reaching a working instance. The start
// index rotates per call so no single volunteer instance carries the load.
const OVERPASS_ENDPOINTS = [
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.openstreetmap.fr/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
]

const GRID = 0.1
const TILE_TTL_DAYS = 30
const MAX_TILES_PER_CALL = 16

type Tile = { key: string; minLat: number; minLng: number; maxLat: number; maxLng: number }

function r6(n: number) {
  return Number(n.toFixed(6))
}

function tilesFor(minLat: number, minLng: number, maxLat: number, maxLng: number): Tile[] {
  const tiles: Tile[] = []
  const lat0 = Math.floor(minLat / GRID)
  const lat1 = Math.floor(maxLat / GRID)
  const lng0 = Math.floor(minLng / GRID)
  const lng1 = Math.floor(maxLng / GRID)

  for (let y = lat0; y <= lat1; y++) {
    for (let x = lng0; x <= lng1; x++) {
      tiles.push({
        key: `${y}_${x}`,
        minLat: r6(y * GRID),
        minLng: r6(x * GRID),
        maxLat: r6((y + 1) * GRID),
        maxLng: r6((x + 1) * GRID),
      })
    }
  }
  return tiles
}

async function overpass(query: string): Promise<{ json: any; endpoint: string }> {
  const errors: string[] = []
  // Spread load: start somewhere different each call, then wrap around.
  const offset = Math.floor(Math.random() * 3)
  const ordered = OVERPASS_ENDPOINTS.map(
    (_, i) => OVERPASS_ENDPOINTS[(i + offset) % OVERPASS_ENDPOINTS.length]
  )

  for (const endpoint of ordered) {
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': 'BenchMog/1.0 (+https://benchmog.vercel.app) OpenStreetMap bench mapping',
          Accept: 'application/json',
        },
        body: 'data=' + encodeURIComponent(query),
      })

      const text = await res.text()
      if (!res.ok) {
        errors.push(`${endpoint} -> HTTP ${res.status}: ${text.slice(0, 160)}`)
        continue
      }
      try {
        const json = JSON.parse(text)
        if (json?.remark && !Array.isArray(json?.elements)) {
          errors.push(`${endpoint} -> remark: ${String(json.remark).slice(0, 160)}`)
          continue
        }
        return { json, endpoint }
      } catch {
        errors.push(`${endpoint} -> non-JSON: ${text.slice(0, 160)}`)
      }
    } catch (err) {
      errors.push(`${endpoint} -> ${String(err).slice(0, 160)}`)
    }
  }
  throw new Error('Overpass failed. ' + errors.join(' | '))
}

function parseSeats(v: unknown): number | null {
  const n = parseInt(String(v ?? ''), 10)
  return Number.isFinite(n) && n > 0 && n < 50 ? n : null
}

function parseBackrest(v: unknown): boolean | null {
  if (v === 'yes') return true
  if (v === 'no') return false
  return null
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const jsonResponse = (payload: unknown, status = 200) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...CORS, 'Content-Type': 'application/json' },
    })

  try {
    const body = await req.json().catch(() => ({}))
    const minLat = Number(body.minLat)
    const minLng = Number(body.minLng)
    const maxLat = Number(body.maxLat)
    const maxLng = Number(body.maxLng)
    const force = body.force === true

    if (![minLat, minLng, maxLat, maxLng].every(Number.isFinite)) {
      return jsonResponse({ error: 'bbox required' }, 400)
    }

    const area = Math.abs(maxLat - minLat) * Math.abs(maxLng - minLng)
    if (area > 4) return jsonResponse({ synced: 0, skipped: 'area_too_large' })

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } }
    )

    const candidates = tilesFor(minLat, minLng, maxLat, maxLng)
    const keys = candidates.map((t) => t.key)

    const { data: existing } = await supabase
      .from('osm_tiles')
      .select('tile_key, synced_at')
      .in('tile_key', keys)

    const cutoff = Date.now() - TILE_TTL_DAYS * 86_400_000
    const fresh = force
      ? new Set<string>()
      : new Set(
          (existing ?? [])
            .filter((t: any) => new Date(t.synced_at).getTime() > cutoff)
            .map((t: any) => t.tile_key)
        )

    const stale = candidates.filter((t) => !fresh.has(t.key)).slice(0, MAX_TILES_PER_CALL)

    if (stale.length === 0) {
      return jsonResponse({ synced: 0, cached: true, tiles: candidates.length })
    }

    const unions = stale
      .map((t) => `node["amenity"="bench"](${t.minLat},${t.minLng},${t.maxLat},${t.maxLng});`)
      .join('\n')
    const query = `[out:json][timeout:120];\n(\n${unions}\n);\nout body;`

    const { json, endpoint } = await overpass(query)
    const elements: any[] = Array.isArray(json?.elements) ? json.elements : []

    const benches = elements
      .filter((e) => e.type === 'node' && Number.isFinite(e.lat) && Number.isFinite(e.lon))
      .map((e) => ({
        osm_id: e.id,
        osm_type: 'node',
        name: e.tags?.name ?? e.tags?.inscription ?? null,
        lat: e.lat,
        lng: e.lon,
        backrest: parseBackrest(e.tags?.backrest),
        material: e.tags?.material ?? null,
        seats: parseSeats(e.tags?.seats),
      }))

    let upserted = 0
    for (let i = 0; i < benches.length; i += 400) {
      const chunk = benches.slice(i, i + 400)
      const { data, error } = await supabase.rpc('upsert_osm_benches', { p_benches: chunk })
      if (error) throw new Error('upsert failed: ' + error.message)
      upserted += data ?? 0
    }

    for (const t of stale) {
      const count = benches.filter(
        (b) => b.lat >= t.minLat && b.lat < t.maxLat && b.lng >= t.minLng && b.lng < t.maxLng
      ).length
      await supabase.rpc('mark_tile_synced', {
        p_tile_key: t.key,
        p_min_lat: t.minLat,
        p_min_lng: t.minLng,
        p_max_lat: t.maxLat,
        p_max_lng: t.maxLng,
        p_count: count,
      })
    }

    return jsonResponse({
      synced: upserted,
      found: benches.length,
      tiles_synced: stale.length,
      tiles_cached: fresh.size,
      endpoint,
      attribution: '© OpenStreetMap contributors',
    })
  } catch (err) {
    return jsonResponse({ error: String(err instanceof Error ? err.message : err) }, 500)
  }
})
