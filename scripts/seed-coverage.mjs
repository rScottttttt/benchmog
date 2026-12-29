/**
 * Warms the bench cache by asking the sync-benches Edge Function to pull
 * OpenStreetMap data for a list of UK areas. Safe to re-run: tiles already
 * synced inside the TTL are skipped.
 */
const URL = process.env.SUPABASE_URL ?? 'https://uyeqnbhtalstgnwqrodd.supabase.co'
const KEY = process.env.SUPABASE_ANON_KEY
if (!KEY) {
  console.error('SUPABASE_ANON_KEY is required')
  process.exit(1)
}

// [name, centreLat, centreLng, halfSpanDeg]
const AREAS = [
  ['London', 51.5074, -0.1278, 0.28],
  ['Birmingham', 52.4862, -1.8904, 0.18],
  ['Manchester', 53.4808, -2.2426, 0.18],
  ['Leeds / Bradford', 53.8008, -1.6, 0.18],
  ['Liverpool', 53.4084, -2.9916, 0.15],
  ['Sheffield', 53.3811, -1.4701, 0.15],
  ['Bristol', 51.4545, -2.5879, 0.15],
  ['Newcastle', 54.9783, -1.6178, 0.15],
  ['Nottingham', 52.9548, -1.1581, 0.14],
  ['Leicester', 52.6369, -1.1398, 0.12],
  ['Southampton / Portsmouth', 50.87, -1.25, 0.18],
  ['Brighton', 50.8225, -0.1372, 0.14],
  ['Plymouth', 50.3755, -4.1427, 0.14],
  ['Exeter', 50.7184, -3.5339, 0.14],
  ['Norwich', 52.6309, 1.2974, 0.14],
  ['Cambridge', 52.2053, 0.1218, 0.12],
  ['Oxford', 51.752, -1.2577, 0.12],
  ['Reading', 51.4543, -0.9781, 0.12],
  ['Milton Keynes', 52.0406, -0.7594, 0.12],
  ['Coventry', 52.4068, -1.5197, 0.12],
  ['Hull', 53.7676, -0.3274, 0.12],
  ['Stoke-on-Trent', 53.0027, -2.1794, 0.12],
  ['Derby', 52.9226, -1.4746, 0.12],
  ['York', 53.959, -1.0815, 0.12],
  ['Bournemouth', 50.7192, -1.8808, 0.12],
  ['Cardiff', 51.4816, -3.1791, 0.15],
  ['Swansea', 51.6214, -3.9436, 0.14],
  ['Newport', 51.5842, -2.9977, 0.1],
  ['Edinburgh', 55.9533, -3.1883, 0.16],
  ['Glasgow', 55.8642, -4.2518, 0.18],
  ['Aberdeen', 57.1497, -2.0943, 0.12],
  ['Dundee', 56.462, -2.9707, 0.12],
  ['Inverness', 57.4778, -4.2247, 0.12],
  ['Stirling', 56.1165, -3.9369, 0.12],
  ['Belfast', 54.5973, -5.9301, 0.15],
  ['Derry', 54.9966, -7.3086, 0.12],
  // National parks and walking country — where the views are
  ['Lake District', 54.45, -3.05, 0.35],
  ['Snowdonia', 52.95, -3.9, 0.3],
  ['Peak District', 53.3, -1.8, 0.3],
  ['Yorkshire Dales', 54.2, -2.2, 0.3],
  ['North York Moors', 54.4, -0.9, 0.3],
  ['Dartmoor', 50.6, -3.9, 0.22],
  ['Exmoor', 51.15, -3.6, 0.2],
  ['Brecon Beacons', 51.9, -3.4, 0.25],
  ['Pembrokeshire Coast', 51.85, -5.0, 0.3],
  ['Cairngorms', 57.05, -3.6, 0.35],
  ['Isle of Skye', 57.4, -6.2, 0.35],
  ['Loch Lomond', 56.25, -4.6, 0.3],
  ['Glen Coe', 56.7, -5.05, 0.25],
  ['Northumberland', 55.3, -2.1, 0.3],
  ['South Downs', 50.9, -0.75, 0.3],
  ['Cotswolds', 51.85, -1.9, 0.3],
  ['Cornwall', 50.4, -4.9, 0.4],
  ['Jurassic Coast', 50.65, -2.6, 0.25],
  ['Isle of Wight', 50.68, -1.3, 0.2],
  ['Mourne Mountains', 54.18, -6.0, 0.2],
  ['Causeway Coast', 55.2, -6.5, 0.2],
  ['Scottish Borders', 55.5, -2.8, 0.3],
  ['Trossachs', 56.25, -4.35, 0.2],
  ['Wye Valley', 51.85, -2.7, 0.18],
  ['Shropshire Hills', 52.5, -2.8, 0.2],
  ['Gower', 51.6, -4.1, 0.15],
  ['Anglesey', 53.28, -4.35, 0.2],
  ['Northwest Highlands', 57.9, -5.2, 0.4],
  ['Outer Hebrides', 57.8, -7.0, 0.4],
  ['Orkney', 58.98, -2.96, 0.25],
]

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const RATE_MS = Number(process.env.RATE_MS ?? 2500)
const BACKOFF_MS = Number(process.env.BACKOFF_MS ?? 45000)

let totalSynced = 0
let totalFound = 0
const failures = []

for (const [name, lat, lng, span] of AREAS) {
  const bbox = {
    minLat: +(lat - span).toFixed(4),
    minLng: +(lng - span).toFixed(4),
    maxLat: +(lat + span).toFixed(4),
    maxLng: +(lng + span).toFixed(4),
  }

  // The function handles up to 16 tiles per call; loop until the area reports cached.
  for (let pass = 0; pass < 24; pass++) {
    let res
    try {
      res = await fetch(`${URL}/functions/v1/sync-benches`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
        body: JSON.stringify(bbox),
      })
    } catch (err) {
      failures.push(`${name}: ${String(err)}`)
      break
    }

    const json = await res.json().catch(() => ({ error: `HTTP ${res.status}` }))

    if (json.error) {
      const rateLimited = /429|504|Connection refused|timed out/i.test(String(json.error))
      if (rateLimited && pass < 23) {
        console.log(`${name.padEnd(26)} rate limited — waiting ${Math.round(BACKOFF_MS / 1000)}s`)
        await sleep(BACKOFF_MS)
        continue
      }
      failures.push(`${name}: ${String(json.error).slice(0, 200)}`)
      await sleep(4000)
      break
    }
    if (json.skipped === 'area_too_large') {
      failures.push(`${name}: area too large`)
      break
    }
    if (json.cached) {
      console.log(`${name.padEnd(26)} done (all tiles cached)`)
      break
    }

    totalSynced += json.synced ?? 0
    totalFound += json.found ?? 0
    console.log(
      `${name.padEnd(26)} pass ${String(pass + 1).padStart(2)} | +${String(json.synced ?? 0).padStart(5)} benches | ${json.tiles_synced} tiles`
    )

    await sleep(RATE_MS) // be kind to the public Overpass instances
  }
}

console.log(`\nsynced ${totalSynced} bench rows (${totalFound} OSM nodes seen)`)
if (failures.length) {
  console.log(`\n${failures.length} problems:`)
  for (const f of failures.slice(0, 40)) console.log('  ' + f)
}
