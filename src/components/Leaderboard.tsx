'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Avatar, Chip, StreakFlame } from '@/components/ui'
import { tierForStreak } from '@/lib/types'
import type { LeaderboardRow } from '@/lib/types'

const BOARDS = {
  streak: { column: 'current_streak', label: 'Live streak', unit: 'days' },
  best: { column: 'longest_streak', label: 'Best streak', unit: 'days' },
  benches: { column: 'benches_visited', label: 'Benches found', unit: 'benches' },
  mogs: { column: 'photos_posted', label: 'Bench mogs', unit: 'photos' },
} as const

type BoardKey = keyof typeof BOARDS

export function Leaderboard() {
  const supabase = useMemo(() => createClient(), [])
  const { user } = useAuth()
  const [board, setBoard] = useState<BoardKey>('streak')
  const [rows, setRows] = useState<LeaderboardRow[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    setLoading(true)
    void (async () => {
      const { data } = await supabase
        .from('leaderboard')
        .select('*')
        .order(BOARDS[board].column, { ascending: false })
        .order('total_checkins', { ascending: false })
        .limit(50)
      if (!active) return
      setRows(((data ?? []) as LeaderboardRow[]).filter((r) => r.username))
      setLoading(false)
    })()
    return () => {
      active = false
    }
  }, [supabase, board])

  const metric = (r: LeaderboardRow) => r[BOARDS[board].column] ?? 0

  return (
    <div className="mx-auto max-w-lg px-4 pb-12 pt-safe">
      <header className="pt-4">
        <h1 className="font-display text-3xl font-bold">Leaderboard</h1>
        <p className="mt-1 text-sm text-chalk-dim">Who&apos;s actually sitting down.</p>
      </header>

      <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-1">
        {(Object.keys(BOARDS) as BoardKey[]).map((key) => (
          <button
            key={key}
            onClick={() => setBoard(key)}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              board === key
                ? 'bg-acid text-ink-950'
                : 'border border-ink-700 bg-ink-900 text-moss hover:text-chalk'
            }`}
          >
            {BOARDS[key].label}
          </button>
        ))}
      </div>

      {loading && (
        <ul className="mt-4 space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="h-16 animate-pulse rounded-2xl bg-ink-850" />
          ))}
        </ul>
      )}

      {!loading && rows.length === 0 && (
        <p className="mt-10 text-center text-sm text-moss">
          Nobody&apos;s on the board yet. Check in at a bench and you&apos;ll be first.
        </p>
      )}

      <ol className="mt-4 space-y-2">
        {rows.map((r, i) => {
          const isMe = r.id === user?.id
          const medal = ['🥇', '🥈', '🥉'][i]
          return (
            <li key={r.id}>
              <Link
                href={`/u/${r.username}`}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-3 transition ${
                  isMe
                    ? 'border-acid/45 bg-acid/10'
                    : 'border-ink-800 bg-ink-900/60 hover:bg-ink-800'
                }`}
              >
                <span className="w-7 shrink-0 text-center font-display text-sm font-bold text-moss">
                  {medal ?? i + 1}
                </span>
                <Avatar url={r.avatar_url} name={r.display_name ?? r.username} size={38} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-semibold text-chalk">
                      {r.display_name ?? r.username}
                    </span>
                    {isMe && <Chip tone="acid" className="!px-1.5 !py-0">you</Chip>}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-moss">
                    @{r.username} · {tierForStreak(r.longest_streak)}
                  </span>
                </span>
                <span className="shrink-0 text-right">
                  {board === 'streak' ? (
                    <StreakFlame count={metric(r)} size="sm" />
                  ) : (
                    <span className="font-display text-base font-bold text-chalk">
                      {metric(r)}
                    </span>
                  )}
                  <span className="block text-[10px] text-moss">{BOARDS[board].unit}</span>
                </span>
              </Link>
            </li>
          )
        })}
      </ol>
    </div>
  )
}
