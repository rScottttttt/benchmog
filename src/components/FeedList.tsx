'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { DualPhoto } from '@/components/DualPhoto'
import { Avatar, Chip, Stars, timeAgo, benchLabel } from '@/components/ui'
import type { FeedPhoto } from '@/lib/types'

const PAGE = 8

type Scope = 'everyone' | 'following'

export function FeedList() {
  const supabase = useMemo(() => createClient(), [])
  const { user } = useAuth()

  const [scope, setScope] = useState<Scope>('everyone')
  const [photos, setPhotos] = useState<FeedPhoto[]>([])
  const [liked, setLiked] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)

  const load = useCallback(
    async (reset = false) => {
      if (loadingRef.current) return
      loadingRef.current = true
      setLoading(true)

      const from = reset ? 0 : photos.length

      let followingIds: string[] | null = null
      if (scope === 'following' && user) {
        const { data } = await supabase
          .from('follows')
          .select('following_id')
          .eq('follower_id', user.id)
        followingIds = ((data ?? []) as { following_id: string }[]).map((r) => r.following_id)
        if (followingIds.length === 0) {
          setPhotos([])
          setDone(true)
          setLoading(false)
          loadingRef.current = false
          return
        }
      }

      let query = supabase
        .from('photo_feed')
        .select('*')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1)

      if (followingIds) query = query.in('user_id', followingIds)

      const { data, error: qErr } = await query

      if (qErr) {
        setError(qErr.message)
      } else {
        const rows = (data ?? []) as FeedPhoto[]
        setPhotos((prev) => (reset ? rows : [...prev, ...rows]))
        if (rows.length < PAGE) setDone(true)

        // which of these has the viewer already liked?
        if (user && rows.length) {
          const { data: likes } = await supabase
            .from('photo_likes')
            .select('photo_id')
            .eq('user_id', user.id)
            .in('photo_id', rows.map((r) => r.id))
          if (likes?.length) {
            setLiked((prev) => {
              const next = new Set(prev)
              for (const l of likes) next.add(l.photo_id as string)
              return next
            })
          }
        }
      }

      setLoading(false)
      loadingRef.current = false
    },
    [supabase, photos.length, scope, user]
  )

  // reload when the scope changes
  useEffect(() => {
    setPhotos([])
    setDone(false)
    setError(null)
    void load(true)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, user?.id])

  // infinite scroll
  useEffect(() => {
    const node = sentinel.current
    if (!node || done) return
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) void load()
      },
      { rootMargin: '600px' }
    )
    io.observe(node)
    return () => io.disconnect()
  }, [load, done])

  const toggleLike = useCallback(
    async (photoId: string) => {
      if (!user) return
      const isLiked = liked.has(photoId)

      // optimistic
      setLiked((prev) => {
        const next = new Set(prev)
        if (isLiked) next.delete(photoId)
        else next.add(photoId)
        return next
      })
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? { ...p, like_count: Math.max(0, p.like_count + (isLiked ? -1 : 1)) }
            : p
        )
      )

      const query = isLiked
        ? supabase.from('photo_likes').delete().eq('photo_id', photoId).eq('user_id', user.id)
        : supabase.from('photo_likes').insert({ photo_id: photoId, user_id: user.id })

      const { error: likeErr } = await query
      if (likeErr) {
        // roll back
        setLiked((prev) => {
          const next = new Set(prev)
          if (isLiked) next.add(photoId)
          else next.delete(photoId)
          return next
        })
      }
    },
    [user, liked, supabase]
  )

  return (
    <div className="mx-auto max-w-lg">
      <header className="sticky top-0 z-20 border-b border-ink-800 bg-ink-950/90 px-4 pb-2 pt-safe backdrop-blur-xl">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl font-bold">Feed</h1>
          <Link
            href="/leaderboard"
            className="text-xs font-medium text-moss transition hover:text-chalk"
          >
            Leaderboard →
          </Link>
        </div>
        <div className="mt-2 flex gap-1.5">
          {(['everyone', 'following'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setScope(s)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold capitalize transition ${
                scope === s
                  ? 'bg-acid text-ink-950'
                  : 'border border-ink-700 bg-ink-900 text-moss hover:text-chalk'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </header>

      {error && (
        <p className="m-4 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
        </p>
      )}

      {!loading && photos.length === 0 && (
        <div className="px-6 py-20 text-center">
          <p className="text-4xl">🪑</p>
          <p className="mt-3 font-display text-lg font-bold">
            {scope === 'following' ? 'Nothing from your follows yet' : 'No bench mogs yet'}
          </p>
          <p className="mx-auto mt-2 max-w-xs text-sm text-chalk-dim">
            {scope === 'following'
              ? 'Follow a few benchers from the leaderboard and their posts land here.'
              : 'Be the first. Find a bench, sit down, and fire both cameras.'}
          </p>
          <Link
            href="/capture"
            className="mt-5 inline-block rounded-xl bg-acid px-4 py-2.5 font-display text-sm font-semibold text-ink-950"
          >
            Mog a bench
          </Link>
        </div>
      )}

      <ul className="divide-y divide-ink-800">
        {photos.map((p, i) => (
          <li key={p.id} className="px-3 py-4">
            <article>
              <div className="mb-2.5 flex items-center gap-2.5 px-1">
                <Link href={`/u/${p.username}`} className="flex items-center gap-2.5">
                  <Avatar url={p.avatar_url} name={p.display_name ?? p.username} size={34} />
                  <span>
                    <span className="block text-sm font-semibold leading-tight text-chalk">
                      {p.display_name ?? p.username}
                    </span>
                    <span className="block text-[11px] leading-tight text-moss">
                      @{p.username} · {timeAgo(p.created_at)}
                    </span>
                  </span>
                </Link>
                {p.is_dual && (
                  <span className="ml-auto rounded-full border border-acid/30 bg-acid/10 px-2 py-0.5 text-[10px] font-bold text-acid">
                    DUAL
                  </span>
                )}
              </div>

              <Link href={`/bench/${p.bench_id}`} className="block overflow-hidden rounded-2xl border border-ink-700">
                <DualPhoto
                  backUrl={p.back_url}
                  frontUrl={p.front_url}
                  alt={p.caption ?? `Bench photo by ${p.username}`}
                  priority={i < 2}
                />
              </Link>

              <div className="mt-2.5 flex items-center gap-3 px-1">
                <button
                  onClick={() => void toggleLike(p.id)}
                  disabled={!user}
                  aria-label={liked.has(p.id) ? 'Unlike' : 'Like'}
                  aria-pressed={liked.has(p.id)}
                  className={`flex items-center gap-1.5 text-sm transition disabled:opacity-50 ${
                    liked.has(p.id) ? 'text-danger' : 'text-moss hover:text-chalk'
                  }`}
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-5 w-5"
                    fill={liked.has(p.id) ? 'currentColor' : 'none'}
                    stroke="currentColor"
                    strokeWidth="1.8"
                  >
                    <path d="M12 20.3 4.6 13a4.6 4.6 0 1 1 6.5-6.5l.9.9.9-.9A4.6 4.6 0 1 1 19.4 13Z" />
                  </svg>
                  {p.like_count > 0 && <span className="tabular-nums">{p.like_count}</span>}
                </button>

                <Link
                  href={`/bench/${p.bench_id}`}
                  className="ml-auto flex min-w-0 items-center gap-1.5 text-[11px] text-moss transition hover:text-chalk"
                >
                  {p.is_secret ? (
                    <Chip tone="gold" className="!px-2 !py-0.5">
                      🔓 {p.secret_title}
                    </Chip>
                  ) : (
                    <>
                      <span className="truncate">{benchLabel(p.bench_name, p.region)}</span>
                      {p.avg_rating != null && <Stars value={p.avg_rating} size={10} />}
                    </>
                  )}
                </Link>
              </div>

              {p.caption && (
                <p className="mt-2 px-1 text-sm leading-relaxed text-chalk-dim">
                  <Link href={`/u/${p.username}`} className="font-semibold text-chalk">
                    {p.username}
                  </Link>{' '}
                  {p.caption}
                </p>
              )}
            </article>
          </li>
        ))}
      </ul>

      {loading && (
        <div className="space-y-4 px-3 py-4">
          {[0, 1].map((i) => (
            <div key={i} className="shimmer overflow-hidden rounded-2xl border border-ink-800">
              <div className="aspect-[3/4] w-full bg-ink-850" />
            </div>
          ))}
        </div>
      )}

      <div ref={sentinel} className="h-px" />

      {done && photos.length > 0 && (
        <p className="py-8 text-center text-xs text-moss">That&apos;s every bench mog so far.</p>
      )}
    </div>
  )
}
