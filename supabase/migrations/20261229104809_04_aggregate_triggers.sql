-- Recompute bench rating aggregates
create or replace function public.refresh_bench_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  target uuid := coalesce(new.bench_id, old.bench_id);
begin
  update public.benches b
  set avg_rating = sub.avg_r,
      rating_count = sub.cnt
  from (
    select round(avg(rating)::numeric, 2) as avg_r, count(*)::int as cnt
    from public.ratings where bench_id = target
  ) sub
  where b.id = target;
  return null;
end;
$$;

drop trigger if exists ratings_aggregate_trg on public.ratings;
create trigger ratings_aggregate_trg
  after insert or update or delete on public.ratings
  for each row execute function public.refresh_bench_rating();

-- Photo counters
create or replace function public.refresh_photo_counts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT') then
    update public.benches set photo_count = photo_count + 1 where id = new.bench_id;
    update public.profiles set photos_posted = photos_posted + 1 where id = new.user_id;
  elsif (tg_op = 'DELETE') then
    update public.benches set photo_count = greatest(photo_count - 1, 0) where id = old.bench_id;
    update public.profiles set photos_posted = greatest(photos_posted - 1, 0) where id = old.user_id;
  end if;
  return null;
end;
$$;

drop trigger if exists photos_count_trg on public.bench_photos;
create trigger photos_count_trg
  after insert or delete on public.bench_photos
  for each row execute function public.refresh_photo_counts();

-- Like counters
create or replace function public.refresh_like_counts()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (tg_op = 'INSERT') then
    update public.bench_photos set like_count = like_count + 1 where id = new.photo_id;
  elsif (tg_op = 'DELETE') then
    update public.bench_photos set like_count = greatest(like_count - 1, 0) where id = old.photo_id;
  end if;
  return null;
end;
$$;

drop trigger if exists likes_count_trg on public.photo_likes;
create trigger likes_count_trg
  after insert or delete on public.photo_likes
  for each row execute function public.refresh_like_counts();
