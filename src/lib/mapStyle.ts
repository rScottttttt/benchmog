import type { StyleSpecification } from 'maplibre-gl'

/**
 * A dark basemap built on OpenFreeMap's free vector tiles (OpenMapTiles schema).
 * OpenFreeMap needs no API key and permits production use; the underlying data
 * is OpenStreetMap, so the map always credits OSM contributors.
 */

const INK_950 = '#080a08'
const INK_900 = '#0b0e0c'
const INK_800 = '#141a16'
const INK_700 = '#1e2620'
const INK_600 = '#2b352d'
const WATER = '#0c1820'
const WATER_DEEP = '#0a141b'
const WOOD = '#101a12'
const PARK = '#0f180f'
const ROAD_MINOR = '#1f2822'
const ROAD_MAIN = '#2c372f'
const ROAD_TRUNK = '#3a463b'
const LABEL = '#c3cdbf'
const LABEL_DIM = '#8b9a8c'

export const ATTRIBUTION =
  '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a> · <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a>'

/**
 * Satellite imagery.
 *
 * Default is EOX's Sentinel-2 cloudless mosaic for 2016, whose WMTS metadata
 * releases it under CC BY 4.0 — usable commercially with attribution and,
 * unlike Esri's World Imagery or Mapbox, with no key and no account. The
 * trade-off is Sentinel's 10 m ground resolution: fine for seeing whether a
 * bench sits in woodland, on a clifftop or in a car park, but it will not
 * resolve the bench itself.
 *
 * Set NEXT_PUBLIC_MAPTILER_KEY to swap in MapTiler's sub-metre aerial imagery
 * instead (free tier, 100k tiles a month, needs a MapTiler account).
 */
const MAPTILER_KEY = process.env.NEXT_PUBLIC_MAPTILER_KEY

export const SATELLITE_IS_HIGH_RES = Boolean(MAPTILER_KEY)

const SENTINEL_ATTRIBUTION =
  '<a href="https://s2maps.eu" target="_blank" rel="noreferrer">Sentinel-2 cloudless</a> by <a href="https://eox.at" target="_blank" rel="noreferrer">EOX IT Services GmbH</a> (contains modified Copernicus Sentinel data 2016), <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>'

const MAPTILER_ATTRIBUTION =
  '<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">© MapTiler</a>'

const SATELLITE_TILES = MAPTILER_KEY
  ? [`https://api.maptiler.com/tiles/satellite-v2/{z}/{x}/{y}.jpg?key=${MAPTILER_KEY}`]
  : ['https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg']

export const SATELLITE_LAYER_ID = 'satellite'

