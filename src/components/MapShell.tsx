'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui'

// MapLibre needs a browser: keep it out of the server bundle.
const BenchMap = dynamic(
  () => import('@/components/BenchMap').then((m) => m.BenchMap),
  {
    ssr: false,
    loading: () => (
      <div className="grid h-[calc(100dvh-5rem)] w-full place-items-center bg-ink-950">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-acid border-t-transparent" />
          <p className="mt-3 font-display text-sm text-moss">Loading the bench map…</p>
        </div>
      </div>
    ),
  }
)

const WELCOME_KEY = 'benchmog:welcomed'

export function MapShell({ focusBenchId }: { focusBenchId?: string }) {
  const [showWelcome, setShowWelcome] = useState(false)

  useEffect(() => {
    try {
      if (!localStorage.getItem(WELCOME_KEY)) setShowWelcome(true)
    } catch {
      // private browsing — just skip the intro
    }
  }, [])

  const dismiss = () => {
    setShowWelcome(false)
    try {
      localStorage.setItem(WELCOME_KEY, '1')
    } catch {}
  }

  return (
    <>
      <BenchMap focusBenchId={focusBenchId} />

      {showWelcome && (
        <div className="fixed inset-0 z-50 grid place-items-end p-3 sm:place-items-center">
          <button aria-label="Dismiss" onClick={dismiss} className="absolute inset-0 bg-ink-950/75 backdrop-blur-sm" />
          <div className="animate-slide-up relative w-full max-w-sm overflow-hidden rounded-3xl border border-ink-700 bg-ink-900 shadow-2xl sm:animate-pop-in">
            <div className="bg-gradient-to-br from-acid/15 via-transparent to-sunset/10 px-5 pb-4 pt-6">
              <p className="font-display text-xs font-bold uppercase tracking-[0.18em] text-acid">
                Welcome to BenchMog
              </p>
              <h2 className="mt-2 font-display text-2xl font-bold leading-tight text-balance">
                Every bench in Britain. The good ones are hidden.
              </h2>
            </div>
            <ul className="space-y-3 px-5 py-4 text-sm text-chalk-dim">
              <li className="flex gap-3">
                <span className="text-base">🗺️</span>
                <span>
                  <strong className="text-chalk">Find benches</strong> anywhere in the UK, pulled
                  live from OpenStreetMap.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="text-base">📸</span>
                <span>
                  <strong className="text-chalk">Mog the view</strong> — one tap fires both cameras
                  at once: the view, and you sitting in it.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="text-base">🔥</span>
                <span>
                  <strong className="text-chalk">Build a streak.</strong> Check in at a bench each
                  day to keep it alive.
                </span>
              </li>
              <li className="flex gap-3">
                <span className="text-base">🔓</span>
                <span>
                  <strong className="text-gold">Unlock secret benches</strong> — hilltop and
                  clifftop seats that only show up once your streak earns them.
                </span>
              </li>
            </ul>
            <div className="flex gap-2 border-t border-ink-800 p-4">
              <Button onClick={dismiss} className="flex-1">
                Start exploring
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
