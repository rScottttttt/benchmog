import { ImageResponse } from 'next/og'

export const alt = 'BenchMog — every bench in the UK'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: '72px',
          background: 'linear-gradient(135deg, #080a08 0%, #10150f 55%, #141a16 100%)',
          color: '#f4f7f2',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            letterSpacing: 6,
            textTransform: 'uppercase',
            color: '#c8ff4d',
            fontWeight: 700,
          }}
        >
          BenchMog
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 86,
            fontWeight: 700,
            lineHeight: 1.05,
            marginTop: 20,
            maxWidth: 940,
          }}
        >
          Every bench in Britain. The good ones are hidden.
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 30,
            color: '#8b9a8c',
            marginTop: 28,
          }}
        >
          Build a bench streak · unlock secret benches · post the view
        </div>
        <div style={{ display: 'flex', gap: 18, marginTop: 44, fontSize: 52 }}>
          <span>🪑</span>
          <span>🗺️</span>
          <span>🔥</span>
          <span>🔓</span>
        </div>
      </div>
    ),
    size
  )
}
