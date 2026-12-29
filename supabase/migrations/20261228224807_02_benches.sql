-- ============ BENCHES ============
create table if not exists public.benches (
  id uuid primary key default gen_random_uuid(),
  osm_id bigint unique,
  osm_type text,
  name text,
  description text,
  lat double precision not null,
  lng double precision not null,
  geom extensions.geography(Point, 4326),
  elevation_m int,
  region text,
  county text,
  nearest_place text,
  backrest boolean,
  material text,
  seats int,
  -- discovery / gamification
  is_secret boolean not null default false,
  required_streak int not null default 0,
  view_score int not null default 0,          -- 0-100 heuristic "how good is the view"
  remoteness_score int not null default 0,    -- 0-100 how far from roads/towns
  secret_title text,                          -- e.g. "The Watcher of Striding Edge"
  secret_blurb text,
  -- aggregates (maintained by triggers)
  avg_rating numeric(3,2),
  rating_count int not null default 0,
  checkin_count int not null default 0,
  photo_count int not null default 0,
  -- provenance
  source text not null default 'osm',         -- 'osm' | 'user'
  added_by uuid references public.profiles(id) on delete set null,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint lat_range check (lat between 49.5 and 61.2),
  constraint lng_range check (lng between -9.0 and 2.2)
);

create index if not exists benches_geom_idx on public.benches using gist (geom);
create index if not exists benches_secret_idx on public.benches (is_secret, required_streak);
create index if not exists benches_view_score_idx on public.benches (view_score desc);
create index if not exists benches_rating_idx on public.benches (avg_rating desc nulls last);
create index if not exists benches_name_trgm on public.benches using gin (name extensions.gin_trgm_ops);
create index if not exists benches_region_idx on public.benches (region);

-- keep geom in sync with lat/lng
create or replace function public.benches_sync_geom()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.geom := extensions.st_setsrid(extensions.st_makepoint(new.lng, new.lat), 4326)::extensions.geography;
  return new;
end;
$$;

drop trigger if exists benches_geom_trg on public.benches;
create trigger benches_geom_trg
  before insert or update of lat, lng on public.benches
  for each row execute function public.benches_sync_geom();

alter table public.benches enable row level security;

-- Secret benches are hidden until the viewer's best streak earns them
create policy "benches_read_unlocked" on public.benches
  for select using (
    is_secret = false
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.longest_streak >= public.benches.required_streak
    )
  );

create policy "benches_insert_authenticated" on public.benches
  for insert to authenticated
  with check (
    (select auth.uid()) = added_by
    and source = 'user'
    and is_secret = false
  );

create policy "benches_update_own_unverified" on public.benches
  for update to authenticated
  using ((select auth.uid()) = added_by and verified = false)
  with check ((select auth.uid()) = added_by and source = 'user' and is_secret = false);
