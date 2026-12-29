import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="max-w-xs text-center">
        <p className="text-5xl">🪑</p>
        <h1 className="mt-4 font-display text-2xl font-bold">Nothing to sit on here</h1>
        <p className="mt-2 text-sm text-chalk-dim">
          That page doesn&apos;t exist. The benches are this way.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-acid px-4 py-2.5 font-display text-sm font-semibold text-ink-950"
        >
          Open the map
        </Link>
      </div>
    </div>
  )
}
