'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/AuthProvider'
import { Button } from '@/components/ui'
import type { RatingWithAuthor } from '@/lib/types'

export function RateBench({
  benchId,
  existing,
}: {
  benchId: string
  existing: RatingWithAuthor | null
}) {
  const supabase = createClient()
  const { user } = useAuth()
  const router = useRouter()

  const [open, setOpen] = useState(false)
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [viewRating, setViewRating] = useState(existing?.view_rating ?? 0)
  const [comfort, setComfort] = useState(existing?.comfort_rating ?? 0)
  const [comment, setComment] = useState(existing?.comment ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  if (!user) {
    return (
      <div className="mt-4 rounded-2xl border border-ink-800 bg-ink-900/60 px-4 py-3.5 text-center">
        <p className="text-xs text-moss">Sign in to rate this bench and its view.</p>
        <Button href={`/login?next=/bench/${benchId}`} variant="ghost" className="mt-2.5">
          Sign in
        </Button>
      </div>
    )
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        className="mt-4 w-full rounded-2xl border border-ink-700 bg-ink-900 px-4 py-3.5 text-left transition hover:bg-ink-800"
      >
        <span className="font-display text-sm font-semibold text-chalk">
          {existing ? `You rated this ${existing.rating}/5` : 'Rate this bench'}
        </span>
        <span className="mt-0.5 block text-xs text-moss">
          {existing ? 'Tap to change your rating' : 'How is the view? How is the sit?'}
        </span>
      </button>
    )
  }

  async function save() {
    if (rating === 0) {
      setError('Give it at least one star.')
      return
    }
    setBusy(true)
    setError(null)

    const { error: err } = await supabase.from('ratings').upsert(
      {
        bench_id: benchId,
        user_id: user!.id,
        rating,
        view_rating: viewRating || null,
        comfort_rating: comfort || null,
        comment: comment.trim() || null,
      },
      { onConflict: 'bench_id,user_id' }
    )

    setBusy(false)
    if (err) {
      setError(err.message)
      return
    }
    setSaved(true)
    setOpen(false)
    router.refresh()
  }

  return (
    <div className="mt-4 rounded-2xl border border-acid/30 bg-ink-900 p-4">
      <StarPicker label="Overall" value={rating} onChange={setRating} />
      <StarPicker label="The view" value={viewRating} onChange={setViewRating} />
      <StarPicker label="Comfort" value={comfort} onChange={setComfort} />

      <label className="mt-3 block">
        <span className="text-xs font-medium text-moss">Say something (optional)</span>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value.slice(0, 500))}
          rows={2}
          placeholder="Sun hits it about 6pm. Bring a flask."
          className="mt-1 w-full resize-none rounded-xl border border-ink-700 bg-ink-850 px-3 py-2.5 text-sm outline-none placeholder:text-moss focus:border-acid/50"
        />
      </label>

      {error && <p className="mt-2 text-xs text-danger">{error}</p>}

      <div className="mt-3 flex gap-2">
        <Button variant="ghost" onClick={() => setOpen(false)} className="flex-1">
          Cancel
        </Button>
        <Button onClick={() => void save()} disabled={busy} className="flex-[2]">
          {busy ? 'Saving…' : existing ? 'Update rating' : 'Post rating'}
        </Button>
      </div>

      {saved && <p className="mt-2 text-center text-xs text-acid">Saved.</p>}
    </div>
  )
}

function StarPicker({
  label,
  value,
  onChange,
}: {
  label: string
  value: number
  onChange: (v: number) => void
}) {
  return (
    <div className="flex items-center justify-between py-1.5">
      <span className="text-xs font-medium text-moss">{label}</span>
      <span className="flex gap-0.5">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            onClick={() => onChange(i === value ? 0 : i)}
            aria-label={`${label}: ${i} star${i === 1 ? '' : 's'}`}
            aria-pressed={value >= i}
            className="p-1 transition active:scale-90"
          >
            <svg viewBox="0 0 20 20" className="h-6 w-6" fill={value >= i ? '#ffd166' : '#2b352d'}>
              <path d="M10 1.6l2.6 5.3 5.8.85-4.2 4.1 1 5.78L10 14.9l-5.2 2.73 1-5.78-4.2-4.1 5.8-.85z" />
            </svg>
          </button>
        ))}
      </span>
    </div>
  )
}
