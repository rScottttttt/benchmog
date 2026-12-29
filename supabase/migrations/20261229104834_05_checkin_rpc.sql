-- GPS-verified check-in. Enforces proximity, advances the daily streak,
-- and unlocks any secret benches the new streak earns.
create or replace function public.check_in_to_bench(
  p_bench_id uuid,
  p_lat double precision,
  p_lng double precision,
  p_photo_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_bench public.benches%rowtype;
  v_dist int;
  v_max_dist int := 150;             -- metres you must be within
  v_today date := (now() at time zone 'utc')::date;
  v_prof public.profiles%rowtype;
  v_new_streak int;
  v_new_longest int;
  v_first_visit boolean;
  v_newly_unlocked jsonb;
  v_checkin_id uuid;
begin
  if v_user is null then
    raise exception 'You must be signed in to check in' using errcode = '42501';
  end if;

  select * into v_bench from public.benches where id = p_bench_id;
  if not found then
    raise exception 'Bench not found' using errcode = 'P0002';
  end if;

  -- distance between the phone and the bench
  v_dist := round(extensions.st_distance(
    v_bench.geom,
    extensions.st_setsrid(extensions.st_makepoint(p_lng, p_lat), 4326)::extensions.geography
  ))::int;

  if v_dist > v_max_dist then
    return jsonb_build_object(
      'ok', false,
      'reason', 'too_far',
      'distance_m', v_dist,
      'required_m', v_max_dist
    );
  end if;

  select * into v_prof from public.profiles where id = v_user for update;
  if not found then
    raise exception 'Profile missing' using errcode = 'P0002';
  end if;

  -- one check-in per bench per day
  if exists (
    select 1 from public.checkins c
    where c.user_id = v_user and c.bench_id = p_bench_id
      and (c.created_at at time zone 'utc')::date = v_today
  ) then
    return jsonb_build_object(
      'ok', false,
      'reason', 'already_today',
      'distance_m', v_dist,
      'current_streak', v_prof.current_streak
    );
  end if;

  -- streak maths
  if v_prof.last_checkin_date = v_today then
    v_new_streak := v_prof.current_streak;                 -- already counted today
  elsif v_prof.last_checkin_date = v_today - 1 then
    v_new_streak := v_prof.current_streak + 1;             -- consecutive day
  else
    v_new_streak := 1;                                     -- streak reset / first ever
  end if;

  v_new_longest := greatest(v_prof.longest_streak, v_new_streak);

  v_first_visit := not exists (
    select 1 from public.checkins c where c.user_id = v_user and c.bench_id = p_bench_id
  );

  insert into public.checkins (bench_id, user_id, lat, lng, distance_m, photo_id, streak_after)
  values (p_bench_id, v_user, p_lat, p_lng, v_dist, p_photo_id, v_new_streak)
  returning id into v_checkin_id;

  update public.profiles
  set current_streak = v_new_streak,
      longest_streak = v_new_longest,
      last_checkin_date = v_today,
      total_checkins = total_checkins + 1,
      benches_visited = benches_visited + (case when v_first_visit then 1 else 0 end)
  where id = v_user;

  update public.benches set checkin_count = checkin_count + 1 where id = p_bench_id;

  -- unlock any secret benches this streak now earns
  with newly as (
    insert into public.unlocks (user_id, bench_id)
    select v_user, b.id
    from public.benches b
    where b.is_secret = true
      and b.required_streak <= v_new_longest
      and not exists (
        select 1 from public.unlocks u where u.user_id = v_user and u.bench_id = b.id
      )
    returning bench_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id,
    'secret_title', b.secret_title,
    'secret_blurb', b.secret_blurb,
    'name', b.name,
    'lat', b.lat,
    'lng', b.lng,
    'required_streak', b.required_streak,
    'region', b.region
  )), '[]'::jsonb)
  into v_newly_unlocked
  from newly n join public.benches b on b.id = n.bench_id;

  return jsonb_build_object(
    'ok', true,
    'checkin_id', v_checkin_id,
    'distance_m', v_dist,
    'current_streak', v_new_streak,
    'longest_streak', v_new_longest,
    'first_visit', v_first_visit,
    'streak_continued', v_prof.last_checkin_date = v_today - 1,
    'newly_unlocked', v_newly_unlocked
  );
end;
$$;

revoke all on function public.check_in_to_bench(uuid, double precision, double precision, uuid) from public;
grant execute on function public.check_in_to_bench(uuid, double precision, double precision, uuid) to authenticated;

-- Streaks go stale if you miss a day: read the live value rather than the stored one
create or replace function public.live_streak(p_last date, p_streak int)
returns int language sql immutable set search_path = '' as $$
  select case
    when p_last is null then 0
    when p_last >= (now() at time zone 'utc')::date - 1 then p_streak
    else 0
  end;
$$;
