import { SecretsBoard } from '@/components/SecretsBoard'

export const metadata = {
  title: 'Secret benches',
  description:
    'Hilltop and clifftop benches that unlock when your bench streak earns them.',
}

export default function SecretsPage() {
  return <SecretsBoard />
}
