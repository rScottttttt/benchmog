'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

export type DualShot = {
  back: Blob
  backUrl: string
  front: Blob | null
  frontUrl: string | null
}

type Facing = 'environment' | 'user'

const MAX_EDGE = 1440
const JPEG_QUALITY = 0.82

/**
 * BeReal-style capture. Browsers can't stream both cameras at once, so this
 * shoots the rear camera, flips to the front camera and shoots again as fast
 * as the device allows — the view, and whoever is sitting in it.
 */
export function DualCamera({
  onCaptured,
  onCancel,
}: {
  onCaptured: (shot: DualShot) => void
  onCancel: () => void
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [facing, setFacing] = useState<Facing>('environment')
  const [status, setStatus] = useState<'starting' | 'live' | 'shooting' | 'error'>('starting')
  const [error, setError] = useState<string | null>(null)
  const [stage, setStage] = useState<string | null>(null)
  const [hasFront, setHasFront] = useState(true)
  const [countdown, setCountdown] = useState<number | null>(null)

  const stopStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }, [])

  const start = useCallback(
    async (want: Facing) => {
      stopStream()
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: want },
            width: { ideal: 1920 },
            height: { ideal: 1920 },
          },
          audio: false,
        })
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        setFacing(want)
        setStatus('live')
        return stream
      } catch (err) {
        const name = (err as DOMException)?.name
        setStatus('error')
        setError(
          name === 'NotAllowedError'
            ? 'Camera access was blocked. Allow it in your browser settings to post a bench photo.'
            : name === 'NotFoundError'
              ? 'No camera found on this device.'
              : 'Could not start the camera. Try reloading.'
        )
        return null
      }
    },
    [stopStream]
  )

  useEffect(() => {
    void start('environment')

    navigator.mediaDevices
      ?.enumerateDevices()
      .then((devices) => {
        const cams = devices.filter((d) => d.kind === 'videoinput')
        setHasFront(cams.length > 1)
      })
      .catch(() => {})

    return stopStream
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Grab the current video frame as a downscaled JPEG. */
  const grabFrame = useCallback(async (mirror: boolean): Promise<Blob | null> => {
    const video = videoRef.current
    if (!video || !video.videoWidth) return null

    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight))
    const w = Math.round(video.videoWidth * scale)
    const h = Math.round(video.videoHeight * scale)

    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    if (mirror) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(video, 0, 0, w, h)

    return new Promise((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', JPEG_QUALITY)
    )
  }, [])

  const settle = (ms: number) => new Promise((r) => setTimeout(r, ms))

  const shoot = useCallback(async () => {
    if (status !== 'live') return
    setStatus('shooting')

    try {
      // 3-2-1 so people can get sat down
      for (let i = 3; i > 0; i--) {
        setCountdown(i)
        await settle(700)
      }
      setCountdown(null)

      setStage('Capturing the view…')
      const back = await grabFrame(false)
      if (!back) throw new Error('Could not capture the rear camera.')

      let front: Blob | null = null
      if (hasFront) {
        setStage('Flipping to you…')
        const stream = await start('user')
        if (stream) {
          // Give the sensor a moment to expose
          await settle(650)
          front = await grabFrame(true)
        }
      }

      stopStream()
      onCaptured({
        back,
        backUrl: URL.createObjectURL(back),
        front,
        frontUrl: front ? URL.createObjectURL(front) : null,
      })
    } catch (err) {
      setStatus('live')
      setStage(null)
      setCountdown(null)
      setError(err instanceof Error ? err.message : 'Capture failed.')
    }
  }, [status, grabFrame, hasFront, start, stopStream, onCaptured])

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-ink-950">
      <div className="relative flex-1 overflow-hidden">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
        />

        {/* framing guide */}
        <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-chalk/10" />

        {countdown !== null && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <span key={countdown} className="animate-pop-in font-display text-8xl font-bold text-chalk drop-shadow-lg">
              {countdown}
            </span>
          </div>
        )}

        {stage && (
          <div className="pointer-events-none absolute inset-x-0 top-1/2 flex justify-center">
            <p className="rounded-full bg-ink-950/80 px-4 py-2 font-display text-sm font-semibold text-acid backdrop-blur">
              {stage}
            </p>
          </div>
        )}

        {status === 'starting' && (
          <div className="absolute inset-0 grid place-items-center bg-ink-950">
            <div className="text-center">
              <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-acid border-t-transparent" />
              <p className="mt-3 font-display text-sm text-moss">Starting camera…</p>
            </div>
          </div>
        )}

        {status === 'error' && (
          <div className="absolute inset-0 grid place-items-center bg-ink-950 px-8">
            <div className="text-center">
              <p className="font-display text-lg font-bold text-chalk">Camera unavailable</p>
              <p className="mt-2 text-sm text-chalk-dim">{error}</p>
              <button
                onClick={() => {
                  setStatus('starting')
                  setError(null)
                  void start('environment')
                }}
                className="mt-4 rounded-xl bg-acid px-4 py-2 font-display text-sm font-semibold text-ink-950"
              >
                Try again
              </button>
            </div>
          </div>
        )}

        <div className="pt-safe absolute inset-x-0 top-0 flex items-start justify-between p-3">
          <button
            onClick={() => {
              stopStream()
              onCancel()
            }}
            aria-label="Cancel"
            className="tap-target grid place-items-center rounded-full bg-ink-950/60 text-chalk backdrop-blur"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>

          <p className="rounded-full bg-ink-950/60 px-3 py-1.5 text-[11px] font-medium text-chalk-dim backdrop-blur">
            {hasFront ? 'Both cameras · one tap' : 'Single camera'}
          </p>
        </div>
      </div>

      {error && status === 'live' && (
        <p className="bg-danger/15 px-4 py-2 text-center text-xs text-danger">{error}</p>
      )}

      <div className="pb-safe flex items-center justify-center gap-8 bg-ink-950 px-6 pt-5">
        {hasFront && (
          <button
            onClick={() => void start(facing === 'environment' ? 'user' : 'environment')}
            disabled={status !== 'live'}
            aria-label="Switch camera"
            className="tap-target grid place-items-center rounded-full border border-ink-700 bg-ink-800 text-chalk-dim transition disabled:opacity-40"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 4.5 20 7.5l-3 3" />
              <path d="M20 7.5H9a4 4 0 0 0-4 4" />
              <path d="M7 19.5 4 16.5l3-3" />
              <path d="M4 16.5h11a4 4 0 0 0 4-4" />
            </svg>
          </button>
        )}

        <button
          onClick={() => void shoot()}
          disabled={status !== 'live'}
          aria-label="Take the bench shot"
          className="relative grid h-20 w-20 place-items-center rounded-full border-4 border-chalk/90 transition active:scale-95 disabled:opacity-40"
        >
          <span className="h-16 w-16 rounded-full bg-acid" />
          {status === 'shooting' && (
            <span className="absolute inset-0 animate-ping rounded-full border-4 border-acid/60" />
          )}
        </button>

        {hasFront && <span className="h-11 w-11" aria-hidden />}
      </div>
    </div>
  )
}
