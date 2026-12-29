/**
 * Curates BenchMog's "secret" benches from OpenStreetMap data.
 *
 * Inputs (fetched from the Overpass API, ODbL):
 *   vp.json     - benches within 120m of a tourism=viewpoint in the UK
 *   peaks.json  - UK peaks, hills and viewpoints (for elevation)
 *   places.json - UK towns and cities (for remoteness)
 *
 * Output: secret-benches.json — a ranked, regionally spread selection.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const DIR = process.argv[2] || '.'
const read = (f) => JSON.parse(readFileSync(`${DIR}/${f}`, 'utf8')).elements ?? []

const inUK = (e) =>
  e.lat >= 49.5 && e.lat <= 61.2 && e.lon >= -9.0 && e.lon <= 2.2

const benches = read('vp.json').filter((e) => e.type === 'node' && inUK(e))
const features = read('peaks.json').filter((e) => e.type === 'node' && inUK(e))
const places = read('places.json').filter((e) => e.type === 'node' && inUK(e))

const R = 6371
const toRad = (d) => (d * Math.PI) / 180
function haversine(aLat, aLng, bLat, bLng) {
  const dLat = toRad(bLat - aLat)
  const dLng = toRad(bLng - aLng)
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

// ---- spatial index (0.1deg buckets) so this doesn't run in O(n*m) ----
function index(items) {
  const m = new Map()
  for (const it of items) {
    const k = `${Math.floor(it.lat * 10)}_${Math.floor(it.lon * 10)}`
    if (!m.has(k)) m.set(k, [])
    m.get(k).push(it)
  }
  return m
}
function near(idx, lat, lon, ring = 2) {
  const y = Math.floor(lat * 10)
  const x = Math.floor(lon * 10)
  const out = []
  for (let dy = -ring; dy <= ring; dy++)
    for (let dx = -ring; dx <= ring; dx++) {
      const b = idx.get(`${y + dy}_${x + dx}`)
      if (b) out.push(...b)
    }
  return out
}

const featIdx = index(features)
const placeIdx = index(places)

const parseEle = (t) => {
  if (!t?.ele) return null
  const n = parseFloat(String(t.ele).replace(/[^0-9.\-]/g, ''))
  return Number.isFinite(n) && n > -20 && n < 1400 ? n : null
}

// ---- named regions, so a secret bench reads like a destination ----
const REGIONS = [
  ['Lake District',        54.20, 54.80, -3.45, -2.70],
  ['Snowdonia',            52.65, 53.20, -4.30, -3.50],
  ['Peak District',        53.00, 53.55, -2.10, -1.50],
  ['Yorkshire Dales',      54.00, 54.45, -2.60, -1.80],
  ['North York Moors',     54.30, 54.60, -1.30, -0.50],
  ['Dartmoor',             50.45, 50.75, -4.10, -3.70],
  ['Exmoor',               51.05, 51.25, -3.90, -3.30],
  ['Brecon Beacons',       51.75, 52.05, -3.70, -3.00],
  ['Pembrokeshire Coast',  51.60, 52.10, -5.35, -4.60],
  ['Cairngorms',           56.80, 57.30, -4.30, -2.90],
  ['Isle of Skye',         57.00, 57.75, -6.80, -5.80],
  ['Loch Lomond & Trossachs', 56.00, 56.50, -5.00, -4.20],
  ['Glen Coe & Lochaber',  56.55, 57.00, -5.40, -4.70],
  ['Northwest Highlands',  57.30, 58.70, -5.90, -4.40],
  ['Cornwall',             49.90, 50.95, -6.50, -4.20],
  ['Jurassic Coast',       50.55, 50.78, -3.10, -2.00],
  ['South Downs',          50.72, 51.10, -1.40,  0.40],
  ['Northumberland',       54.80, 55.90, -2.70, -1.40],
  ['Isle of Wight',        50.57, 50.78, -1.60, -1.05],
  ['Scottish Borders',     55.00, 55.90, -3.60, -2.00],
  ['Mourne & Antrim',      54.00, 55.30, -7.00, -5.40],
  ['Gower & South Wales',  51.50, 51.72, -4.35, -3.70],
  ['Mid Wales',            52.10, 52.90, -4.20, -3.00],
  ['Shropshire Hills',     52.35, 52.75, -3.10, -2.50],
  ['Cotswolds',            51.55, 52.15, -2.30, -1.55],
  ['Norfolk & Suffolk Coast', 52.30, 53.00, 0.50, 1.80],
  ['Isle of Arran & Ayrshire', 55.30, 55.80, -5.40, -4.60],
  ['Outer Hebrides',       56.70, 58.60, -7.80, -6.10],
  ['Orkney & Shetland',    58.70, 61.00, -3.50, -0.70],
  ['Fife & Angus Coast',   56.00, 56.90, -3.40, -2.30],
]

function regionFor(lat, lon) {
  for (const [name, minLat, maxLat, minLng, maxLng] of REGIONS) {
    if (lat >= minLat && lat <= maxLat && lon >= minLng && lon <= maxLng) return name
  }
  if (lon < -5.3 && lat > 54.0 && lat < 55.4) return 'Northern Ireland'
  if (lat > 56.0) return 'Scottish Highlands'
  if (lat > 54.8) return 'Southern Scotland'
  if (lon < -3.0 && lat > 51.3 && lat < 53.5) return 'Wales'
  if (lat < 51.1) return 'South of England'
  if (lat < 53.0) return 'Central England'
  return 'Northern England'
}

// ---- score every candidate ----
const scored = []
for (const b of benches) {
  const neighbours = near(featIdx, b.lat, b.lon, 1)
  let ele = null
  let anchor = null
  let anchorDist = Infinity

  for (const f of neighbours) {
    const d = haversine(b.lat, b.lon, f.lat, f.lon)
    if (d > 0.6) continue
    const e = parseEle(f.tags)
    if (e !== null && (ele === null || e > ele)) ele = e
    if (d < anchorDist) {
      anchorDist = d
      anchor = f
    }
  }

  // remoteness: how far to the nearest town or city
  let townDist = Infinity
  let nearestTown = null
  for (const ring of [1, 2, 4, 8]) {
    const cand = near(placeIdx, b.lat, b.lon, ring)
    for (const p of cand) {
      const d = haversine(b.lat, b.lon, p.lat, p.lon)
      if (d < townDist) {
        townDist = d
        nearestTown = p.tags?.name ?? null
      }
    }
    if (townDist < ring * 11) break
  }
  if (!Number.isFinite(townDist)) townDist = 40

  const eleScore = ele === null ? 8 : Math.min(55, Math.round((ele / 900) * 55))
  const remoteScore = Math.min(45, Math.round((townDist / 18) * 45))
  const viewScore = Math.min(100, eleScore + remoteScore)

  scored.push({
    osm_id: b.id,
    lat: b.lat,
    lng: b.lon,
    name: b.tags?.name ?? null,
    inscription: b.tags?.inscription ?? null,
    backrest: b.tags?.backrest === 'yes' ? true : b.tags?.backrest === 'no' ? false : null,
    material: b.tags?.material ?? null,
    ele: ele === null ? null : Math.round(ele),
    anchor_name: anchor?.tags?.name ?? null,
    anchor_kind: anchor?.tags?.natural ?? anchor?.tags?.tourism ?? null,
    nearest_place: nearestTown,
    town_km: Math.round(townDist * 10) / 10,
    region: regionFor(b.lat, b.lon),
    view_score: viewScore,
    remoteness_score: Math.min(100, Math.round((townDist / 25) * 100)),
  })
}

scored.sort((a, b) => b.view_score - a.view_score)

// ---- spread the picks: no region dominates, no two benches within 1.5km ----
const PER_REGION = 3
const picked = []
const perRegion = new Map()

for (const s of scored) {
  if (s.view_score < 30) break
  const n = perRegion.get(s.region) ?? 0
  if (n >= PER_REGION) continue
  if (picked.some((p) => haversine(p.lat, p.lng, s.lat, s.lng) < 1.5)) continue
  picked.push(s)
  perRegion.set(s.region, n + 1)
  if (picked.length >= 60) break
}

console.log(`candidates: ${scored.length}  picked: ${picked.length}`)
const byRegion = {}
for (const p of picked) byRegion[p.region] = (byRegion[p.region] ?? 0) + 1
console.table(byRegion)
console.log('top 12:')
for (const p of picked.slice(0, 12)) {
  console.log(
    `  ${String(p.view_score).padStart(3)} | ${p.region.padEnd(26)} | ele ${String(p.ele ?? '?').padStart(4)}m | ${p.town_km}km from ${p.nearest_place ?? '?'} | ${p.anchor_name ?? p.name ?? 'unnamed'}`
  )
}

writeFileSync(`${DIR}/secret-benches.json`, JSON.stringify(picked, null, 2))
console.log(`\nwrote ${DIR}/secret-benches.json`)
