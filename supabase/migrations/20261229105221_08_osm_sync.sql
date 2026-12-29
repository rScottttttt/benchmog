-- Tracks which 0.1deg grid squares have been pulled from OpenStreetMap
create table if not exists public.osm_tiles (
  tile_key text primary key,          -- 'lat10_lng10' integer grid
  min_lat double precision not null,
  min_lng double precision not null,
  max_lat double precision not null,
  max_lng double precision not null,
  bench_count int not null default 0,
  synced_at timestamptz not null default now()
);

create index if not exists osm_tiles_synced_idx on public.osm_tiles (synced_at);

alter table public.osm_tiles enable row level security;
create policy "tiles_read_all" on public.osm_tiles for select using (true);

-- Bulk upsert of benches pulled from OpenStreetMap.
-- Called by the sync Edge Function, which holds the service role key.
create or replace function public.upsert_osm_benches(p_benches jsonb)
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inserted int;
begin
  with incoming as (
    select
      (e->>'osm_id')::bigint                  as osm_id,
      coalesce(e->>'osm_type', 'node')        as osm_type,
      nullif(trim(e->>'name'), '')            as name,
      (e->>'lat')::double precision           as lat,
      (e->>'lng')::double precision           as lng,
      (e->>'backrest')::boolean               as backrest,
      nullif(trim(e->>'material'), '')        as material,
      (e->>'seats')::int                      as seats
    from jsonb_array_elements(p_benches) as e
  ),
  valid as (
    select * from incoming
    where osm_id is not null
      and lat between 49.5 and 61.2
      and lng between -9.0 and 2.2
  ),
  ins as (
    insert into public.benches (osm_id, osm_type, name, lat, lng, backrest, material, seats, source, verified)
    select osm_id, osm_type, name, lat, lng, backrest, material, seats, 'osm', true
    from valid
    on conflict (osm_id) do update
      set name = coalesce(excluded.name, public.benches.name),
          backrest = coalesce(excluded.backrest, public.benches.backrest),
          material = coalesce(excluded.material, public.benches.material),
          seats = coalesce(excluded.seats, public.benches.seats)
    returning 1
  )
  select count(*)::int into v_inserted from ins;

  return v_inserted;
end;
$$;

revoke all on function public.upsert_osm_benches(jsonb) from public, anon, authenticated;

create or replace function public.mark_tile_synced(
  p_tile_key text,
  p_min_lat double precision, p_min_lng double precision,
  p_max_lat double precision, p_max_lng double precision,
  p_count int
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.osm_tiles (tile_key, min_lat, min_lng, max_lat, max_lng, bench_count, synced_at)
  values (p_tile_key, p_min_lat, p_min_lng, p_max_lat, p_max_lng, p_count, now())
  on conflict (tile_key) do update
    set bench_count = excluded.bench_count, synced_at = now();
$$;

revoke all on function public.mark_tile_synced(text, double precision, double precision, double precision, double precision, int) from public, anon, authenticated;
