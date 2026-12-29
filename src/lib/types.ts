// Domain types for BenchMog. Mirrors the Supabase schema in supabase/migrations.

export type Profile = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  bio: string | null
  home_region: string | null
  current_streak: number
  longest_streak: number
  last_checkin_date: string | null
  total_checkins: number
  benches_visited: number
  photos_posted: number
  is_private: boolean
  created_at: string
}

export type Bench = {
  id: string
  osm_id: number | null
  osm_type: string | null
  name: string | null
  description: string | null
  lat: number
  lng: number
  elevation_m: number | null
  region: string | null
  county: string | null
  nearest_place: string | null
  backrest: boolean | null
  material: string | null
  seats: number | null
  is_secret: boolean
  required_streak: number
  view_score: number
  remoteness_score: number
  secret_title: string | null
  secret_blurb: string | null
  avg_rating: number | null
  rating_count: number
  checkin_count: number
  photo_count: number
  source: string
  added_by: string | null
  verified: boolean
  created_at: string
}

/** Shape returned by the benches_in_bbox RPC — the map's marker payload. */
export type MapBench = {
  id: string
  name: string | null
  lat: number
  lng: number
  avg_rating: number | null
  rating_count: number
  photo_count: number
  checkin_count: number
  is_secret: boolean
  required_streak: number
  secret_title: string | null
  view_score: number
  region: string | null
}

/** Shape returned by the benches_nearby RPC. */
export type NearbyBench = {
  id: string
  name: string | null
  lat: number
  lng: number
  distance_m: number
  avg_rating: number | null
  rating_count: number
  photo_count: number
  is_secret: boolean
  secret_title: string | null
  view_score: number
  region: string | null
}

export type BenchPhoto = {
  id: string
  bench_id: string
  user_id: string
  back_url: string
  front_url: string | null
  caption: string | null
  captured_lat: number | null
  captured_lng: number | null
  captured_at: string | null
  is_dual: boolean
  like_count: number
  created_at: string
}

export type FeedPhoto = BenchPhoto & {
  username: string
  display_name: string | null
  avatar_url: string | null
  bench_name: string | null
  lat: number
  lng: number
  region: string | null
  avg_rating: number | null
  is_secret: boolean
  secret_title: string | null
}

export type Rating = {
  id: string
  bench_id: string
  user_id: string
  rating: number
  view_rating: number | null
  comfort_rating: number | null
  comment: string | null
  created_at: string
}

export type RatingWithAuthor = Rating & {
  profiles: Pick<Profile, 'username' | 'display_name' | 'avatar_url'> | null
}

export type LeaderboardRow = {
  id: string
  username: string
  display_name: string | null
  avatar_url: string | null
  current_streak: number
  longest_streak: number
  total_checkins: number
  benches_visited: number
  photos_posted: number
  home_region: string | null
}

/** Row from secret_bench_progress — fields are null until the streak unlocks them. */
export type SecretProgress = {
  id: string
  required_streak: number
  region: string | null
  view_score: number
  unlocked: boolean
  secret_title: string | null
  secret_blurb: string | null
  name: string | null
  lat: number | null
  lng: number | null
  avg_rating: number | null
  photo_count: number
}

export type CheckInResult =
  | {
      ok: true
      checkin_id: string
      distance_m: number
      current_streak: number
      longest_streak: number
      first_visit: boolean
      streak_continued: boolean
      newly_unlocked: Array<{
        id: string
        secret_title: string | null
        secret_blurb: string | null
        name: string | null
        lat: number
        lng: number
        required_streak: number
        region: string | null
      }>
    }
  | {
      ok: false
      reason: 'too_far' | 'already_today'
      distance_m: number
      required_m?: number
      current_streak?: number
    }

/** The streak tiers that gate secret benches. */
export const STREAK_TIERS = [3, 7, 14, 21, 30, 50] as const

export const TIER_LABELS: Record<number, string> = {
  3: 'Bench Curious',
  7: 'Bench Regular',
  14: 'Bench Head',
  21: 'Bench Pilgrim',
  30: 'Bench Mogger',
  50: 'Bench Legend',
}

export function tierForStreak(streak: number): string {
  if (streak >= 50) return TIER_LABELS[50]
  if (streak >= 30) return TIER_LABELS[30]
  if (streak >= 21) return TIER_LABELS[21]
  if (streak >= 14) return TIER_LABELS[14]
  if (streak >= 7) return TIER_LABELS[7]
  if (streak >= 3) return TIER_LABELS[3]
  return 'Bench Rookie'
}

export function nextTier(streak: number): number | null {
  return STREAK_TIERS.find((t) => t > streak) ?? null
}
