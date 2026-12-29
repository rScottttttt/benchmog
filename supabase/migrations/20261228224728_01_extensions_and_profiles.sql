-- Extensions
create extension if not exists postgis with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ============ PROFILES ============
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text,
  avatar_url text,
  bio text,
  home_region text,
  current_streak int not null default 0,
  longest_streak int not null default 0,
  last_checkin_date date,
  total_checkins int not null default 0,
  benches_visited int not null default 0,
  photos_posted int not null default 0,
  is_private boolean not null default false,
  created_at timestamptz not null default now(),
  constraint username_format check (username ~ '^[a-z0-9_]{3,24}$')
);

alter table public.profiles enable row level security;

create policy "profiles_public_read" on public.profiles
  for select using (true);

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);

create policy "profiles_update_own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);

-- Auto-create a profile when a user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_name text;
  final_name text;
  n int := 0;
begin
  base_name := lower(regexp_replace(
    coalesce(
      new.raw_user_meta_data->>'username',
      split_part(coalesce(new.email, 'bench' || substr(new.id::text, 1, 6)), '@', 1)
    ), '[^a-z0-9_]', '', 'g'));

  if length(base_name) < 3 then
    base_name := 'bench' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;
  base_name := substr(base_name, 1, 20);
  final_name := base_name;

  while exists (select 1 from public.profiles p where p.username = final_name) loop
    n := n + 1;
    final_name := base_name || n::text;
  end loop;

  insert into public.profiles (id, username, display_name, avatar_url)
  values (
    new.id,
    final_name,
    coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', final_name),
    new.raw_user_meta_data->>'avatar_url'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
