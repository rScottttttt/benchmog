'use client'

import Link from 'next/link'
import { Button, Chip, StreakFlame } from '@/components/ui'
import { nextTier, tierForStreak } from '@/lib/types'
import type { CheckInResult } from '@/lib/types'

export function UnlockModal({
  result,
  benchId,
  onClose,
}: {
  result: Extract<CheckInResult, { ok: true }>
  benchId: string
  onClose: () => void
}) {
  const unlocked = result.newly_unlocked
  const streak = result.current_streak
  const upcoming = nextTier(result.longest_streak)

  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-4">
      <button
        aria-label="Close"
        onClick={onClose}
        className="absolute inset-0 bg-ink-950/80 backdrop-blur-sm"
      />

      <div className="animate-pop-in relative w-full max-w-sm overflow-hidden rounded-3xl border border-acid/30 bg-ink-900 shadow-2xl glow-acid">
        <div className="bg-gradient-to-b from-acid/15 to-transparent px-6 pb-5 pt-7 text-center">
          <StreakFlame count={streak} size="lg" />
          <h2 className="mt-2 font-display text-2xl font-bold text-chalk">
            {result.streak_continued ? `${streak} day streak!` : 'Streak started'}
          </h2>
          <p className="mt-1 text-sm text-chalk-dim">
            {result.first_visit ? 'First time at this bench. ' : ''}
            Checked in from {result.distance_m} m away.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            <Chip tone="acid">{tierForStreak(streak)}</Chip>
            {upcoming && (
              <Chip>
                {upcoming - result.longest_streak} more day
                {upcoming - result.longest_streak === 1 ? '' : 's'} → next unlock
              </Chip>
            )}
          </div>
        </div>

        {unlocked.length > 0 && (
          <div className="border-t border-ink-800 px-5 py-4">
            <p className="mb-2.5 text-center font-display text-sm font-bold text-gold">
              🔓 {unlocked.length} secret bench{unlocked.length === 1 ? '' : 'es'} unlocked
            </p>
            <ul className="space-y-2">
              {unlocked.slice(0, 4).map((b) => (
                <li
                  key={b.id}
                  className="rounded-xl border border-gold/25 bg-gold/5 px-3 py-2.5"
                >
                  <p className="font-display text-sm font-semibold text-gold">
                    {b.secret_title}
                  </p>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-chalk-dim">
                    {b.secret_blurb}
                  </p>
                </li>
              ))}
            </ul>
            {unlocked.length > 4 && (
              <p className="mt-2 text-center text-[11px] text-moss">
                + {unlocked.length - 4} more on the secrets page
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2 border-t border-ink-800 p-4">
          <Button variant="ghost" onClick={onClose} className="flex-1">
            Close
          </Button>
          <Button href={unlocked.length > 0 ? '/secrets' : `/capture?bench=${benchId}`} className="flex-1">
            {unlocked.length > 0 ? 'See secrets' : 'Post a photo'}
          </Button>
        </div>

        <Link
          href="/me"
          className="block border-t border-ink-800 py-2.5 text-center text-xs text-moss transition hover:bg-ink-800 hover:text-chalk"
        >
          View your streak →
        </Link>
      </div>
    </div>
  )
}
