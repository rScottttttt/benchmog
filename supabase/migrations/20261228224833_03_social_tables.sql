-- ============ PHOTOS (BeReal-style dual capture) ============
create table if not exists public.bench_photos (
  id uuid primary key default gen_random_uuid(),
  bench_id uuid not null references public.benches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  back_url text not null,            -- the view (rear camera)
  front_url text,                    -- the sitter (front camera)
  caption text,
  captured_lat double precision,
  captured_lng double precision,
  captured_at timestamptz,
  is_dual boolean not null default false,
  like_count int not null default 0,
  created_at timestamptz not null default now(),
  constraint caption_len check (caption is null or length(caption) <= 280)
);

create index if not exists bench_photos_bench_idx on public.bench_photos (bench_id, created_at desc);
create index if not exists bench_photos_user_idx on public.bench_photos (user_id, created_at desc);
create index if not exists bench_photos_feed_idx on public.bench_photos (created_at desc);

alter table public.bench_photos enable row level security;

create policy "photos_read_all" on public.bench_photos for select using (true);
create policy "photos_insert_own" on public.bench_photos for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "photos_update_own" on public.bench_photos for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "photos_delete_own" on public.bench_photos for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============ RATINGS ============
create table if not exists public.ratings (
  id uuid primary key default gen_random_uuid(),
  bench_id uuid not null references public.benches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  view_rating int check (view_rating between 1 and 5),
  comfort_rating int check (comfort_rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  unique (bench_id, user_id),
  constraint comment_len check (comment is null or length(comment) <= 500)
);

create index if not exists ratings_bench_idx on public.ratings (bench_id, created_at desc);

alter table public.ratings enable row level security;
create policy "ratings_read_all" on public.ratings for select using (true);
create policy "ratings_insert_own" on public.ratings for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "ratings_update_own" on public.ratings for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "ratings_delete_own" on public.ratings for delete to authenticated
  using ((select auth.uid()) = user_id);

-- ============ CHECK-INS ============
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  bench_id uuid not null references public.benches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  lat double precision not null,
  lng double precision not null,
  distance_m int not null,
  photo_id uuid references public.bench_photos(id) on delete set null,
  streak_after int,
  created_at timestamptz not null default now()
);

create index if not exists checkins_user_idx on public.checkins (user_id, created_at desc);
create index if not exists checkins_bench_idx on public.checkins (bench_id, created_at desc);

alter table public.checkins enable row level security;
create policy "checkins_read_all" on public.checkins for select using (true);
-- inserts happen only through the verified RPC (security definer)
create policy "checkins_no_direct_insert" on public.checkins for insert to authenticated
  with check (false);

-- ============ SECRET BENCH UNLOCKS ============
create table if not exists public.unlocks (
  user_id uuid not null references public.profiles(id) on delete cascade,
  bench_id uuid not null references public.benches(id) on delete cascade,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, bench_id)
);

alter table public.unlocks enable row level security;
create policy "unlocks_read_own" on public.unlocks for select
  using ((select auth.uid()) = user_id);

-- ============ FOLLOWS ============
create table if not exists public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint no_self_follow check (follower_id <> following_id)
);

alter table public.follows enable row level security;
create policy "follows_read_all" on public.follows for select using (true);
create policy "follows_insert_own" on public.follows for insert to authenticated
  with check ((select auth.uid()) = follower_id);
create policy "follows_delete_own" on public.follows for delete to authenticated
  using ((select auth.uid()) = follower_id);

-- ============ PHOTO LIKES ============
create table if not exists public.photo_likes (
  photo_id uuid not null references public.bench_photos(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (photo_id, user_id)
);

alter table public.photo_likes enable row level security;
create policy "likes_read_all" on public.photo_likes for select using (true);
create policy "likes_insert_own" on public.photo_likes for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "likes_delete_own" on public.photo_likes for delete to authenticated
  using ((select auth.uid()) = user_id);
