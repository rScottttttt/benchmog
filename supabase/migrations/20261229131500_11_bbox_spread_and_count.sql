-- Wide viewports hold far more benches than PostgREST will return (it caps a
-- response at 1000 rows). Taking the "top" 1000 by popularity meant every tie
-- broke the same way and the whole country's worth of markers landed in one
-- cluster over London, which looks like a bug and misrepresents the data.
--
-- Thin wide viewports to roughly one bench per grid cell so the map shows an
-- even spread, and leave close-up viewports returning everything.
create or replace function public.benches_in_bbox(
  min_lat double precision,
  min_lng double precision,
  max_lat double precision,
  max_lng double precision,
  max_rows int default 1000
)
returns table (
  id uuid, name text, lat double precision, lng double precision,
  avg_rating numeric, rating_count int, photo_count int, checkin_count int,
  is_secret boolean, required_streak int, secret_title text,
  view_score int, region text
)
language plpgsql stable security invoker set search_path = ''
as $$
declare
  v_span double precision := greatest(max_lat - min_lat, max_lng - min_lng);
  v_cells int := 64;              -- grid resolution across the longer axis
  v_lat_step double precision;
  v_lng_step double precision;
begin
  -- Roughly a county or wider: thin to one bench per cell.
  if v_span > 1.2 then
    v_lat_step := greatest((max_lat - min_lat) / v_cells, 0.0001);
    v_lng_step := greatest((max_lng - min_lng) / v_cells, 0.0001);

    return query
      select distinct on (floor(b.lat / v_lat_step), floor(b.lng / v_lng_step))
             b.id, b.name, b.lat, b.lng,
             b.avg_rating, b.rating_count, b.photo_count, b.checkin_count,
             b.is_secret, b.required_streak, b.secret_title,
             b.view_score, b.region
      from public.benches b
      where b.lat between min_lat and max_lat
        and b.lng between min_lng and max_lng
      -- within a cell prefer the bench people actually care about
      order by floor(b.lat / v_lat_step), floor(b.lng / v_lng_step),
               (b.photo_count + b.checkin_count) desc, b.view_score desc
      limit least(max_rows, 2000);
  else
    return query
      select b.id, b.name, b.lat, b.lng,
             b.avg_rating, b.rating_count, b.photo_count, b.checkin_count,
             b.is_secret, b.required_streak, b.secret_title,
             b.view_score, b.region
      from public.benches b
      where b.lat between min_lat and max_lat
        and b.lng between min_lng and max_lng
      order by (b.photo_count + b.checkin_count) desc, b.view_score desc
      limit least(max_rows, 2000);
  end if;
end;
$$;

grant execute on function public.benches_in_bbox(double precision, double precision, double precision, double precision, int) to anon, authenticated;

-- The marker count alone understates the map once a viewport is thinned, so
-- report the real number of benches in view.
create or replace function public.benches_in_bbox_count(
  min_lat double precision,
  min_lng double precision,
  max_lat double precision,
  max_lng double precision
)
returns int
language sql stable security invoker set search_path = ''
as $$
  select count(*)::int
  from public.benches b
  where b.lat between min_lat and max_lat
    and b.lng between min_lng and max_lng;
$$;

grant execute on function public.benches_in_bbox_count(double precision, double precision, double precision, double precision) to anon, authenticated;
