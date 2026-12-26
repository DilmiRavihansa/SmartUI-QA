import type { CSSProperties, ReactNode } from 'react'
import type { Finding } from '../lib/fixtures'
import type { Rect } from '../lib/geometry'

const A = ({ r, children, style, className = '' }: { r: Rect; children?: ReactNode; style?: CSSProperties; className?: string }) => (
  <div className={className} style={{ position: 'absolute', left: r.x, top: r.y, width: r.w, height: r.h, ...style }}>{children}</div>
)
const T = ({ x, y, w, children, s = 14, c = '#1f2937', b = false }: { x: number; y: number; w?: number; children: ReactNode; s?: number; c?: string; b?: boolean }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, fontSize: s, lineHeight: 1.3, color: c, fontWeight: b ? 700 : 400, whiteSpace: w ? undefined : 'nowrap' }}>{children}</div>
)
const font = 'Arial, Helvetica, sans-serif'

/** Deterministic HTML rendering of each fixture page. Fixed pixel dimensions, no external assets. Illustrative, not a real screenshot. */
export default function PagePreview({ f, fullPage = false, hideCover = false }: { f: Finding; fullPage?: boolean; hideCover?: boolean }) {
  const W = fullPage ? f.shot.width : f.width
  let body: ReactNode = null
  if (f.id === 'Q-01') body = (
    <>
      <A r={{ x: 0, y: 0, w: 468, h: 68 }} style={{ background: '#0f2a52' }} />
      <A r={f.target.rect} style={{ display: 'flex', gap: 24, alignItems: 'center', color: '#fff', fontSize: 15 }}>
        {['Home', 'Docs', 'Features', 'Guides', 'Pricing', 'Sign in'].map((x) => <span key={x} style={{ width: 62, whiteSpace: 'nowrap' }}>{x}</span>)}
      </A>
      <T x={16} y={120} w={320} s={26} b>Ship layouts that hold up</T>
      <T x={16} y={200} w={320} c="#475569">Resize-safe components for every screen width.</T>
      <A r={{ x: 16, y: 280, w: 328, h: 180 }} style={{ background: '#e2e8f0', borderRadius: 8 }} />
    </>
  )
  if (f.id === 'Q-02') body = (
    <>
      <A r={{ x: 0, y: 0, w: 390, h: 56 }} style={{ background: '#fff', borderBottom: '1px solid #e5e7eb' }} />
      <T x={24} y={18} b s={16}>Acme</T>
      <T x={24} y={110} s={26} b>Create your account</T>
      <T x={24} y={160} w={342} c="#475569">Join in under a minute.</T>
      <T x={24} y={290} s={12} c="#475569">Email</T>
      <A r={{ x: 24, y: 310, w: 342, h: 50 }} style={{ border: '1px solid #94a3b8', borderRadius: 6, background: '#fff', padding: '15px 12px', fontSize: 14 }}>sam@example.com</A>
      <T x={24} y={398} s={12} c="#475569">Password</T>
      <A r={f.target.rect} style={{ border: '1px solid #94a3b8', borderRadius: 6, background: '#fff', padding: '15px 12px', fontSize: 14, display: 'flex', justifyContent: 'space-between', color: '#111827' }}>
        <span>••••••••••</span><span style={{ color: '#2354d1', fontSize: 12 }}>Show</span>
      </A>
      {!hideCover && <A r={f.cover!.rect} style={{ background: '#2354d1', color: '#fff', borderRadius: 6, display: 'grid', placeItems: 'center', fontWeight: 700 }}>Register</A>}
      <T x={24} y={540} s={13} c="#475569">Already have an account? Sign in</T>
    </>
  )
  if (f.id === 'Q-03') body = (
    <>
      <A r={{ x: 0, y: 0, w: 768, h: 72 }} style={{ background: '#fff', borderBottom: '1px solid #e5e7eb' }} />
      <T x={48} y={24} b s={18}>Acme store</T>
      <T x={48} y={140} s={30} b>Plans</T>
      <T x={48} y={190} w={600} c="#475569">Choose a plan that fits your team.</T>
      <A r={f.target.rect} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10 }}>
        <div style={{ position: 'absolute', left: 20, bottom: 20, fontWeight: 700, fontSize: 18 }}>Starter bundle</div>
        <div style={{ position: 'absolute', left: 20, bottom: 48, color: '#64748b', fontSize: 13 }}>From $9 / month</div>
      </A>
      <A r={{ x: 400, y: 300, w: 320, h: 200 }} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 10 }}>
        <div style={{ position: 'absolute', left: 20, top: 20, fontWeight: 700, fontSize: 18 }}>Team</div>
      </A>
      {!hideCover && <A r={f.cover!.rect} style={{ background: '#e11d48', color: '#fff', borderRadius: 14, fontSize: 12, fontWeight: 700, display: 'grid', placeItems: 'center', letterSpacing: 1 }}>NEW</A>}
    </>
  )
  if (f.id === 'Q-04') body = (
    <>
      <A r={{ x: 0, y: 0, w: 1024, h: 72 }} style={{ background: '#fff', borderBottom: '1px solid #e5e7eb' }} />
      <T x={64} y={24} b s={18}>Acme</T>
      <T x={64} y={120} s={32} b>Visit us</T>
      <T x={64} y={180} w={420} c="#475569">Our team is available weekdays from nine to five.</T>
      <A r={{ x: 560, y: 180, w: 240, h: 120 }} style={{ background: '#fff', border: '1px solid #cbd5e1', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', left: 16, top: 0, fontSize: 11, letterSpacing: 1, color: '#64748b' }}>OFFICE</div>
        <div style={{ position: 'absolute', left: 40, top: 20, width: 262, fontSize: 14, whiteSpace: 'nowrap', color: '#111827' }}>221B Baker Street, Marylebone, London</div>
        <div style={{ position: 'absolute', left: 40, top: 70, fontSize: 13, color: '#475569' }}>Mon–Fri 9:00–17:00</div>
      </A>
    </>
  )
  return (
    <div role="img" aria-label={`Illustrative rendering of ${f.title} at ${f.width} by ${f.height}`} style={{ position: 'relative', width: W, height: f.shot.height, background: '#f8fafc', fontFamily: font, overflow: 'hidden' }}>
      {body}
    </div>
  )
}

export function Thumb({ f, size = 56 }: { f: Finding; size?: number }) {
  const s = size / Math.max(f.width, f.height)
  return (
    <div aria-hidden className="shrink-0 overflow-hidden rounded border border-line bg-white" style={{ width: size, height: size }}>
      <div style={{ transform: `scale(${s})`, transformOrigin: '0 0', width: f.width, height: f.height }}><PagePreview f={f} /></div>
    </div>
  )
}
