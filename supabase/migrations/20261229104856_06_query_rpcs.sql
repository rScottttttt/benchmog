-- Benches inside a map viewport (respects secret-bench RLS via invoker rights)
create or replace function public.benches_in_bbox(
  min_lat double precision,
  min_lng double precision,
  max_lat double precision,
  max_lng double precision,
  max_rows int default 3000
)
returns table (
  id uuid, name text, lat double precision, lng double precision,
  avg_rating numeric, rating_count int, photo_count int, checkin_count int,
  is_secret boolean, required_streak int, secret_title text,
  view_score int, region text
)
language sql stable security invoker set search_path = ''
as $$
  select b.id, b.name, b.lat, b.lng,
         b.avg_rating, b.rating_count, b.photo_count, b.checkin_count,
         b.is_secret, b.required_streak, b.secret_title,
         b.view_score, b.region
  from public.benches b
  where b.lat between min_lat and max_lat
    and b.lng between min_lng and max_lng
  order by (b.photo_count + b.checkin_count) desc, b.view_score desc
  limit least(max_rows, 5000);
$$;

grant execute on function public.benches_in_bbox(double precision, double precision, double precision, double precision, int) to anon, authenticated;

-- Benches near a point, ordered by distance
create or replace function public.benches_nearby(
  p_lat double precision,
  p_lng double precision,
  radius_m int default 2000,
  max_rows int default 50
)
returns table (
  id uuid, name text, lat double precision, lng double precision,
  distance_m int, avg_rating numeric, rating_count int, photo_count int,
  is_secret boolean, secret_title text, view_score int, region text
)
language sql stable security invoker set search_path = ''
as $$
  select b.id, b.name, b.lat, b.lng,
         round(extensions.st_distance(b.geom, extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography))::int as distance_m,
         b.avg_rating, b.rating_count, b.photo_count,
         b.is_secret, b.secret_title, b.view_score, b.region
  from public.benches b
  where extensions.st_dwithin(
    b.geom,
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography,
    radius_m
  )
  order by distance_m asc
  limit least(max_rows, 200);
$$;

grant execute on function public.benches_nearby(double precision, double precision, int, int) to anon, authenticated;

-- What secret benches exist, and how close the viewer is to earning them.
-- Titles stay hidden until unlocked; the teaser shows the region and the streak needed.
create or replace function public.secret_bench_progress()
returns table (
  id uuid,
  required_streak int,
  region text,
  view_score int,
  unlocked boolean,
  secret_title text,
  secret_blurb text,
  name text,
  lat double precision,
  lng double precision,
  avg_rating numeric,
  photo_count int
)
language sql stable security definer set search_path = ''
as $$
  with me as (
    select coalesce(public.live_streak(p.last_checkin_date, p.current_streak), 0) as cur,
           coalesce(p.longest_streak, 0) as best
    from public.profiles p where p.id = auth.uid()
    union all
    select 0, 0 where auth.uid() is null
    limit 1
  )
  select b.id,
         b.required_streak,
         b.region,
         b.view_score,
         (b.required_streak <= me.best) as unlocked,
         case when b.required_streak <= me.best then b.secret_title else null end,
         case when b.required_streak <= me.best then b.secret_blurb else null end,
         case when b.required_streak <= me.best then b.name else null end,
         case when b.required_streak <= me.best then b.lat else null end,
         case when b.required_streak <= me.best then b.lng else null end,
         case when b.required_streak <= me.best then b.avg_rating else null end,
         case when b.required_streak <= me.best then b.photo_count else 0 end
  from public.benches b cross join me
  where b.is_secret = true
  order by b.required_streak asc, b.view_score desc;
$$;

grant execute on function public.secret_bench_progress() to anon, authenticated;

-- Leaderboard
create or replace view public.leaderboard
with (security_invoker = true) as
select p.id, p.username, p.display_name, p.avatar_url,
       public.live_streak(p.last_checkin_date, p.current_streak) as current_streak,
       p.longest_streak, p.total_checkins, p.benches_visited, p.photos_posted,
       p.home_region
from public.profiles p
where p.is_private = false;

grant select on public.leaderboard to anon, authenticated;
