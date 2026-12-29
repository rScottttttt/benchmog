/**
 * Sweeps the whole UK for benches, block by block.
 *
 * The earlier seeder walked a hand-written list of cities and national parks,
 * which left most of the countryside empty — Cornwall had 297 benches to
 * London's 23,000, not because OpenStreetMap lacks them but because nothing
 * ever asked. This walks a grid over the entire country instead, so coverage
 * does not depend on whether somewhere made it onto a list.
 *
 * Each block is 0.4 deg square, which is the 16 tiles the sync-benches Edge
 * Function handles per call. Tiles synced within the TTL are skipped server
 * side, so this is cheap to re-run and safe to interrupt and resume.
 *
 *   SUPABASE_ANON_KEY=... node scripts/seed-uk-grid.mjs
 *
 * Env: RATE_MS (gap between calls, default 4000), BACKOFF_MS (wait after a
 * rate limit, default 60000), ONLY (substring of a region name to run alone).
 */
import { readFileSync, existsSync } from 'node:fs'

const URL = process.env.SUPABASE_URL ?? 'https://uyeqnbhtalstgnwqrodd.supabase.co'

let KEY = process.env.SUPABASE_ANON_KEY
if (!KEY && existsSync('.env.local')) {
  KEY = readFileSync('.env.local', 'utf8')
    .split('\n')
    .find((l) => l.startsWith('NEXT_PUBLIC_SUPABASE_ANON_KEY='))
    ?.split('=')
    .slice(1)
    .join('=')
    .trim()
}
if (!KEY) {
  console.error('SUPABASE_ANON_KEY is required (or NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local)')
  process.exit(1)
}

const RATE_MS = Number(process.env.RATE_MS ?? 4000)
const BACKOFF_MS = Number(process.env.BACKOFF_MS ?? 60000)
const STEP = 0.4

// Covered in this order, so the thinnest areas fill in first.
const REGIONS = [
  ['South West',      49.85, 51.30, -6.45, -2.40],
  ['Wales',           51.30, 53.45, -5.35, -2.65],
  ['South & Downs',   50.70, 51.55, -2.45,  1.45],
  ['East Anglia',     51.55, 53.00, -0.30,  1.80],
  ['Midlands',        52.00, 53.45, -3.10, -0.30],
  ['North of England',53.45, 55.85, -3.70, -0.10],
  ['Home Counties',   51.30, 52.40, -1.60,  0.70],
  ['Southern Scotland',55.00, 56.80, -5.40, -2.00],
  ['Highlands & Isles',56.80, 58.80, -7.80, -2.00],
  ['Far North',       58.80, 61.05, -7.80, -0.70],
  ['Northern Ireland',54.00, 55.35, -8.20, -5.40],
  ['Islands & edges', 49.85, 50.70, -6.45, -1.00],
]

const only = process.env.ONLY?.toLowerCase()
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const blocks = []
for (const [name, minLat, maxLat, minLng, maxLng] of REGIONS) {
  if (only && !name.toLowerCase().includes(only)) continue
  for (let lat = minLat; lat < maxLat; lat += STEP)
    for (let lng = minLng; lng < maxLng; lng += STEP)
      blocks.push({
        region: name,
        minLat: +lat.toFixed(4),
        minLng: +lng.toFixed(4),
        maxLat: +(lat + STEP).toFixed(4),
        maxLng: +(lng + STEP).toFixed(4),
      })
}

console.log(`${blocks.length} blocks to sweep (${STEP} deg each)\n`)

let synced = 0
let cached = 0
let failed = 0
let done = 0

for (const b of blocks) {
  done++
  const label = `[${String(done).padStart(4)}/${blocks.length}] ${b.region.padEnd(18)} ${b.minLat},${b.minLng}`

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${URL}/functions/v1/sync-benches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify(b),
      })
      const json = await res.json()

      if (json.cached) {
        cached++
        break
      }
      if (json.error) {
        // Overpass throttles hard; wait it out rather than hammering.
        if (/429|rate|timeout|504|too many/i.test(json.error)) {
          console.log(`${label}  throttled — waiting ${BACKOFF_MS / 1000}s`)
          await sleep(BACKOFF_MS)
          continue
        }
        console.log(`${label}  error: ${String(json.error).slice(0, 90)}`)
        failed++
        break
      }

      synced += json.synced ?? 0
      if ((json.synced ?? 0) > 0) console.log(`${label}  +${json.synced}`)
      break
    } catch (err) {
      console.log(`${label}  ${String(err).slice(0, 80)}`)
      await sleep(BACKOFF_MS)
    }
  }

  if (done % 25 === 0)
    console.log(`  ... ${done}/${blocks.length} blocks, ${synced} benches added, ${cached} cached, ${failed} failed`)

  await sleep(RATE_MS)
}

console.log(`\ndone: ${synced} benches added, ${cached} blocks already cached, ${failed} failed`)
