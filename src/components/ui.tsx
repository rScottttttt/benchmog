import Link from 'next/link'

export function Stars({
  value,
  size = 14,
  className = '',
}: {
  value: number | null
  size?: number
  className?: string
}) {
  const v = value ?? 0
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`} aria-label={value ? `${v.toFixed(1)} out of 5` : 'Not rated yet'}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, v - i + 1))
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 20 20" aria-hidden>
            <defs>
              <linearGradient id={`star-${i}-${Math.round(fill * 100)}`}>
                <stop offset={`${fill * 100}%`} stopColor="#ffd166" />
                <stop offset={`${fill * 100}%`} stopColor="#2b352d" />
              </linearGradient>
            </defs>
            <path
              d="M10 1.6l2.6 5.3 5.8.85-4.2 4.1 1 5.78L10 14.9l-5.2 2.73 1-5.78-4.2-4.1 5.8-.85z"
              fill={`url(#star-${i}-${Math.round(fill * 100)})`}
            />
          </svg>
        )
      })}
    </span>
  )
}

export function Avatar({
  url,
  name,
  size = 36,
}: {
  url?: string | null
  name?: string | null
  size?: number
}) {
  const initial = (name ?? '?').charAt(0).toUpperCase()
  if (url) {
    return (
      // Avatars come from Supabase Storage already sized; the optimizer adds nothing.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full border border-ink-700 object-cover"
        style={{ width: size, height: size }}
      />
    )
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-full border border-ink-700 bg-ink-800 font-display font-semibold text-acid"
      style={{ width: size, height: size, fontSize: size * 0.42 }}
    >
      {initial}
    </span>
  )
}

export function Chip({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: React.ReactNode
  tone?: 'neutral' | 'acid' | 'gold' | 'sunset' | 'violet'
  className?: string
}) {
  const tones = {
    neutral: 'border-ink-600 bg-ink-800 text-chalk-dim',
    acid: 'border-acid/35 bg-acid/10 text-acid',
    gold: 'border-gold/40 bg-gold/10 text-gold',
    sunset: 'border-sunset/35 bg-sunset/10 text-sunset',
    violet: 'border-violet/35 bg-violet/10 text-violet',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

export function StreakFlame({ count, size = 'md' }: { count: number; size?: 'sm' | 'md' | 'lg' }) {
  const dims = { sm: 'text-xs gap-1', md: 'text-sm gap-1.5', lg: 'text-lg gap-2' }[size]
  const icon = { sm: 'h-3.5 w-3.5', md: 'h-4 w-4', lg: 'h-6 w-6' }[size]
  const dim = count === 0
  return (
    <span
      className={`inline-flex items-center font-display font-bold ${dims} ${dim ? 'text-moss' : 'text-sunset'}`}
      title={dim ? 'No active streak' : `${count} day bench streak`}
    >
      <svg viewBox="0 0 24 24" className={icon} fill="currentColor" aria-hidden>
        <path d="M13.4 2c.3 2.6-.7 4.3-2.3 5.9C9.3 9.6 7 11.3 7 14.6A5.9 5.9 0 0 0 13 20.5c3.4 0 6-2.4 6-5.9 0-2.2-1-4-2.2-5.4.2 1.3-.2 2.3-1 2.9.3-3.6-1-6.9-2.4-10.1Z" />
      </svg>
      {count}
    </span>
  )
}

export function Button({
  children,
  variant = 'primary',
  className = '',
  href,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'ghost' | 'gold' | 'danger'
  href?: string
}) {
  const variants = {
    primary: 'bg-acid text-ink-950 hover:bg-acid-dark',
    gold: 'bg-gold text-ink-950 hover:brightness-95',
    ghost: 'border border-ink-600 bg-ink-800 text-chalk hover:bg-ink-700',
    danger: 'border border-danger/40 bg-danger/10 text-danger hover:bg-danger/20',
  }
  const cls = `tap-target inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 font-display text-sm font-semibold transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100 ${variants[variant]} ${className}`

  if (href) {
    return (
      <Link href={href} className={cls}>
        {children}
      </Link>
    )
  }
  return (
    <button className={cls} {...props}>
      {children}
    </button>
  )
}

export function metresAway(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`
  return `${(m / 1000).toFixed(m < 10000 ? 1 : 0)} km`
}

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d ago`
  const weeks = Math.floor(days / 7)
  if (weeks < 5) return `${weeks}w ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

export function benchLabel(name: string | null, region: string | null): string {
  if (name) return name
  if (region) return `Bench in ${region}`
  return 'Unnamed bench'
}
