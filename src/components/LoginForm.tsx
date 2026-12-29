'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui'

type Mode = 'signin' | 'signup' | 'magic'

export function LoginForm({ next = '/' }: { next?: string }) {
  const supabase = createClient()
  const router = useRouter()

  const [mode, setMode] = useState<Mode>('signup')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [username, setUsername] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`
      : undefined

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    setNotice(null)

    try {
      if (mode === 'magic') {
        const { error: err } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: redirectTo },
        })
        if (err) throw err
        setNotice(`We sent a sign-in link to ${email}. Open it on this device.`)
        return
      }

      if (mode === 'signin') {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) throw err
        router.push(next)
        router.refresh()
        return
      }

      // sign up
      const cleanUsername = username.trim().toLowerCase()
      if (!/^[a-z0-9_]{3,24}$/.test(cleanUsername)) {
        throw new Error('Username must be 3–24 characters: lowercase letters, numbers or underscores.')
      }

      const { data, error: err } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { username: cleanUsername, display_name: cleanUsername },
        },
      })
      if (err) throw err

      if (data.session) {
        router.push(next)
        router.refresh()
      } else {
        setNotice(
          `Almost there — confirm your email (${email}) to finish setting up @${cleanUsername}.`
        )
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-6rem)] max-w-sm flex-col justify-center px-5">
      <div className="mb-7">
        <Link href="/" className="font-display text-xs font-bold uppercase tracking-[0.2em] text-acid">
          BenchMog
        </Link>
        <h1 className="mt-2 font-display text-3xl font-bold leading-tight text-balance">
          {mode === 'signup' ? 'Start your bench streak' : 'Welcome back'}
        </h1>
        <p className="mt-2 text-sm text-chalk-dim">
          {mode === 'signup'
            ? 'Check in at a bench a day. Unlock the secret ones.'
            : 'Pick up where your streak left off.'}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && (
          <label className="block">
            <span className="text-xs font-medium text-moss">Username</span>
            <div className="mt-1 flex items-center rounded-xl border border-ink-700 bg-ink-900 px-3 focus-within:border-acid/50">
              <span className="text-sm text-moss">@</span>
              <input
                value={username}
                onChange={(e) => setUsername(e.target.value.toLowerCase())}
                required
                autoComplete="username"
                placeholder="benchgoblin"
                className="w-full bg-transparent px-1 py-2.5 text-sm text-chalk outline-none placeholder:text-moss"
              />
            </div>
          </label>
        )}

        <label className="block">
          <span className="text-xs font-medium text-moss">Email</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
            placeholder="you@example.com"
            className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-900 px-3 py-2.5 text-sm text-chalk outline-none placeholder:text-moss focus:border-acid/50"
          />
        </label>

        {mode !== 'magic' && (
          <label className="block">
            <span className="text-xs font-medium text-moss">Password</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder="At least 8 characters"
              className="mt-1 w-full rounded-xl border border-ink-700 bg-ink-900 px-3 py-2.5 text-sm text-chalk outline-none placeholder:text-moss focus:border-acid/50"
            />
          </label>
        )}

        {error && (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
            {error}
          </p>
        )}
        {notice && (
          <p className="rounded-xl border border-acid/30 bg-acid/10 px-3 py-2 text-xs text-acid">
            {notice}
          </p>
        )}

        <Button type="submit" disabled={busy} className="w-full">
          {busy ? (
            <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink-950/40 border-t-ink-950" />
          ) : mode === 'signup' ? (
            'Create account'
          ) : mode === 'signin' ? (
            'Sign in'
          ) : (
            'Email me a link'
          )}
        </Button>
      </form>

      <div className="mt-5 space-y-2 text-center text-xs">
        {mode !== 'signup' && (
          <button onClick={() => { setMode('signup'); setError(null); setNotice(null) }} className="block w-full text-moss transition hover:text-chalk">
            New here? <span className="font-semibold text-acid">Create an account</span>
          </button>
        )}
        {mode !== 'signin' && (
          <button onClick={() => { setMode('signin'); setError(null); setNotice(null) }} className="block w-full text-moss transition hover:text-chalk">
            Already have one? <span className="font-semibold text-acid">Sign in</span>
          </button>
        )}
        {mode !== 'magic' && (
          <button onClick={() => { setMode('magic'); setError(null); setNotice(null) }} className="block w-full text-moss transition hover:text-chalk">
            Or get a <span className="font-semibold text-acid">one-time email link</span>
          </button>
        )}
      </div>

      <p className="mt-8 text-center text-[11px] leading-relaxed text-ink-500">
        By joining you agree to keep it friendly and take your litter home. See the{' '}
        <Link href="/about" className="underline hover:text-moss">
          about &amp; privacy page
        </Link>
        .
      </p>
    </div>
  )
}
