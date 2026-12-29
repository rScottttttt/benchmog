/**
 * Validates the custom dark basemap against the MapLibre style spec, and checks
 * that OpenFreeMap is still serving the tile source, glyphs and the layers the
 * style references. A bad style fails silently at runtime as a blank map, so
 * this is worth running whenever mapStyle.ts changes.
 *
 *   node --experimental-strip-types scripts/validate-map-style.mjs
 */
import { validateStyleMin } from '@maplibre/maplibre-gl-style-spec'
import { darkMapStyle } from '../src/lib/mapStyle.ts'

let failed = false

const errors = validateStyleMin(darkMapStyle)
if (errors.length) {
  failed = true
  console.log(`✗ ${errors.length} style error(s):`)
  for (const e of errors) console.log('   ' + e.message)
} else {
  console.log(`✓ style valid — ${darkMapStyle.layers.length} layers`)
}

// The tile source must still exist and advertise the layers the style draws.
const tileJsonUrl = darkMapStyle.sources.openmaptiles.url
const res = await fetch(tileJsonUrl)
if (!res.ok) {
  failed = true
  console.log(`✗ tile source ${tileJsonUrl} returned ${res.status}`)
} else {
  const tj = await res.json()
  const available = new Set((tj.vector_layers ?? []).map((l) => l.id))
  const used = [...new Set(darkMapStyle.layers.map((l) => l['source-layer']).filter(Boolean))]
  const missing = used.filter((l) => !available.has(l))

  console.log(`✓ tile source reachable — ${tj.tiles?.[0]?.split('/planet/')[1]?.split('/')[0] ?? 'planet'}`)
  if (missing.length) {
    failed = true
    console.log(`✗ style references source-layers the tiles don't have: ${missing.join(', ')}`)
  } else {
    console.log(`✓ all ${used.length} source-layers present: ${used.join(', ')}`)
  }
}

// Glyphs, or every label disappears.
const glyphUrl = darkMapStyle.glyphs
  .replace('{fontstack}', 'Noto%20Sans%20Bold')
  .replace('{range}', '0-255')
const glyphRes = await fetch(glyphUrl)
if (!glyphRes.ok) {
  failed = true
  console.log(`✗ glyphs returned ${glyphRes.status}`)
} else {
  console.log(`✓ glyphs reachable (${(await glyphRes.arrayBuffer()).byteLength} bytes)`)
}

// Fonts actually referenced must all be fetchable.
const fonts = [...new Set(darkMapStyle.layers.flatMap((l) => l.layout?.['text-font'] ?? []))]
for (const font of fonts) {
  const u = darkMapStyle.glyphs
    .replace('{fontstack}', encodeURIComponent(font))
    .replace('{range}', '0-255')
  const r = await fetch(u)
  if (!r.ok) {
    failed = true
    console.log(`✗ font "${font}" returned ${r.status}`)
  }
}
if (!failed) console.log(`✓ all ${fonts.length} fonts available: ${fonts.join(', ')}`)

process.exitCode = failed ? 1 : 0
