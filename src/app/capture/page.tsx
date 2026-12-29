import { Suspense } from 'react'
import { CaptureFlow } from '@/components/capture/CaptureFlow'

export const metadata = {
  title: 'Mog a bench',
  description: 'Fire both cameras at once: the view, and you sitting in it.',
}

export default function CapturePage({
  searchParams,
}: {
  searchParams: Promise<{ bench?: string }>
}) {
  return (
    <Suspense fallback={<CaptureSkeleton />}>
      <CaptureLoader searchParams={searchParams} />
    </Suspense>
  )
}

async function CaptureLoader({
  searchParams,
}: {
  searchParams: Promise<{ bench?: string }>
}) {
  const { bench } = await searchParams
  return <CaptureFlow presetBenchId={bench} />
}

function CaptureSkeleton() {
  return (
    <div className="mx-auto max-w-lg px-4 pt-6">
      <div className="h-8 w-40 animate-pulse rounded-lg bg-ink-850" />
      <div className="mt-2 h-4 w-64 animate-pulse rounded bg-ink-850" />
      <div className="mt-8 space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-ink-850" />
        ))}
      </div>
    </div>
  )
}
