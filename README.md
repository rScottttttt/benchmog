# BenchMog

**Every bench in the UK on one map.** Rate the view, post double-sided bench photos,
build a streak, and unlock secret benches with the best views in Britain.

BenchMog exists to turn a good view into a reason to walk somewhere new. The map is the
product; the streak is the hook; the secret benches are the payoff.

## What it does

| Feature | How it works |
| --- | --- |
| 🗺️ **The bench map** | Every `amenity=bench` in the UK, pulled live from OpenStreetMap via the Overpass API and cached in Postgres. Clustered, searchable, dark. |
| 📸 **Dual capture** | One tap shoots the rear camera (the view), then flips to the front camera (you, sitting in it) — a BeReal-style double-sided bench photo. |
| ⭐ **Ratings** | Rate a bench overall, plus its view and its comfort separately. Aggregates are maintained by database triggers. |
| 🔥 **Streaks** | Check in at a bench once a day. Check-ins are GPS-verified server-side: you must be within 150 m, so a streak can't be faked. |
| 🔓 **Secret benches** | 60 real, remote, high-up benches — Buckden Pike, the Cairngorms, Skye, Glen Coe — hidden by row-level security until your best streak earns them. |
| 📰 **Feed** | Double-sided bench photos from everyone, or just the people you follow. |
| 🏆 **Leaderboard** | Live streak, best streak, benches found, bench mogs. |

### Streak tiers

| Streak | Tier | Unlocks |
| --- | --- | --- |
| 3 days | Bench Curious | 14 secret benches |
| 7 days | Bench Regular | 14 more |
| 14 days | Bench Head | 13 more |
| 21 days | Bench Pilgrim | 10 more |
| 30 days | Bench Mogger | 6 more |
| 50 days | Bench Legend | The final 3 — including the bench on Buckden Pike, 702 m up |

## Stack

- **Next.js 16** (App Router, Cache Components, Partial Prerendering) + **TypeScript**
- **Tailwind CSS 4**
- **Supabase** — Postgres + PostGIS, Auth, Storage, Edge Functions, row-level security
- **MapLibre GL** with a custom dark style over **OpenFreeMap** vector tiles
- **OpenStreetMap** / Overpass API for bench data, **Photon** for place search

## Architecture notes

**Bench coverage is live, not a fixed import.** When you pan into an area that hasn't been
fetched, the `sync-benches` Edge Function queries Overpass for that 0.1° grid square,
upserts the benches with the service role key, and records the tile so it isn't re-fetched
for 30 days. Coverage therefore tracks OpenStreetMap itself.

**Check-ins can't be spoofed from the client.** `checkins` has an RLS policy of
`with check (false)` — nothing can insert directly. The only way in is
`check_in_to_bench()`, a `security definer` function that computes the PostGIS distance
between the submitted coordinates and the bench, rejects anything over 150 m, advances the
streak, and unlocks whatever secret benches the new streak has earned, all in one
transaction.

**Secret benches are hidden by the database, not the UI.** The `benches` select policy is:

```sql
is_secret = false
or exists (
  select 1 from profiles p
  where p.id = auth.uid() and p.longest_streak >= benches.required_streak
)
```

An unearned secret bench is invisible to every query, including a hand-crafted one against
the REST API.

## Running it

```bash
npm install
cp .env.example .env.local   # fill in your Supabase URL and anon key
npm run dev
```

Database schema lives in `supabase/migrations`. Apply it to a fresh Supabase project, then
deploy the Edge Function in `supabase/functions/sync-benches`.

To warm bench coverage for a list of UK cities and national parks:

```bash
SUPABASE_ANON_KEY=... npm run seed:coverage
```

`scripts/pick-secret-benches.mjs` and `scripts/build-secret-sql.mjs` regenerate the secret
bench selection from Overpass data — they score every bench near a UK viewpoint by
elevation and distance from the nearest town, then spread the picks across regions.

## Data, licensing and attribution

Bench locations and place names come from **OpenStreetMap**, © OpenStreetMap contributors,
licensed under the [Open Database License](https://opendatacommons.org/licenses/odbl/).
Map tiles are served by [OpenFreeMap](https://openfreemap.org); place search by
[Photon](https://photon.komoot.io). Attribution is shown on every map in the app and on the
in-app [about page](/about).

If a bench is missing or wrong, [fix it in OpenStreetMap](https://www.openstreetmap.org/fixthemap)
— BenchMog picks the change up on the next tile refresh.

## Out there, be sensible

Some secret benches are genuinely remote. Check the weather, tell someone where you're
going, carry a map that works without signal, and follow the
[Countryside Code](https://www.gov.uk/government/publications/the-countryside-code).
Take your litter home.

## Satellite view

The map has a satellite toggle. By default it uses EOX's Sentinel-2 cloudless
mosaic for 2016, which its WMTS metadata releases under CC BY 4.0 — commercial
use allowed, attribution required, and crucially no API key or account, unlike
Esri World Imagery (not licensed for a keyless public app) or Mapbox. At 10 m
per pixel it shows whether a bench sits in woodland, on a clifftop or beside a
car park, but it cannot resolve the bench itself.

For sub-metre imagery set `NEXT_PUBLIC_MAPTILER_KEY`; MapTiler's free tier
covers 100k tiles a month. The style picks it up automatically and swaps the
attribution with it.

## Marketing

Shot lists and generation prompts for three launch films — "Bro Knew a Spot", "Mog Battle"
and "The Streak" — are in [`docs/marketing-videos.md`](docs/marketing-videos.md), including
which real secret benches to shoot at.
