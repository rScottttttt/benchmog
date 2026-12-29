import { Suspense } from 'react'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { BenchDetail } from '@/components/BenchDetail'
import type { Bench, BenchPhoto, RatingWithAuthor } from '@/lib/types'

export const metadata = {
  title: 'Bench',
  description: 'Ratings, photos and check-ins for a bench on BenchMog.',
}

export default function BenchPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<BenchSkeleton />}>
      <BenchLoader params={params} />
    </Suspense>
  )
}

async function BenchLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = await createClient()

  const { data: bench } = await supabase
    .from('benches')
    .select('*')
    .eq('id', id)
    .maybeSingle()

  // Missing, or a secret bench this viewer hasn't earned yet (RLS hides it).
  if (!bench) return <LockedOrMissing />

  const [{ data: photos }, { data: ratings }] = await Promise.all([
    supabase
      .from('bench_photos')
      .select('*')
      .eq('bench_id', id)
      .order('created_at', { ascending: false })
      .limit(24),
    supabase
      .from('ratings')
      .select('*, profiles(username, display_name, avatar_url)')
      .eq('bench_id', id)
      .order('created_at', { ascending: false })
      .limit(30),
  ])

  return (
    <BenchDetail
      bench={bench as Bench}
      photos={(photos ?? []) as BenchPhoto[]}
      ratings={(ratings ?? []) as unknown as RatingWithAuthor[]}
    />
  )
}

function BenchSkeleton() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-6">
      <div className="h-8 w-2/3 animate-pulse rounded-lg bg-ink-850" />
      <div className="mt-3 h-4 w-1/3 animate-pulse rounded bg-ink-850" />
      <div className="mt-5 h-36 animate-pulse rounded-3xl bg-ink-850" />
      <div className="mt-4 aspect-[3/4] animate-pulse rounded-2xl bg-ink-850" />
    </div>
  )
}

function LockedOrMissing() {
  return (
    <div className="grid min-h-[calc(100dvh-6rem)] place-items-center px-6">
      <div className="max-w-xs text-center">
        <p className="text-4xl">🔒</p>
        <h1 className="mt-3 font-display text-xl font-bold">
          This bench isn&apos;t open to you yet
        </h1>
        <p className="mt-2 text-sm text-chalk-dim">
          It&apos;s either a secret bench that needs a longer streak, or it no longer exists.
        </p>
        <div className="mt-5 flex flex-col gap-2">
          <Link
            href="/secrets"
            className="rounded-xl bg-gold px-4 py-2.5 font-display text-sm font-semibold text-ink-950"
          >
            See what unlocks next
          </Link>
          <Link href="/" className="text-xs text-moss hover:text-chalk">
            Back to the map
          </Link>
        </div>
      </div>
    </div>
  )
}
