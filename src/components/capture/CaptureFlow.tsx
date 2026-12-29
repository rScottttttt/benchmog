'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { getPosition, CHECKIN_RADIUS_M } from '@/lib/geo'
import { Button, Stars, metresAway, benchLabel } from '@/components/ui'
import { DualCamera, type DualShot } from '@/components/capture/DualCamera'
import { UnlockModal } from '@/components/UnlockModal'
import { DualPhoto } from '@/components/DualPhoto'
import type { CheckInResult, NearbyBench } from '@/lib/types'

type Step = 'locating' | 'pick' | 'camera' | 'review' | 'posting' | 'done'

export function CaptureFlow({ presetBenchId }: { presetBenchId?: string }) {
  const supabase = useMemo(() => createClient(), [])
  const { user, loading: authLoading, refreshProfile } = useAuth()

  const [step, setStep] = useState<Step>('locating')
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null)
  const [benches, setBenches] = useState<NearbyBench[]>([])
  const [benchId, setBenchId] = useState<string | undefined>(presetBenchId)
  const [shot, setShot] = useState<DualShot | null>(null)
  const [caption, setCaption] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [checkIn, setCheckIn] = useState<Extract<CheckInResult, { ok: true }> | null>(null)
  const [postedPhotoId, setPostedPhotoId] = useState<string | null>(null)

  const bench = benches.find((b) => b.id === benchId)

  // --- find where we are and what's nearby ---
  const locate = useCallback(async () => {
    setError(null)
    setStep('locating')
    try {
      const p = await getPosition()
      const lat = p.coords.latitude
      const lng = p.coords.longitude
      setPos({ lat, lng })

      const { data, error: rpcError } = await supabase.rpc('benches_nearby', {
        p_lat: lat,
        p_lng: lng,
        radius_m: 3000,
        max_rows: 40,
      })
      if (rpcError) throw new Error(rpcError.message)

      const rows = (data ?? []) as NearbyBench[]
      setBenches(rows)

      // Preset bench wins; otherwise pre-select the closest one
      if (presetBenchId && rows.some((b) => b.id === presetBenchId)) {
        setBenchId(presetBenchId)
      } else if (!presetBenchId && rows.length > 0) {
        setBenchId(rows[0].id)
      }
      setStep('pick')
    } catch (err) {
      setError(
        (err as GeolocationPositionError)?.code
          ? 'BenchMog needs your location so it can tag the right bench. Allow location access and try again.'
          : err instanceof Error
            ? err.message
            : 'Could not find your location.'
      )
      setStep('pick')
    }
  }, [supabase, presetBenchId])

  useEffect(() => {
    if (!authLoading && user) void locate()
  }, [authLoading, user, locate])

  // --- publish ---
  const post = useCallback(async () => {
    if (!shot || !benchId || !user) return
    setStep('posting')
    setError(null)

    try {
      const stamp = Date.now()
      const basePath = `${user.id}/${benchId}-${stamp}`

      const uploadOne = async (blob: Blob, suffix: string) => {
        const path = `${basePath}-${suffix}.jpg`
        const { error: upErr } = await supabase.storage
          .from('bench-photos')
          .upload(path, blob, { contentType: 'image/jpeg', upsert: false })
        if (upErr) throw new Error(`Upload failed: ${upErr.message}`)
        return supabase.storage.from('bench-photos').getPublicUrl(path).data.publicUrl
      }

      const backUrl = await uploadOne(shot.back, 'back')
      const frontUrl = shot.front ? await uploadOne(shot.front, 'front') : null

      const { data: photo, error: insertErr } = await supabase
        .from('bench_photos')
        .insert({
          bench_id: benchId,
          user_id: user.id,
          back_url: backUrl,
          front_url: frontUrl,
          caption: caption.trim() || null,
          captured_lat: pos?.lat ?? null,
          captured_lng: pos?.lng ?? null,
          captured_at: new Date().toISOString(),
          is_dual: Boolean(frontUrl),
        })
        .select('id')
        .single()

      if (insertErr) throw new Error(insertErr.message)
      setPostedPhotoId(photo.id)

      // Posting from the bench also counts as a check-in
      if (pos) {
        const { data: ci } = await supabase.rpc('check_in_to_bench', {
          p_bench_id: benchId,
          p_lat: pos.lat,
          p_lng: pos.lng,
          p_photo_id: photo.id,
        })
        const payload = ci as unknown as CheckInResult | null
        if (payload?.ok) {
          setCheckIn(payload)
          await refreshProfile()
        }
      }

      setStep('done')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not post that.')
      setStep('review')
    }
  }, [shot, benchId, user, supabase, caption, pos, refreshProfile])

  // ---------- gates ----------
  if (authLoading) {
    return (
      <Centered>
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-acid border-t-transparent" />
      </Centered>
    )
  }

  if (!user) {
    return (
      <Centered>
        <div className="max-w-xs text-center">
          <p className="text-4xl">📸</p>
          <h1 className="mt-3 font-display text-xl font-bold">Sign in to mog a bench</h1>
          <p className="mt-2 text-sm text-chalk-dim">
            Double-sided bench photos, streaks and secret benches need an account.
          </p>
          <Button href="/login?next=/capture" className="mt-5 w-full">
            Sign in or join
          </Button>
          <Link href="/" className="mt-3 block text-xs text-moss hover:text-chalk">
            Back to the map
          </Link>
        </div>
      </Centered>
    )
  }

  // ---------- camera ----------
  if (step === 'camera') {
    return (
      <DualCamera
        onCaptured={(s) => {
          setShot(s)
          setStep('review')
        }}
        onCancel={() => setStep('pick')}
      />
    )
  }

  // ---------- review & caption ----------
  if ((step === 'review' || step === 'posting') && shot) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-6">
        <h1 className="font-display text-xl font-bold">Your bench mog</h1>
        <p className="mt-1 text-sm text-moss">
          {bench ? benchLabel(bench.name, bench.region) : 'Bench selected'}
        </p>

        <div className="mt-4 overflow-hidden rounded-3xl border border-ink-700">
          <DualPhoto
            backUrl={shot.backUrl}
            frontUrl={shot.frontUrl}
            alt="Your bench photo"
            swappable
          />
        </div>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-moss">Caption</span>
          <textarea
            value={caption}
            onChange={(e) => setCaption(e.target.value.slice(0, 280))}
            rows={2}
            placeholder="bro knew a spot"
            className="mt-1.5 w-full resize-none rounded-2xl border border-ink-700 bg-ink-900 px-3.5 py-3 text-sm text-chalk outline-none placeholder:text-moss focus:border-acid/50"
          />
          <span className="mt-1 block text-right text-[10px] text-moss">
            {caption.length}/280
          </span>
        </label>

        {error && (
          <p className="mt-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}

        <div className="mt-3 flex gap-2 pb-8">
          <Button
            variant="ghost"
            onClick={() => {
              setShot(null)
              setStep('camera')
            }}
            disabled={step === 'posting'}
            className="flex-1"
          >
            Retake
          </Button>
          <Button onClick={() => void post()} disabled={step === 'posting' || !benchId} className="flex-[2]">
            {step === 'posting' ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/40 border-t-ink-950" />
                Posting…
              </>
            ) : (
              'Post to the feed'
            )}
          </Button>
        </div>
      </div>
    )
  }

  // ---------- done ----------
  if (step === 'done') {
    return (
      <>
        <Centered>
          <div className="max-w-xs text-center">
            <p className="text-5xl">🪑</p>
            <h1 className="mt-3 font-display text-2xl font-bold">Posted</h1>
            <p className="mt-2 text-sm text-chalk-dim">
              {checkIn
                ? `Check-in logged. You're on a ${checkIn.current_streak} day streak.`
                : 'Your bench mog is live on the feed.'}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Button href="/feed">See the feed</Button>
              {benchId && (
                <Button variant="ghost" href={`/bench/${benchId}`}>
                  Open this bench
                </Button>
              )}
              <button
                onClick={() => {
                  setShot(null)
                  setCaption('')
                  setCheckIn(null)
                  setPostedPhotoId(null)
                  void locate()
                }}
                className="mt-1 text-xs text-moss hover:text-chalk"
              >
                Mog another bench
              </button>
            </div>
          </div>
        </Centered>
        {checkIn && postedPhotoId && (
          <UnlockModal
            result={checkIn}
            benchId={benchId!}
            onClose={() => setCheckIn(null)}
          />
        )}
      </>
    )
  }

  // ---------- locating / pick a bench ----------
  return (
    <div className="mx-auto max-w-lg px-4 pt-6">
      <h1 className="font-display text-2xl font-bold">Mog a bench</h1>
      <p className="mt-1 text-sm text-moss">
        Pick the bench you&apos;re sat at, then fire both cameras at once.
      </p>

      {step === 'locating' && (
        <div className="mt-8 flex items-center gap-3 rounded-2xl border border-ink-700 bg-ink-900 px-4 py-4">
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-acid border-t-transparent" />
          <p className="text-sm text-chalk-dim">Finding benches around you…</p>
        </div>
      )}

      {error && (
        <div className="mt-6 rounded-2xl border border-danger/30 bg-danger/10 px-4 py-3">
          <p className="text-sm text-danger">{error}</p>
          <button onClick={() => void locate()} className="mt-2 text-xs font-semibold text-chalk underline">
            Try again
          </button>
        </div>
      )}

      {step === 'pick' && benches.length === 0 && !error && (
        <div className="mt-6 rounded-2xl border border-ink-700 bg-ink-900 px-4 py-5 text-center">
          <p className="text-sm text-chalk-dim">
            No benches mapped within 3 km of you yet.
          </p>
          <p className="mt-1.5 text-xs text-moss">
            Open the map and pan around — BenchMog pulls new areas straight from
            OpenStreetMap.
          </p>
          <Button variant="ghost" href="/" className="mt-4">
            Open the map
          </Button>
        </div>
      )}

      {step === 'pick' && benches.length > 0 && (
        <>
          <ul className="mt-5 space-y-2">
            {benches.slice(0, 12).map((b) => {
              const selected = b.id === benchId
              const inRange = b.distance_m <= CHECKIN_RADIUS_M
              return (
                <li key={b.id}>
                  <button
                    onClick={() => setBenchId(b.id)}
                    className={`flex w-full items-center gap-3 rounded-2xl border px-3.5 py-3 text-left transition ${
                      selected
                        ? 'border-acid/50 bg-acid/10'
                        : 'border-ink-700 bg-ink-900 hover:bg-ink-800'
                    }`}
                  >
                    <span
                      className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm ${
                        b.is_secret ? 'bg-gold/15 text-gold' : 'bg-ink-800 text-acid'
                      }`}
                    >
                      {b.is_secret ? '🔓' : '🪑'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-chalk">
                        {b.is_secret ? b.secret_title : benchLabel(b.name, b.region)}
                      </span>
                      <span className="mt-0.5 flex items-center gap-2 text-[11px] text-moss">
                        <span className={inRange ? 'text-acid' : undefined}>
                          {metresAway(b.distance_m)}
                        </span>
                        {b.rating_count > 0 && (
                          <>
                            <Stars value={b.avg_rating} size={10} />
                            <span>{b.avg_rating?.toFixed(1)}</span>
                          </>
                        )}
                        {b.photo_count > 0 && <span>· {b.photo_count} 📷</span>}
                      </span>
                    </span>
                    {selected && (
                      <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-acid" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>

          {bench && bench.distance_m > CHECKIN_RADIUS_M && (
            <p className="mt-3 rounded-xl border border-sunset/30 bg-sunset/10 px-3 py-2 text-[11px] text-sunset">
              You&apos;re {metresAway(bench.distance_m)} from this one. You can still post a
              photo, but a check-in needs you within {CHECKIN_RADIUS_M} m.
            </p>
          )}

          <div className="sticky bottom-24 mt-5 pb-8">
            <Button
              onClick={() => setStep('camera')}
              disabled={!benchId}
              className="w-full shadow-lg shadow-acid/20"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7h3l1.6-2h6.8L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
                <circle cx="12" cy="13" r="3.6" />
              </svg>
              Open both cameras
            </Button>
            <p className="mt-2 text-center text-[11px] text-moss">
              One tap captures the view, then flips to you.
            </p>
          </div>
        </>
      )}
    </div>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-[calc(100dvh-6rem)] place-items-center px-6">{children}</div>
  )
}
