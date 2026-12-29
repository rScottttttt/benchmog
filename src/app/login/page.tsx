import { Suspense } from 'react'
import { LoginForm } from '@/components/LoginForm'

export const metadata = {
  title: 'Sign in',
  description: 'Sign in to BenchMog to build a bench streak and unlock secret benches.',
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  return (
    <Suspense fallback={<LoginForm next="/" />}>
      <LoginLoader searchParams={searchParams} />
    </Suspense>
  )
}

async function LoginLoader({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>
}) {
  const { next } = await searchParams
  // Only follow same-site redirects
  const safeNext = next?.startsWith('/') ? next : '/'
  return <LoginForm next={safeNext} />
}
