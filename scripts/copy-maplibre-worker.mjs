/**
 * Copies MapLibre's web worker out of node_modules and into public/.
 *
 * Why this exists: Turbopack rewrites the `new URL(..., import.meta.url)` that
 * MapLibre uses to locate its worker, and the rewritten URL resolves against the
 * document instead of the chunk. The browser then requests a path Next.js does
 * not serve, gets the HTML 404 page back, and refuses it for being the wrong MIME
 * type — so the worker never starts and the map renders as an empty black box
 * with no error beyond "Worker failed to load".
 *
 * maplibre-gl-worker.mjs is self-contained, so serving it as a static file and
 * pointing setWorkerUrl() at it sidesteps bundler URL rewriting entirely.
 *
 * Runs on predev and prebuild so the copy can never drift from the installed
 * version of maplibre-gl.
 */
import { copyFileSync, mkdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const version = JSON.parse(
  readFileSync(join(root, 'node_modules/maplibre-gl/package.json'), 'utf8')
).version

const src = join(root, 'node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs')
const dest = join(root, 'public/maplibre-gl-worker.mjs')

if (!existsSync(src)) {
  console.error(`[maplibre] worker not found at ${src} — is maplibre-gl installed?`)
  process.exit(1)
}

mkdirSync(dirname(dest), { recursive: true })
copyFileSync(src, dest)

const kb = Math.round(statSync(dest).size / 1024)
console.log(`[maplibre] worker ${version} -> public/maplibre-gl-worker.mjs (${kb} KB)`)
