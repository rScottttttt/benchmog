'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { haversineMetres, directionsUrl } from '@/lib/geo'
import { Stars, Chip, Button, metresAway, benchLabel } from '@/components/ui'
import { CheckInButton } from '@/components/CheckInButton'
import type { MapBench } from '@/lib/types'

export function BenchSheet({
  bench,
  userPos,
  onClose,
  onOpenFull,
}: {
  bench: MapBench
  userPos: [number, number] | null
  onClose: () => void
  onOpenFull: () => void
}) {
  const supabase = useMemo(() => createClient(), [])
  const [photos, setPhotos] = useState<{ id: string; back_url: string }[]>([])

  useEffect(() => {
    let active = true
    if (bench.photo_count === 0) return
    void (async () => {
      const { data } = await supabase
        .from('bench_photos')
        .select('id, back_url')
        .eq('bench_id', bench.id)
        .order('created_at', { ascending: false })
        .limit(6)
      if (active) setPhotos((data ?? []) as { id: string; back_url: string }[])
    })()
    return () => {
      active = false
    }
  }, [bench.id, bench.photo_count, supabase])

  // A bench with no photos never loads any, so render straight from the count
  const shownPhotos = bench.photo_count === 0 ? [] : photos

  const distance = userPos
    ? haversineMetres(userPos[1], userPos[0], bench.lat, bench.lng)
    : null

  const title = bench.is_secret
    ? bench.secret_title ?? 'Secret bench'
    : benchLabel(bench.name, bench.region)

  return (
    <>
      <button
        aria-label="Close bench details"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-ink-950/50 backdrop-blur-[2px]"
      />
      <div
        role="dialog"
        aria-label={title}
        className="animate-slide-up fixed inset-x-0 bottom-20 z-40 mx-auto max-w-lg px-3"
      >
        <div
          className={`overflow-hidden rounded-3xl border bg-ink-900/97 shadow-2xl backdrop-blur-xl ${
            bench.is_secret ? 'border-gold/40 glow-gold' : 'border-ink-700'
          }`}
        >
          <div className="flex items-start gap-3 p-4 pb-3">
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                {bench.is_secret && <Chip tone="gold">🔓 Secret bench</Chip>}
                {bench.region && <Chip>{bench.region}</Chip>}
                {distance !== null && (
                  <Chip tone={distance <= 150 ? 'acid' : 'neutral'}>
                    {metresAway(distance)} away
                  </Chip>
                )}
              </div>
              <h2
                className={`truncate font-display text-lg font-bold ${
                  bench.is_secret ? 'text-gold' : 'text-chalk'
                }`}
              >
                {title}
              </h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-moss">
                <Stars value={bench.avg_rating} />
                <span>
                  {bench.rating_count > 0
                    ? `${bench.avg_rating?.toFixed(1)} · ${bench.rating_count} rating${bench.rating_count === 1 ? '' : 's'}`
                    : 'No ratings yet'}
                </span>
              </div>
            </div>

            <button
              onClick={onClose}
              aria-label="Close"
              className="tap-target -mr-1 -mt-1 grid place-items-center rounded-xl text-moss transition hover:text-chalk"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
          </div>

          {shownPhotos.length > 0 && (
            <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 pb-3">
              {shownPhotos.map((p) => (
                <Link
                  key={p.id}
                  href={`/bench/${bench.id}`}
                  className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-ink-700"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={p.back_url}
                    alt=""
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </Link>
              ))}
            </div>
          )}

          <div className="flex items-center gap-2 border-t border-ink-800 px-4 py-3">
            <CheckInButton bench={bench} userPos={userPos} className="flex-1" />
            <Button variant="ghost" href={`/capture?bench=${bench.id}`} className="px-3">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7h3l1.6-2h6.8L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
                <circle cx="12" cy="13" r="3.6" />
              </svg>
              Mog
            </Button>
            <a
              href={directionsUrl(bench.lat, bench.lng)}
              target="_blank"
              rel="noreferrer"
              aria-label="Walking directions"
              className="tap-target grid place-items-center rounded-xl border border-ink-600 bg-ink-800 px-3 text-chalk transition hover:bg-ink-700"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11Z" />
                <circle cx="12" cy="10" r="2.4" />
              </svg>
            </a>
          </div>

          <button
            onClick={onOpenFull}
            className="w-full border-t border-ink-800 py-2.5 text-xs font-medium text-moss transition hover:bg-ink-800 hover:text-chalk"
          >
            Open full bench page →
          </button>
        </div>
      </div>
    </>
  )
}
