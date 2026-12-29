import type { NextRequest } from 'next/server'

/**
 * Place search, proxied server-side.
 *
 * The browser used to call photon.komoot.io directly, but Photon's rate
 * limiter answers with an error page that carries no Access-Control-Allow-Origin
 * header, so a throttled request surfaces as an opaque CORS failure and the
 * search box silently stops returning anything. Going through our own origin
 * removes CORS from the picture, lets us send the descriptive User-Agent
 * Komoot asks for, and keeps our users' IP addresses out of their logs.
 *
 * Route Handlers are uncached by default; the s-maxage header below lets
 * Vercel's CDN absorb repeat lookups for the same term.
 */

const PHOTON = 'https://photon.komoot.io/api/'
const UK_BBOX = '-9.0,49.5,2.2,61.2'
const UA = 'BenchMog/1.0 (+https://benchmog.vercel.app) UK bench map place search'

export type Place = {
  name: string
  detail: string
  lng: number
  lat: number
}

type Feature = {
  properties?: Record<string, string>
  geometry?: { coordinates?: number[] }
}

export async function GET(request: NextRequest) {
  const term = (request.nextUrl.searchParams.get('q') ?? '').trim()

  if (term.length < 3) return Response.json({ places: [] })

  const url = new URL(PHOTON)
  url.searchParams.set('q', term)
  url.searchParams.set('limit', '6')
  url.searchParams.set('lang', 'en')
  url.searchParams.set('bbox', UK_BBOX) // bias to Great Britain and Ireland

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA, Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    })

    if (!res.ok) {
      return Response.json(
        { places: [], error: `geocoder returned ${res.status}` },
        { status: 502 }
      )
    }

    const json = (await res.json()) as { features?: Feature[] }

    const places: Place[] = (json.features ?? [])
      .filter((f) => Array.isArray(f.geometry?.coordinates))
      .map((f) => {
        const p = f.properties ?? {}
        const detail = [p.district, p.city, p.county, p.state]
          .filter((v, i, arr) => v && arr.indexOf(v) === i)
          .slice(0, 2)
          .join(', ')
        return {
          name: p.name ?? p.street ?? 'Unnamed place',
          detail: detail || p.country || '',
          lng: f.geometry!.coordinates![0],
          lat: f.geometry!.coordinates![1],
        }
      })

    return Response.json(
      { places },
      {
        headers: {
          // Same search terms repeat constantly; let the CDN serve them.
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    )
  } catch {
    return Response.json({ places: [], error: 'geocoder unreachable' }, { status: 502 })
  }
}
