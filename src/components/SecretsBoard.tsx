'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Button, Chip, Stars, StreakFlame } from '@/components/ui'
import { STREAK_TIERS, TIER_LABELS, tierForStreak } from '@/lib/types'
import type { SecretProgress } from '@/lib/types'
import { directionsUrl } from '@/lib/geo'

export function SecretsBoard() {
  const supabase = useMemo(() => createClient(), [])
  const { user, profile, liveStreak, loading: authLoading } = useAuth()

  const [rows, setRows] = useState<SecretProgress[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    void (async () => {
      const { data } = await supabase.rpc('secret_bench_progress')
      if (active) {
        setRows((data ?? []) as SecretProgress[])
        setLoading(false)
      }
    })()
    return () => {
      active = false
    }
  }, [supabase, user?.id])

  const best = profile?.longest_streak ?? 0
  const unlockedCount = rows.filter((r) => r.unlocked).length

  const byTier = useMemo(() => {
    const groups = new Map<number, SecretProgress[]>()
    for (const tier of STREAK_TIERS) groups.set(tier, [])
    for (const r of rows) {
      const bucket = groups.get(r.required_streak)
      if (bucket) bucket.push(r)
      else groups.set(r.required_streak, [r])
    }
    return [...groups.entries()].sort((a, b) => a[0] - b[0])
  }, [rows])

  return (
    <div className="mx-auto max-w-lg px-4 pb-10 pt-safe">
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold">Secret benches</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-chalk-dim">
          Hilltops, clifftops and long views in the middle of nowhere. They stay hidden
          until your bench streak earns them.
        </p>
      </header>

      {/* progress card */}
      <div className="mt-5 overflow-hidden rounded-3xl border border-ink-700 bg-ink-900">
        <div className="bg-gradient-to-br from-gold/10 via-transparent to-acid/10 p-4">
          {authLoading ? (
            <div className="h-14 animate-pulse rounded-xl bg-ink-800" />
          ) : user ? (
            <>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wider text-moss">
                    Current streak
                  </p>
                  <StreakFlame count={liveStreak} size="lg" />
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-moss">
                    Best ever
                  </p>
                  <p className="font-display text-lg font-bold text-chalk">{best} days</p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-moss">
                    Unlocked
                  </p>
                  <p className="font-display text-lg font-bold text-gold">
                    {unlockedCount}/{rows.length}
                  </p>
                </div>
              </div>
              <div className="mt-3">
                <Chip tone="acid">{tierForStreak(best)}</Chip>
              </div>
            </>
          ) : (
            <>
              <p className="font-display text-base font-bold text-chalk">
                Sign in to start a streak
              </p>
              <p className="mt-1 text-xs text-chalk-dim">
                Check in at any bench, once a day, and these start opening up.
              </p>
              <Button href="/login?next=/secrets" className="mt-3 w-full">
                Sign in or join
              </Button>
            </>
          )}
        </div>

        {liveStreak === 0 && user && (
          <p className="border-t border-ink-800 px-4 py-2.5 text-[11px] text-sunset">
            Your streak is cold. Check in at any bench today to start it again — your best
            streak of {best} keeps everything you&apos;ve already unlocked.
          </p>
        )}
      </div>

      {loading && (
        <div className="mt-6 space-y-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-ink-850" />
          ))}
        </div>
      )}

      {!loading &&
        byTier.map(([tier, benches]) => {
          if (benches.length === 0) return null
          const tierUnlocked = best >= tier
          const daysToGo = tier - best

          return (
            <section key={tier} className="mt-7">
              <div className="mb-2.5 flex items-baseline justify-between gap-2">
                <h2 className="font-display text-lg font-bold">
                  <span className={tierUnlocked ? 'text-gold' : 'text-moss'}>
                    {tierUnlocked ? '🔓' : '🔒'} {tier} day streak
                  </span>
                </h2>
                <span className="text-[11px] text-moss">
                  {TIER_LABELS[tier] ?? `${tier} days`}
                  {!tierUnlocked && daysToGo > 0 && ` · ${daysToGo} to go`}
                </span>
              </div>

              <ul className="space-y-2">
                {benches.map((b) => (
                  <li key={b.id}>
                    {b.unlocked ? (
                      <div className="overflow-hidden rounded-2xl border border-gold/30 bg-gold/5">
                        <Link href={`/bench/${b.id}`} className="block px-4 py-3.5 transition hover:bg-gold/10">
                          <p className="font-display text-base font-bold leading-snug text-gold">
                            {b.secret_title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-chalk-dim">
                            {b.secret_blurb}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-moss">
                            {b.avg_rating != null && (
                              <span className="flex items-center gap-1">
                                <Stars value={b.avg_rating} size={10} />
                                {b.avg_rating.toFixed(1)}
                              </span>
                            )}
                            {b.photo_count > 0 && <span>{b.photo_count} 📷</span>}
                            <span className="ml-auto font-semibold text-gold">Open →</span>
                          </div>
                        </Link>
                        {b.lat != null && b.lng != null && (
                          <a
                            href={directionsUrl(b.lat, b.lng)}
                            target="_blank"
                            rel="noreferrer"
                            className="block border-t border-gold/20 py-2 text-center text-[11px] font-medium text-gold/80 transition hover:bg-gold/10"
                          >
                            Walking directions ↗
                          </a>
                        )}
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 rounded-2xl border border-ink-800 bg-ink-900/60 px-4 py-3.5">
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink-800 text-moss">
                          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <rect x="4.5" y="10" width="15" height="10" rx="2.5" />
                            <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
                          </svg>
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="font-display text-sm font-semibold text-moss">
                            Locked bench in {b.region ?? 'the UK'}
                          </p>
                          <p className="mt-0.5 text-[11px] text-ink-500">
                            View score {b.view_score}/100 · needs a {b.required_streak} day streak
                          </p>
                        </div>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}

      {!loading && rows.length === 0 && (
        <p className="mt-10 text-center text-sm text-moss">
          No secret benches have been published yet.
        </p>
      )}

      <p className="mt-10 text-center text-[11px] leading-relaxed text-ink-500">
        Secret benches are real benches mapped in OpenStreetMap, picked for elevation,
        remoteness and views. Please take your litter home.
      </p>
    </div>
  )
}
