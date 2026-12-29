'use client'

import { useCallback, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { getPosition, CHECKIN_RADIUS_M, haversineMetres } from '@/lib/geo'
import { Button, metresAway } from '@/components/ui'
import { UnlockModal } from '@/components/UnlockModal'
import type { CheckInResult, MapBench } from '@/lib/types'

type MinimalBench = Pick<MapBench, 'id' | 'lat' | 'lng'>

export function CheckInButton({
  bench,
  userPos,
  className = '',
  onCheckedIn,
}: {
  bench: MinimalBench
  userPos?: [number, number] | null
  className?: string
  onCheckedIn?: () => void
}) {
  const supabase = useMemo(() => createClient(), [])
  const { user, refreshProfile } = useAuth()
  const router = useRouter()

  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<CheckInResult | null>(null)
  const [error, setError] = useState<string | null>(null)

  const checkIn = useCallback(async () => {
    if (!user) {
      router.push(`/login?next=/bench/${bench.id}`)
      return
    }

    setBusy(true)
    setError(null)
    setResult(null)

    try {
      const pos = await getPosition()
      const { latitude, longitude } = pos.coords

      // Fail fast with a clearer message than a round trip would give
      const roughDistance = haversineMetres(latitude, longitude, bench.lat, bench.lng)
      if (roughDistance > CHECKIN_RADIUS_M * 8) {
        setError(
          `You're ${metresAway(roughDistance)} from this bench. Get within ${CHECKIN_RADIUS_M} m to check in.`
        )
        return
      }

      const { data, error: rpcError } = await supabase.rpc('check_in_to_bench', {
        p_bench_id: bench.id,
        p_lat: latitude,
        p_lng: longitude,
      })

      if (rpcError) {
        setError(rpcError.message)
        return
      }

      const payload = data as unknown as CheckInResult
      setResult(payload)

      if (payload.ok) {
        await refreshProfile()
        onCheckedIn?.()
        router.refresh()
      }
    } catch (err) {
      const message =
        err instanceof GeolocationPositionError || (err as GeolocationPositionError)?.code
          ? 'BenchMog needs your location to verify a check-in. Allow location access and try again.'
          : err instanceof Error
            ? err.message
            : 'Something went wrong.'
      setError(message)
    } finally {
      setBusy(false)
    }
  }, [user, bench, supabase, refreshProfile, onCheckedIn, router])

  const tooFarAlready =
    userPos && haversineMetres(userPos[1], userPos[0], bench.lat, bench.lng) > CHECKIN_RADIUS_M

  const succeeded = result?.ok === true

  return (
    <div className={className}>
      <Button
        onClick={checkIn}
        disabled={busy || succeeded}
        variant={succeeded ? 'ghost' : 'primary'}
        className="w-full"
      >
        {busy ? (
          <>
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/40 border-t-ink-950" />
            Checking…
          </>
        ) : succeeded ? (
          <>✓ Checked in</>
        ) : (
          <>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Check in
          </>
        )}
      </Button>

      {tooFarAlready && !busy && !result && !error && (
        <p className="mt-1.5 text-center text-[11px] text-moss">
          Get within {CHECKIN_RADIUS_M} m to make it count.
        </p>
      )}

      {error && (
        <p className="mt-2 rounded-lg border border-danger/30 bg-danger/10 px-2.5 py-1.5 text-[11px] text-danger">
          {error}
        </p>
      )}

      {result && !result.ok && (
        <p className="mt-2 rounded-lg border border-sunset/30 bg-sunset/10 px-2.5 py-1.5 text-[11px] text-sunset">
          {result.reason === 'too_far'
            ? `Still ${metresAway(result.distance_m)} away — you need to be within ${result.required_m ?? CHECKIN_RADIUS_M} m.`
            : 'Already checked in here today. Find a different bench to extend your streak.'}
        </p>
      )}

      {result?.ok && (
        <UnlockModal result={result} benchId={bench.id} onClose={() => setResult(null)} />
      )}
    </div>
  )
}
