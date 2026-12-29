'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth, computeLiveStreak } from '@/components/AuthProvider'
import { Avatar, Button, Chip, StreakFlame, benchLabel } from '@/components/ui'
import { tierForStreak, nextTier } from '@/lib/types'
import type { Profile, FeedPhoto } from '@/lib/types'

type Unlocked = {
  bench_id: string
  unlocked_at: string
  benches: { secret_title: string | null; region: string | null; required_streak: number } | null
}

export function ProfileBody({ profile, isOwn }: { profile: Profile; isOwn: boolean }) {
  const supabase = useMemo(() => createClient(), [])
  const { user, signOut, refreshProfile } = useAuth()

  const [photos, setPhotos] = useState<FeedPhoto[]>([])
  const [unlocked, setUnlocked] = useState<Unlocked[]>([])
  const [following, setFollowing] = useState<boolean | null>(null)
  const [counts, setCounts] = useState<{ followers: number; following: number }>({
    followers: 0,
    following: 0,
  })
  const [editing, setEditing] = useState(false)

  const liveStreak = computeLiveStreak(profile)
  const upcoming = nextTier(profile.longest_streak)

  useEffect(() => {
    let active = true

    void (async () => {
      const { data } = await supabase
        .from('photo_feed')
        .select('*')
        .eq('user_id', profile.id)
        .order('created_at', { ascending: false })
        .limit(18)
      if (active) setPhotos((data ?? []) as FeedPhoto[])
    })()

    if (isOwn) {
      void (async () => {
        const { data } = await supabase
          .from('unlocks')
          .select('bench_id, unlocked_at, benches(secret_title, region, required_streak)')
          .order('unlocked_at', { ascending: false })
        if (active) setUnlocked((data ?? []) as unknown as Unlocked[])
      })()
    }

    void (async () => {
      const [a, b] = await Promise.all([
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('following_id', profile.id),
        supabase.from('follows').select('*', { count: 'exact', head: true }).eq('follower_id', profile.id),
      ])
      if (active) setCounts({ followers: a.count ?? 0, following: b.count ?? 0 })
    })()

    if (user && !isOwn) {
      void (async () => {
        const { data } = await supabase
          .from('follows')
          .select('follower_id')
          .eq('follower_id', user.id)
          .eq('following_id', profile.id)
          .maybeSingle()
        if (active) setFollowing(Boolean(data))
      })()
    }

    return () => {
      active = false
    }
  }, [supabase, profile.id, isOwn, user])

  const toggleFollow = useCallback(async () => {
    if (!user) return
    const next = !following
    setFollowing(next)
    setCounts((c) => ({ ...c, followers: c.followers + (next ? 1 : -1) }))

    const { error } = next
      ? await supabase.from('follows').insert({ follower_id: user.id, following_id: profile.id })
      : await supabase
          .from('follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', profile.id)

    if (error) {
      setFollowing(!next)
      setCounts((c) => ({ ...c, followers: c.followers + (next ? -1 : 1) }))
    }
  }, [user, following, supabase, profile.id])

  return (
    <div className="mx-auto max-w-lg px-4 pb-12 pt-safe">
      <header className="pt-4">
        <div className="flex items-start gap-4">
          <Avatar url={profile.avatar_url} name={profile.display_name ?? profile.username} size={68} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate font-display text-2xl font-bold leading-tight">
              {profile.display_name ?? profile.username}
            </h1>
            <p className="text-sm text-moss">@{profile.username}</p>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Chip tone="acid">{tierForStreak(profile.longest_streak)}</Chip>
              {profile.home_region && <Chip>{profile.home_region}</Chip>}
            </div>
          </div>
        </div>

        {profile.bio && (
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-chalk-dim">
            {profile.bio}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          {isOwn ? (
            <>
              <Button variant="ghost" onClick={() => setEditing(true)} className="flex-1">
                Edit profile
              </Button>
              <Button variant="ghost" onClick={() => void signOut()} className="px-3">
                Sign out
              </Button>
            </>
          ) : user ? (
            <Button
              variant={following ? 'ghost' : 'primary'}
              onClick={() => void toggleFollow()}
              className="flex-1"
            >
              {following === null ? '…' : following ? 'Following' : 'Follow'}
            </Button>
          ) : (
            <Button href="/login" variant="ghost" className="flex-1">
              Sign in to follow
            </Button>
          )}
        </div>
      </header>

      {/* streak panel */}
      <div className="mt-5 overflow-hidden rounded-3xl border border-ink-700 bg-ink-900">
        <div className="grid grid-cols-3 divide-x divide-ink-800">
          <Stat label="Streak" value={<StreakFlame count={liveStreak} />} />
          <Stat label="Best" value={`${profile.longest_streak}`} />
          <Stat label="Benches" value={`${profile.benches_visited}`} />
        </div>
        <div className="grid grid-cols-3 divide-x divide-ink-800 border-t border-ink-800">
          <Stat label="Check-ins" value={`${profile.total_checkins}`} />
          <Stat label="Followers" value={`${counts.followers}`} />
          <Stat label="Following" value={`${counts.following}`} />
        </div>

        {isOwn && upcoming && (
          <div className="border-t border-ink-800 px-4 py-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-moss">Next secret unlock</span>
              <span className="font-semibold text-gold">
                {upcoming - profile.longest_streak} day
                {upcoming - profile.longest_streak === 1 ? '' : 's'} to {upcoming}
              </span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-acid to-gold"
                style={{
                  width: `${Math.min(100, (profile.longest_streak / upcoming) * 100)}%`,
                }}
              />
            </div>
          </div>
        )}
      </div>

      {isOwn && unlocked.length > 0 && (
        <section className="mt-6">
          <h2 className="mb-2 font-display text-lg font-bold text-gold">
            🔓 Secret benches unlocked
          </h2>
          <ul className="space-y-1.5">
            {unlocked.slice(0, 6).map((u) => (
              <li key={u.bench_id}>
                <Link
                  href={`/bench/${u.bench_id}`}
                  className="flex items-center gap-2 rounded-xl border border-gold/25 bg-gold/5 px-3 py-2.5 transition hover:bg-gold/10"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-medium text-gold">
                    {u.benches?.secret_title ?? 'Secret bench'}
                  </span>
                  <span className="shrink-0 text-[10px] text-moss">
                    {u.benches?.required_streak}d
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {unlocked.length > 6 && (
            <Link href="/secrets" className="mt-2 block text-center text-xs text-moss hover:text-chalk">
              See all {unlocked.length} →
            </Link>
          )}
        </section>
      )}

      <section className="mt-7">
        <h2 className="mb-2.5 font-display text-lg font-bold">
          Bench mogs {photos.length > 0 && <span className="text-moss">({profile.photos_posted})</span>}
        </h2>

        {photos.length === 0 ? (
          <p className="rounded-2xl border border-ink-800 bg-ink-900/60 px-4 py-6 text-center text-sm text-moss">
            {isOwn ? 'No bench photos yet. Go sit somewhere good.' : 'No bench photos yet.'}
          </p>
        ) : (
          <ul className="grid grid-cols-3 gap-1.5">
            {photos.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/bench/${p.bench_id}`}
                  className="relative block aspect-square overflow-hidden rounded-lg border border-ink-800"
                  title={benchLabel(p.bench_name, p.region)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.back_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                  {p.front_url && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.front_url}
                      alt=""
                      className="absolute left-1 top-1 h-[34%] w-[34%] rounded border border-ink-950 object-cover"
                      loading="lazy"
                    />
                  )}
                  {p.is_secret && (
                    <span className="absolute bottom-1 right-1 text-[10px]">🔓</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="mt-8 text-center text-[11px] text-ink-500">
        Joined {new Date(profile.created_at).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
      </p>

      {editing && (
        <EditProfile
          profile={profile}
          onClose={() => setEditing(false)}
          onSaved={async () => {
            setEditing(false)
            await refreshProfile()
          }}
        />
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="px-2 py-3 text-center">
      <p className="font-display text-lg font-bold leading-tight text-chalk">{value}</p>
      <p className="text-[10px] uppercase tracking-wider text-moss">{label}</p>
    </div>
  )
}

function EditProfile({
  profile,
  onClose,
  onSaved,
}: {
  profile: Profile
  onClose: () => void
  onSaved: () => void
}) {
  const supabase = createClient()
  const [displayName, setDisplayName] = useState(profile.display_name ?? '')
  const [bio, setBio] = useState(profile.bio ?? '')
  const [region, setRegion] = useState(profile.home_region ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const { error: err } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim() || null,
        bio: bio.trim() || null,
        home_region: region.trim() || null,
      })
      .eq('id', profile.id)
    setBusy(false)
    if (err) setError(err.message)
    else onSaved()
  }

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button aria-label="Close" onClick={onClose} className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm" />
      <form
        onSubmit={save}
        className="animate-pop-in relative w-full max-w-sm rounded-3xl border border-ink-700 bg-ink-900 p-5 shadow-2xl"
      >
        <h2 className="font-display text-lg font-bold">Edit profile</h2>

        <label className="mt-4 block">
          <span className="text-xs font-medium text-moss">Display name</span>
          <input
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value.slice(0, 40))}
            className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm outline-none focus:border-acid/50"
          />
        </label>

        <label className="mt-3 block">
          <span className="text-xs font-medium text-moss">Home patch</span>
          <input
            value={region}
            onChange={(e) => setRegion(e.target.value.slice(0, 40))}
            placeholder="e.g. Peak District"
            className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm outline-none placeholder:text-moss focus:border-acid/50"
          />
        </label>

        <label className="mt-3 block">
          <span className="text-xs font-medium text-moss">Bio</span>
          <textarea
            value={bio}
            onChange={(e) => setBio(e.target.value.slice(0, 200))}
            rows={3}
            className="mt-1 w-full resize-none rounded-xl border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm outline-none focus:border-acid/50"
          />
          <span className="mt-0.5 block text-right text-[10px] text-moss">{bio.length}/200</span>
        </label>

        {error && <p className="mt-2 text-xs text-danger">{error}</p>}

        <div className="mt-4 flex gap-2">
          <Button type="button" variant="ghost" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button type="submit" disabled={busy} className="flex-1">
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </div>
  )
}
