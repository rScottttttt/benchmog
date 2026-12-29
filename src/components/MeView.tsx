'use client'

import Link from 'next/link'
import { useAuth } from '@/components/AuthProvider'
import { ProfileBody } from '@/components/ProfileBody'
import { Button } from '@/components/ui'

export function MeView() {
  const { profile, loading, user } = useAuth()

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <div className="h-20 animate-pulse rounded-3xl bg-ink-850" />
        <div className="mt-4 h-32 animate-pulse rounded-3xl bg-ink-850" />
      </div>
    )
  }

  if (!user || !profile) {
    return (
      <div className="grid min-h-[calc(100dvh-6rem)] place-items-center px-6">
        <div className="max-w-xs text-center">
          <p className="text-4xl">🔥</p>
          <h1 className="mt-3 font-display text-2xl font-bold">Your streak lives here</h1>
          <p className="mt-2 text-sm text-chalk-dim">
            Sign in to track check-ins, post bench mogs and unlock the secret benches.
          </p>
          <Button href="/login?next=/me" className="mt-5 w-full">
            Sign in or join
          </Button>
          <Link href="/leaderboard" className="mt-3 block text-xs text-moss hover:text-chalk">
            See the leaderboard
          </Link>
        </div>
      </div>
    )
  }

  return <ProfileBody profile={profile} isOwn />
}
