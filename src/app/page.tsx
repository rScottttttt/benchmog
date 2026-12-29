import { MapShell } from '@/components/MapShell'

export const metadata = {
  title: 'The UK bench map',
  description:
    'Every bench in the UK on one map, from OpenStreetMap. Rate the view, post double-sided photos and build a streak to unlock secret benches.',
}

export default function HomePage() {
  return <MapShell />
}
