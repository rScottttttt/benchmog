import Link from 'next/link'

export const metadata = {
  title: 'About, data & privacy',
  description:
    'How BenchMog works, where the bench data comes from, and what it does with your photos and location.',
}

export default function AboutPage() {
  return (
    <div className="mx-auto max-w-lg px-5 pb-16 pt-safe">
      <header className="pt-5">
        <Link href="/" className="text-xs font-medium text-moss transition hover:text-chalk">
          ← Map
        </Link>
        <h1 className="mt-3 font-display text-3xl font-bold">About BenchMog</h1>
        <p className="mt-2 text-sm leading-relaxed text-chalk-dim">
          A map of every bench in the UK, built so that a good view becomes a reason to
          walk somewhere new.
        </p>
      </header>

      <Section title="How it works">
        <ol className="list-decimal space-y-2 pl-5">
          <li>Find a bench on the map, or let BenchMog find the ones near you.</li>
          <li>
            Sit down and hit the shutter. One tap captures the view from the rear camera,
            then flips to the front camera for you — a double-sided bench photo.
          </li>
          <li>
            Check in. You have to actually be within 150&nbsp;m, verified against your
            phone&apos;s GPS, so streaks mean something.
          </li>
          <li>
            Check in on consecutive days to build a <strong className="text-sunset">streak</strong>.
          </li>
          <li>
            Streaks unlock <strong className="text-gold">secret benches</strong> — remote,
            high-up seats with the best views in Britain, hidden from the map until you earn
            them.
          </li>
        </ol>
      </Section>

      <Section title="Where the benches come from">
        <p>
          Bench locations come from{' '}
          <a href="https://www.openstreetmap.org" target="_blank" rel="noreferrer" className="text-acid underline">
            OpenStreetMap
          </a>
          , the open map of the world built by volunteers. BenchMog queries the{' '}
          <a href="https://overpass-api.de" target="_blank" rel="noreferrer" className="text-acid underline">
            Overpass API
          </a>{' '}
          for <code className="rounded bg-ink-800 px-1 py-0.5 text-[11px]">amenity=bench</code> as
          you explore, so coverage grows with the map itself.
        </p>
        <p>
          OpenStreetMap data is licensed under the{' '}
          <a href="https://opendatacommons.org/licenses/odbl/" target="_blank" rel="noreferrer" className="text-acid underline">
            Open Database License (ODbL)
          </a>
          . Map rendering uses{' '}
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="text-acid underline">
            OpenFreeMap
          </a>{' '}
          vector tiles and{' '}
          <a href="https://maplibre.org" target="_blank" rel="noreferrer" className="text-acid underline">
            MapLibre GL
          </a>
          . Place search is powered by{' '}
          <a href="https://photon.komoot.io" target="_blank" rel="noreferrer" className="text-acid underline">
            Photon
          </a>
          , also built on OpenStreetMap data.
        </p>
        <p className="rounded-xl border border-ink-700 bg-ink-900 px-3.5 py-3 text-xs">
          © OpenStreetMap contributors. If a bench is missing or wrong, the best fix is to{' '}
          <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer" className="text-acid underline">
            edit it in OpenStreetMap
          </a>{' '}
          — everyone benefits, BenchMog included.
        </p>
      </Section>

      <Section title="Your location">
        <p>
          BenchMog asks for your location for three things: centring the map, listing benches
          near you, and verifying a check-in. Verification stores the coordinates you checked
          in from alongside that check-in, so a streak can&apos;t be faked from the sofa.
        </p>
        <p>
          Your live location is never broadcast to other users, and BenchMog does not track
          you in the background. Deny the permission and everything except check-ins still
          works.
        </p>
      </Section>

      <Section title="Your photos">
        <p>
          Photos you post are public: they appear on the feed, on the bench&apos;s page and on
          your profile. Bench photos are taken outdoors in public places, but please don&apos;t
          post identifiable strangers without asking, and don&apos;t post anything you
          wouldn&apos;t want on a billboard.
        </p>
        <p>
          You can delete any photo you have posted from your profile, which removes it from
          the feed immediately.
        </p>
      </Section>

      <Section title="Out there, be sensible">
        <p>
          Some secret benches are genuinely remote — hilltops, cliff edges, single-track
          islands. Check the weather, tell someone where you&apos;re going, carry a map that
          doesn&apos;t need a signal, and turn back if conditions change. A bench is not worth
          a mountain rescue callout.
        </p>
        <p>
          Follow the{' '}
          <a href="https://www.gov.uk/government/publications/the-countryside-code" target="_blank" rel="noreferrer" className="text-acid underline">
            Countryside Code
          </a>
          : stick to paths, leave gates as you find them, keep dogs under control and take
          every bit of litter home.
        </p>
      </Section>

      <Section title="Open source bits">
        <p className="text-xs">
          Built with Next.js, Supabase, MapLibre GL and Tailwind CSS. Bench data © OpenStreetMap
          contributors (ODbL), tiles by OpenFreeMap, geocoding by Photon.
        </p>
      </Section>

      <p className="mt-10 text-center text-[11px] text-ink-500">
        BenchMog · go and sit somewhere good
      </p>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-bold">{title}</h2>
      <div className="mt-2 space-y-3 text-sm leading-relaxed text-chalk-dim">{children}</div>
    </section>
  )
}
