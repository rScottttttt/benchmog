'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { AuthChangeEvent, Session, User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import type { Profile } from '@/lib/types'

type AuthState = {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  /** Streak, but zeroed if the last check-in is older than yesterday. */
  liveStreak: number
  refreshProfile: () => Promise<void>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  user: null,
  session: null,
  profile: null,
  loading: true,
  liveStreak: 0,
  refreshProfile: async () => {},
  signOut: async () => {},
})

export function useAuth() {
  return useContext(AuthContext)
}

/** A streak only counts if you checked in today or yesterday. */
export function computeLiveStreak(profile: Profile | null): number {
  if (!profile?.last_checkin_date) return 0
  const last = new Date(profile.last_checkin_date + 'T00:00:00Z').getTime()
  const today = new Date()
  const todayUtc = Date.UTC(
    today.getUTCFullYear(),
    today.getUTCMonth(),
    today.getUTCDate()
  )
  const dayGap = Math.round((todayUtc - last) / 86_400_000)
  return dayGap <= 1 ? profile.current_streak : 0
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)

  const loadProfile = useCallback(
    async (userId: string | undefined) => {
      if (!userId) {
        setProfile(null)
        return
      }
      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle()
      setProfile((data as Profile) ?? null)
    },
    [supabase]
  )

  useEffect(() => {
    let active = true

    void (async () => {
      const { data } = await supabase.auth.getSession()
      if (!active) return
      setSession(data.session)
      await loadProfile(data.session?.user.id)
      if (active) setLoading(false)
    })()

    const { data: sub } = supabase.auth.onAuthStateChange(
      async (_event: AuthChangeEvent, next: Session | null) => {
        if (!active) return
        setSession(next)
        await loadProfile(next?.user.id)
        setLoading(false)
      }
    )

    return () => {
      active = false
      sub.subscription.unsubscribe()
    }
  }, [supabase, loadProfile])

  const refreshProfile = useCallback(async () => {
    await loadProfile(session?.user.id)
  }, [loadProfile, session?.user.id])

  const signOut = useCallback(async () => {
    await supabase.auth.signOut()
    setProfile(null)
  }, [supabase])

  const value = useMemo<AuthState>(
    () => ({
      user: session?.user ?? null,
      session,
      profile,
      loading,
      liveStreak: computeLiveStreak(profile),
      refreshProfile,
      signOut,
    }),
    [session, profile, loading, refreshProfile, signOut]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
