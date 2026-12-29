'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useAuth } from '@/components/AuthProvider'

const TABS = [
  { href: '/', label: 'Map', icon: MapIcon },
  { href: '/feed', label: 'Feed', icon: FeedIcon },
  { href: '/capture', label: 'Mog', icon: CameraIcon, primary: true },
  { href: '/secrets', label: 'Secrets', icon: LockIcon },
  { href: '/me', label: 'You', icon: PersonIcon },
] as const

export function BottomNav() {
  const pathname = usePathname()
  const { liveStreak } = useAuth()

  // The camera view owns the whole screen
  if (pathname === '/capture') return null

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-700/80 bg-ink-900/90 backdrop-blur-xl pb-safe"
    >
      <ul className="mx-auto flex max-w-lg items-end justify-around px-2 pt-1.5">
        {TABS.map(({ href, label, icon: Icon, ...rest }) => {
          const primary = 'primary' in rest && rest.primary
          const active =
            href === '/' ? pathname === '/' : pathname.startsWith(href)

          if (primary) {
            return (
              <li key={href} className="flex-1">
                <Link
                  href={href}
                  className="mx-auto -mt-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-acid text-ink-950 shadow-lg shadow-acid/25 transition active:scale-95"
                  aria-label="Capture a bench moment"
                >
                  <Icon className="h-7 w-7" />
                </Link>
              </li>
            )
          }

          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`tap-target relative flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-medium transition ${
                  active ? 'text-acid' : 'text-moss hover:text-chalk-dim'
                }`}
              >
                <Icon className="h-5 w-5" />
                {label}
                {href === '/me' && liveStreak > 0 && (
                  <span className="absolute right-1/2 top-0 translate-x-4 rounded-full bg-sunset px-1 text-[9px] font-bold leading-4 text-ink-950">
                    {liveStreak}
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

function MapIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="m9 4-6 2.4v13.2L9 17.2l6 2.4 6-2.4V4l-6 2.4z" />
      <path d="M9 4v13.2M15 6.4v13.2" />
    </svg>
  )
}

function FeedIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="4" width="18" height="16" rx="3" />
      <path d="m3 15 4.5-4a2 2 0 0 1 2.7 0l3.3 3M14 13.5l1.6-1.4a2 2 0 0 1 2.7.1L21 15" />
      <circle cx="15.5" cy="8.5" r="1.4" />
    </svg>
  )
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7h3l1.6-2h6.8L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.6" />
    </svg>
  )
}

function LockIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="4.5" y="10" width="15" height="10" rx="2.5" />
      <path d="M8 10V7.5a4 4 0 0 1 8 0V10" />
      <circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

function PersonIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="8.5" r="3.6" />
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0" />
    </svg>
  )
}
