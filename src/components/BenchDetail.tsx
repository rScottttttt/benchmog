'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthProvider'
import { DualPhoto } from '@/components/DualPhoto'
import { CheckInButton } from '@/components/CheckInButton'
import { RateBench } from '@/components/RateBench'
import { Avatar, Button, Chip, Stars, timeAgo, benchLabel, metresAway } from '@/components/ui'
import { directionsUrl, osmUrl, haversineMetres } from '@/lib/geo'
import type { Bench, BenchPhoto, RatingWithAuthor } from '@/lib/types'

const MiniMap = dynamic(() => import('@/components/MiniMap').then((m) => m.MiniMap), {
  ssr: false,
  loading: () => <div className="h-44 w-full animate-pulse bg-ink-850" />,
})

export function BenchDetail({
  bench,
  photos,
  ratings,
}: {
  bench: Bench
  photos: BenchPhoto[]
  ratings: RatingWithAuthor[]
}) {
  const { user } = useAuth()
  const [pos, setPos] = useState<[number, number] | null>(null)

  useEffect(() => {
    if (!navigator.geolocation) return
    navigator.geolocation.getCurrentPosition(
      (p) => setPos([p.coords.longitude, p.coords.latitude]),
      () => {},
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 }
    )
  }, [])

  const distance = pos ? haversineMetres(pos[1], pos[0], bench.lat, bench.lng) : null
  const title = bench.is_secret
    ? bench.secret_title ?? 'Secret bench'
    : benchLabel(bench.name, bench.region)

  const myRating = ratings.find((r) => r.user_id === user?.id)

  return (
    <div className="mx-auto max-w-lg pb-12">
      <div className="px-4 pt-safe">
        <div className="flex items-center justify-between pt-3">
          <Link href="/" className="text-xs font-medium text-moss transition hover:text-chalk">
            ← Map
          </Link>
          <a
            href={osmUrl(bench.lat, bench.lng)}
            target="_blank"
            rel="noreferrer"
            className="text-[11px] text-ink-500 transition hover:text-moss"
          >
            {bench.osm_id ? `OSM node ${bench.osm_id} ↗` : 'Community bench'}
          </a>
        </div>

        <header className="mt-3">
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {bench.is_secret && <Chip tone="gold">🔓 Secret · {bench.required_streak} day streak</Chip>}
            {bench.region && <Chip>{bench.region}</Chip>}
            {bench.elevation_m != null && <Chip>{bench.elevation_m} m up</Chip>}
            {distance !== null && (
              <Chip tone={distance <= 150 ? 'acid' : 'neutral'}>{metresAway(distance)} away</Chip>
            )}
          </div>

          <h1
            className={`font-display text-2xl font-bold leading-tight text-balance ${
              bench.is_secret ? 'text-gold' : ''
            }`}
          >
            {title}
          </h1>

          {bench.secret_blurb && (
            <p className="mt-2 text-sm leading-relaxed text-chalk-dim">{bench.secret_blurb}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-moss">
            <span className="flex items-center gap-1.5">
              <Stars value={bench.avg_rating} />
              {bench.rating_count > 0
                ? `${bench.avg_rating?.toFixed(1)} (${bench.rating_count})`
                : 'Unrated'}
            </span>
            <span>{bench.photo_count} photo{bench.photo_count === 1 ? '' : 's'}</span>
            <span>{bench.checkin_count} check-in{bench.checkin_count === 1 ? '' : 's'}</span>
            {bench.nearest_place && <span>near {bench.nearest_place}</span>}
          </div>

          {(bench.backrest !== null || bench.material || bench.seats) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bench.backrest !== null && (
                <Chip>{bench.backrest ? 'Has a backrest' : 'No backrest'}</Chip>
              )}
              {bench.material && <Chip className="capitalize">{bench.material}</Chip>}
              {bench.seats && <Chip>{bench.seats} seats</Chip>}
            </div>
          )}
        </header>
      </div>

      <div className="mt-4 overflow-hidden border-y border-ink-800">
        <MiniMap lat={bench.lat} lng={bench.lng} secret={bench.is_secret} />
      </div>

      <div className="flex items-center gap-2 px-4 py-3">
        <CheckInButton bench={bench} userPos={pos} className="flex-1" />
        <Button variant="ghost" href={`/capture?bench=${bench.id}`} className="px-3">
          📸 Mog
        </Button>
        <a
          href={directionsUrl(bench.lat, bench.lng)}
          target="_blank"
          rel="noreferrer"
          className="tap-target grid place-items-center rounded-xl border border-ink-600 bg-ink-800 px-3 text-sm font-semibold text-chalk transition hover:bg-ink-700"
        >
          Route
        </a>
      </div>

      <section className="px-4">
        <RateBench benchId={bench.id} existing={myRating ?? null} />
      </section>

      {photos.length > 0 && (
        <section className="mt-6">
          <h2 className="px-4 font-display text-lg font-bold">
            Bench mogs <span className="text-moss">({bench.photo_count})</span>
          </h2>
          <ul className="mt-2.5 space-y-4">
            {photos.map((p, i) => (
              <li key={p.id} className="px-3">
                <div className="overflow-hidden rounded-2xl border border-ink-700">
                  <DualPhoto
                    backUrl={p.back_url}
                    frontUrl={p.front_url}
                    alt={p.caption ?? 'Bench photo'}
                    priority={i === 0}
                  />
                </div>
                <div className="mt-2 flex items-center gap-2 px-1 text-[11px] text-moss">
                  <span>{timeAgo(p.created_at)}</span>
                  {p.like_count > 0 && <span>· {p.like_count} ♥</span>}
                  {p.caption && (
                    <span className="truncate text-chalk-dim">· {p.caption}</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ratings.length > 0 && (
        <section className="mt-7 px-4">
          <h2 className="font-display text-lg font-bold">What people say</h2>
          <ul className="mt-2.5 space-y-2.5">
            {ratings
              .filter((r) => r.comment)
              .map((r) => (
                <li key={r.id} className="rounded-2xl border border-ink-800 bg-ink-900/60 px-3.5 py-3">
                  <div className="flex items-center gap-2">
                    <Avatar
                      url={r.profiles?.avatar_url}
                      name={r.profiles?.display_name ?? r.profiles?.username}
                      size={26}
                    />
                    <Link
                      href={`/u/${r.profiles?.username ?? ''}`}
                      className="text-xs font-semibold text-chalk hover:underline"
                    >
                      {r.profiles?.display_name ?? r.profiles?.username ?? 'Someone'}
                    </Link>
                    <Stars value={r.rating} size={11} />
                    <span className="ml-auto text-[10px] text-moss">{timeAgo(r.created_at)}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-chalk-dim">{r.comment}</p>
                </li>
              ))}
          </ul>
        </section>
      )}

      {photos.length === 0 && (
        <section className="mt-6 px-4">
          <div className="rounded-2xl border border-dashed border-ink-700 px-4 py-7 text-center">
            <p className="text-3xl">📷</p>
            <p className="mt-2 font-display text-sm font-bold">No photos of this bench yet</p>
            <p className="mt-1 text-xs text-moss">Be the first to mog it.</p>
            <Button href={`/capture?bench=${bench.id}`} className="mt-4">
              Open both cameras
            </Button>
          </div>
        </section>
      )}

      <p className="mt-10 px-6 text-center text-[11px] leading-relaxed text-ink-500">
        Bench location from{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
          className="underline hover:text-moss"
        >
          OpenStreetMap contributors
        </a>
        , licensed under ODbL.
      </p>
    </div>
  )
}
