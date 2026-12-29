'use client'

import { useState } from 'react'

/**
 * BeReal-style stacked pair: the view fills the frame, the selfie sits in the
 * corner. Tap the inset to swap which one is large.
 */
export function DualPhoto({
  backUrl,
  frontUrl,
  alt,
  swappable = true,
  className = '',
  priority = false,
}: {
  backUrl: string
  frontUrl: string | null
  alt: string
  swappable?: boolean
  className?: string
  priority?: boolean
}) {
  const [swapped, setSwapped] = useState(false)

  const main = swapped && frontUrl ? frontUrl : backUrl
  const inset = swapped ? backUrl : frontUrl

  return (
    <div className={`relative aspect-[3/4] w-full overflow-hidden bg-ink-850 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={main}
        alt={alt}
        className="h-full w-full object-cover"
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
      />

      {inset && (
        <button
          type="button"
          onClick={() => swappable && setSwapped((s) => !s)}
          aria-label={swappable ? 'Swap which photo is large' : undefined}
          disabled={!swappable}
          className="absolute left-3 top-3 h-[30%] w-[30%] overflow-hidden rounded-xl border-2 border-ink-950 shadow-xl transition active:scale-95 disabled:active:scale-100"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={inset} alt="" className="h-full w-full object-cover" loading="lazy" />
        </button>
      )}
    </div>
  )
}
