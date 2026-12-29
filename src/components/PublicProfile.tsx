'use client'

import { useAuth } from '@/components/AuthProvider'
import { ProfileBody } from '@/components/ProfileBody'
import type { Profile } from '@/lib/types'

export function PublicProfile({ profile }: { profile: Profile }) {
  const { user } = useAuth()
  return <ProfileBody profile={profile} isOwn={user?.id === profile.id} />
}
