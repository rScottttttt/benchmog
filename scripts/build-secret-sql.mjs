/**
 * Turns the curated secret-bench selection into SQL for Supabase.
 * Harder-to-reach benches sit behind longer streaks.
 */
import { readFileSync, writeFileSync } from 'node:fs'

const DIR = process.argv[2] || '.'
const picked = JSON.parse(readFileSync(`${DIR}/secret-benches.json`, 'utf8'))

// Easiest first, so the best views sit behind the longest streaks
picked.sort((a, b) => a.view_score - b.view_score || a.town_km - b.town_km)

const TIERS = [
  { streak: 3,  count: 14 },
  { streak: 7,  count: 14 },
  { streak: 14, count: 13 },
  { streak: 21, count: 10 },
  { streak: 30, count: 6 },
  { streak: 50, count: 3 },
]

const EPITHETS = [
  'The Watcher', 'The Long View', 'The Quiet Seat', 'The Eyrie', 'The Vigil',
  'The Crow\u2019s Nest', 'The Last Light', 'The First Light', 'The Skyline Seat',
  'The Edge Seat', 'The Hush', 'The Beacon Seat', 'The Lookout', 'The Throne',
  'The Far Perch', 'The Weather Seat', 'The Cloudline', 'The Still Point',
  'The Wide Sky', 'The High Pew', 'The Lone Plank', 'The Rest Above',
]

const sq = (v) => (v === null || v === undefined ? 'null' : `'${String(v).replace(/'/g, "''")}'`)
const num = (v) => (v === null || v === undefined || !Number.isFinite(v) ? 'null' : String(v))

function title(b, i) {
  const epithet = EPITHETS[i % EPITHETS.length]
  const anchor =
    (b.anchor_name && b.anchor_name.length < 40 ? b.anchor_name : null) ??
    (b.name && b.name.length < 40 ? b.name : null)
  return anchor ? `${epithet} of ${anchor}` : `${epithet} \u2014 ${b.region}`
}

function blurb(b) {
  const bits = []
  if (b.ele) bits.push(`${b.ele}m up`)
  if (b.town_km >= 1) bits.push(`${b.town_km}km from ${b.nearest_place ?? 'the nearest town'}`)
  const where = bits.length ? bits.join(', ') : b.region
  const closers = [
    'Earned, not found.',
    'You have to want it.',
    'No shortcut to this one.',
    'The walk is the point.',
    'Bring a flask.',
    'Worth every contour line.',
    'Sit down. Say nothing.',
    'This is the spot.',
  ]
  const closer = closers[Math.abs(b.osm_id) % closers.length]
  return `${b.region} \u2014 ${where}. ${closer}`
}

const rows = []
let i = 0
let tierIdx = 0
let inTier = 0

for (const b of picked) {
  while (tierIdx < TIERS.length - 1 && inTier >= TIERS[tierIdx].count) {
    tierIdx++
    inTier = 0
  }
  const streak = TIERS[tierIdx].streak
  inTier++

  rows.push(
    `(${num(b.osm_id)}, 'node', ${sq(b.name)}, ${num(b.lat)}, ${num(b.lng)}, ${num(b.ele)}, ` +
      `${sq(b.region)}, ${sq(b.nearest_place)}, ${b.backrest === null ? 'null' : b.backrest}, ${sq(b.material)}, ` +
      `true, ${streak}, ${num(b.view_score)}, ${num(b.remoteness_score)}, ` +
      `${sq(title(b, i))}, ${sq(blurb(b))}, 'osm', true)`
  )
  i++
}

const sql = `-- Curated secret benches, sourced from OpenStreetMap (ODbL).
-- Remote, high, and view-heavy: each sits behind a bench streak.
insert into public.benches (
  osm_id, osm_type, name, lat, lng, elevation_m,
  region, nearest_place, backrest, material,
  is_secret, required_streak, view_score, remoteness_score,
  secret_title, secret_blurb, source, verified
) values
${rows.join(',\n')}
on conflict (osm_id) do update set
  is_secret = excluded.is_secret,
  required_streak = excluded.required_streak,
  view_score = excluded.view_score,
  remoteness_score = excluded.remoteness_score,
  secret_title = excluded.secret_title,
  secret_blurb = excluded.secret_blurb,
  region = excluded.region,
  nearest_place = excluded.nearest_place,
  elevation_m = excluded.elevation_m;
`

writeFileSync(`${DIR}/secret-benches.sql`, sql)
console.log(`wrote ${rows.length} secret benches to ${DIR}/secret-benches.sql`)
const counts = {}
for (const t of TIERS) counts[`streak ${t.streak}`] = 0
let j = 0, ti = 0, it = 0
for (const b of picked) {
  while (ti < TIERS.length - 1 && it >= TIERS[ti].count) { ti++; it = 0 }
  counts[`streak ${TIERS[ti].streak}`]++
  it++; j++
}
console.table(counts)