export const darkMapStyle: StyleSpecification = {
  version: 8,
  name: 'BenchMog Dusk',
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    openmaptiles: {
      type: 'vector',
      url: 'https://tiles.openfreemap.org/planet',
      attribution: ATTRIBUTION,
    },
    satellite: {
      type: 'raster',
      tiles: SATELLITE_TILES,
      tileSize: 256,
      maxzoom: MAPTILER_KEY ? 20 : 18,
      attribution: MAPTILER_KEY ? MAPTILER_ATTRIBUTION : SENTINEL_ATTRIBUTION,
    },
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': INK_950 } },

    {
      id: 'landcover-wood',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', 'class', 'wood', 'forest'],
      paint: { 'fill-color': WOOD, 'fill-opacity': 0.9 },
    },
    {
      id: 'landcover-grass',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', 'class', 'grass', 'farmland', 'wetland'],
      paint: { 'fill-color': '#0d140e', 'fill-opacity': 0.75 },
    },
    {
      id: 'landcover-ice',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landcover',
      filter: ['in', 'class', 'ice', 'glacier'],
      paint: { 'fill-color': '#16201f' },
    },
    {
      id: 'park',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'park',
      paint: { 'fill-color': PARK, 'fill-opacity': 0.8 },
    },
    {
      id: 'landuse-residential',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'landuse',
      filter: ['in', 'class', 'residential', 'suburb', 'neighbourhood'],
      paint: { 'fill-color': INK_900, 'fill-opacity': 0.6 },
    },

    {
      id: 'water',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      filter: ['!=', 'intermittent', 1],
      paint: { 'fill-color': WATER },
    },
    {
      id: 'water-intermittent',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'water',
      filter: ['==', 'intermittent', 1],
      paint: { 'fill-color': WATER_DEEP, 'fill-opacity': 0.6 },
    },
    {
      id: 'waterway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'waterway',
      paint: {
        'line-color': WATER,
        'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2.2, 18, 5],
      },
    },

    {
      id: 'building',
      type: 'fill',
      source: 'openmaptiles',
      'source-layer': 'building',
      minzoom: 13,
      paint: {
        'fill-color': INK_800,
        'fill-outline-color': INK_700,
        'fill-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0, 15, 0.85],
      },
    },

    // Satellite sits above the painted land and water but below roads and
    // labels, so place names stay readable over imagery. Opaque, so it simply
    // covers the fills when shown; toggled by visibility rather than by
    // swapping styles, which would mean re-adding every bench layer.
    {
      id: 'satellite',
      type: 'raster',
      source: 'satellite',
      layout: { visibility: 'none' },
      paint: { 'raster-opacity': 1 },
    },
    {
      id: 'road-path',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'path', 'track'],
      minzoom: 12,
      paint: {
        'line-color': '#28332a',
        'line-dasharray': [2, 2],
        'line-width': ['interpolate', ['linear'], ['zoom'], 12, 0.5, 18, 2],
      },
    },
    {
      id: 'road-minor',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'minor', 'service'],
      minzoom: 11,
      paint: {
        'line-color': ROAD_MINOR,
        'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.5, 16, 3, 20, 14],
      },
    },
    {
      id: 'road-secondary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'secondary', 'tertiary'],
      paint: {
        'line-color': ROAD_MAIN,
        'line-width': ['interpolate', ['linear'], ['zoom'], 7, 0.5, 12, 1.8, 18, 10],
      },
    },
    {
      id: 'road-primary',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['in', 'class', 'primary', 'trunk'],
      paint: {
        'line-color': ROAD_TRUNK,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.6, 10, 2, 18, 14],
      },
    },
    {
      id: 'road-motorway',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['==', 'class', 'motorway'],
      paint: {
        'line-color': '#4a5a48',
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, 0.8, 10, 2.6, 18, 18],
      },
    },
    {
      id: 'rail',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'transportation',
      filter: ['==', 'class', 'rail'],
      minzoom: 10,
      paint: {
        'line-color': '#232c25',
        'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.5, 18, 2.5],
      },
    },

    {
      id: 'boundary-country',
      type: 'line',
      source: 'openmaptiles',
      'source-layer': 'boundary',
      filter: ['<=', 'admin_level', 2],
      paint: {
        'line-color': INK_600,
        'line-width': ['interpolate', ['linear'], ['zoom'], 3, 0.6, 10, 1.8],
        'line-dasharray': [3, 2],
      },
    },

    {
      id: 'water-label',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'water_name',
      minzoom: 6,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Italic'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 6, 10, 14, 13],
        'text-max-width': 8,
      },
      paint: {
        'text-color': '#4f6b7a',
        'text-halo-color': INK_950,
        'text-halo-width': 1.2,
      },
    },
    {
      id: 'place-minor',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['in', 'class', 'village', 'hamlet', 'suburb', 'neighbourhood'],
      minzoom: 11,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 11, 10, 15, 12.5],
        'text-max-width': 9,
      },
      paint: {
        'text-color': LABEL_DIM,
        'text-halo-color': INK_950,
        'text-halo-width': 1.4,
      },
    },
    {
      id: 'place-town',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['in', 'class', 'town'],
      minzoom: 8,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Regular'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 15],
        'text-max-width': 9,
      },
      paint: {
        'text-color': LABEL,
        'text-halo-color': INK_950,
        'text-halo-width': 1.5,
      },
    },
    {
      id: 'place-city',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['in', 'class', 'city'],
      minzoom: 4,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 4, 11, 10, 17, 14, 21],
        'text-max-width': 9,
        'text-letter-spacing': 0.02,
      },
      paint: {
        'text-color': '#e6ece2',
        'text-halo-color': INK_950,
        'text-halo-width': 1.8,
      },
    },
    {
      id: 'place-country',
      type: 'symbol',
      source: 'openmaptiles',
      'source-layer': 'place',
      filter: ['==', 'class', 'country'],
      maxzoom: 7,
      layout: {
        'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
        'text-font': ['Noto Sans Bold'],
        'text-size': ['interpolate', ['linear'], ['zoom'], 3, 12, 6, 18],
        'text-letter-spacing': 0.14,
        'text-transform': 'uppercase',
      },
      paint: {
        'text-color': '#6f7f70',
        'text-halo-color': INK_950,
        'text-halo-width': 1.6,
      },
    },
  ],
}
