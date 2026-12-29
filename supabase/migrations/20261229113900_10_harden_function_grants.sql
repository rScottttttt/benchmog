-- Trigger functions have no business being callable over the REST API.
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.refresh_bench_rating() from public, anon, authenticated;
revoke all on function public.refresh_photo_counts() from public, anon, authenticated;
revoke all on function public.refresh_like_counts() from public, anon, authenticated;
revoke all on function public.benches_sync_geom() from public, anon, authenticated;

-- Checking in requires a session; anonymous callers must not reach it.
revoke all on function public.check_in_to_bench(uuid, double precision, double precision, uuid)
  from public, anon;
grant execute on function public.check_in_to_bench(uuid, double precision, double precision, uuid)
  to authenticated;

-- secret_bench_progress stays open: for a signed-out visitor it returns only the
-- teaser columns (region, required streak, view score) with every title,
-- coordinate and name withheld, which is what the signed-out secrets page shows.
grant execute on function public.secret_bench_progress() to anon, authenticated;

-- live_streak is a pure helper over values the caller already has.
grant execute on function public.live_streak(date, int) to anon, authenticated;
