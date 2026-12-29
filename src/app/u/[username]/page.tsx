import { Suspense } from 'react'
import { notFound } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { PublicProfile } from '@/components/PublicProfile'
import type { Profile } from '@/lib/types'

export const metadata = {
  title: 'Bencher',
  description: 'A bench streak, check-ins and bench mogs on BenchMog.',
}

export default function UserPage({ params }: { params: Promise<{ username: string }> }) {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <ProfileLoader params={params} />
    </Suspense>
  )
}

async function ProfileLoader({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params
  const supabase = await createClient()

  const { data } = await supabase
    .from('profiles')
    .select('*')
    .eq('username', username.toLowerCase())
    .maybeSingle()

  if (!data) notFound()

  return <PublicProfile profile={data as Profile} />
}

function ProfileSkeleton() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-8">
      <div className="flex gap-4">
        <div className="h-[68px] w-[68px] animate-pulse rounded-full bg-ink-850" />
        <div className="flex-1 space-y-2">
          <div className="h-6 w-1/2 animate-pulse rounded bg-ink-850" />
          <div className="h-4 w-1/3 animate-pulse rounded bg-ink-850" />
        </div>
      </div>
      <div className="mt-5 h-28 animate-pulse rounded-3xl bg-ink-850" />
    </div>
  )
}
