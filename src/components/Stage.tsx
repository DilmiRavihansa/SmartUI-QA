import { useEffect, useRef, useState } from 'react'
import type { Finding } from '../lib/fixtures'
import { intersection, type Rect } from '../lib/geometry'
import PagePreview from './PagePreview'

export type Mode = 'original' | 'bounds' | 'obstruction'
export type Sel = 'target' | 'cover' | 'mask' | null
export const cropRect = (f: Finding): Rect => {
  const u = f.cover ?? f.target
  const x = Math.max(0, Math.min(f.target.rect.x, u.rect.x) - 32), y = Math.max(0, Math.min(f.target.rect.y, u.rect.y) - 32)
  const r = Math.min(f.shot.width, Math.max(f.target.rect.x + f.target.rect.w, u.rect.x + u.rect.w) + 32)
  const b = Math.min(f.shot.height, Math.max(f.target.rect.y + f.target.rect.h, u.rect.y + u.rect.h) + 32)
  return { x, y, w: r - x, h: b - y }
}
/** Estimated obscured region used for the hatched mask (illustrative). */
export function maskRect(f: Finding): Rect | null {
  if (f.category === 'overlap' && f.cover) { const i = intersection(f.target.rect, f.cover.rect); return i.w && i.h ? i : null }
  if (f.category === 'overflow') return { x: f.width, y: f.target.rect.y, w: f.target.rect.x + f.target.rect.w - f.width, h: f.target.rect.h }
  if (f.category === 'clipping' && f.cover) return { x: f.cover.rect.x + f.cover.rect.w, y: f.target.rect.y, w: f.target.rect.x + f.target.rect.w - (f.cover.rect.x + f.cover.rect.w), h: f.target.rect.h }
  return null
}
export const regionsOf = (f: Finding) => {
  const m = maskRect(f)
  return [
    { id: 'target' as const, n: 1, label: `${f.target.label} (affected element)`, desc: 'blue dashed outline', rect: f.target.rect },
    ...(f.cover ? [{ id: 'cover' as const, n: 2, label: `${f.cover.label} (${f.category === 'clipping' ? 'clip bounds' : 'covering element'})`, desc: 'amber outline', rect: f.cover.rect }] : []),
    ...(m ? [{ id: 'mask' as const, n: f.cover ? 3 : 2, label: f.category === 'overlap' ? 'Estimated obscured pixels' : f.category === 'overflow' ? 'Area beyond the viewport' : 'Clipped text region', desc: 'red hatching', rect: m }] : []),
  ]
}

export default function Stage({ f, scale, mode, fullPage, crop, selected, onSelect, onAlign }: {
  f: Finding; scale: number; mode: Mode; fullPage: boolean; crop: boolean; selected: Sel; onSelect: (s: Sel) => void; onAlign?: (d: number) => void
}) {
  const pv = useRef<HTMLDivElement>(null), ov = useRef<HTMLDivElement>(null)
  const c = crop ? cropRect(f) : { x: 0, y: 0, w: fullPage ? f.shot.width : f.width, h: f.shot.height }
  // Overlay layer coordinates: shot coords + screenshot origin - scroll offset - crop offset (all CSS px).
  const off = { x: f.shot.origin.x - f.shot.scroll.x - c.x, y: f.shot.origin.y - f.shot.scroll.y - c.y }
  const to = (r: Rect) => ({ left: (r.x + off.x) * scale, top: (r.y + off.y) * scale, width: r.w * scale, height: r.h * scale })
  const [, force] = useState(0)
  useEffect(() => {
    const a = pv.current?.getBoundingClientRect(), b = ov.current?.getBoundingClientRect()
    if (a && b && onAlign) onAlign(Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height)))
    void force
  }, [scale, crop, fullPage, mode, f.id, onAlign])
  const regs = mode === 'original' ? [] : regionsOf(f).filter((r) => mode === 'obstruction' || r.id !== 'mask')
  return (
    <div className="relative shrink-0 overflow-hidden bg-white" style={{ width: c.w * scale, height: c.h * scale }}>
      <div ref={pv} style={{ position: 'absolute', left: 0, top: 0, width: c.w * scale, height: c.h * scale, overflow: 'hidden' }}>
        <div style={{ transform: `scale(${scale}) translate(${-c.x}px, ${-c.y}px)`, transformOrigin: '0 0', width: f.shot.width, height: f.shot.height }}><PagePreview f={f} fullPage={fullPage} /></div>
      </div>
      <div ref={ov} aria-hidden="true" className="pointer-events-none absolute left-0 top-0" data-testid="overlay-layer" style={{ width: c.w * scale, height: c.h * scale }}>
        {regs.map((r) => {
          const s = to(r.rect), on = selected === r.id
          const cls = r.id === 'target' ? 'border-2 border-dashed border-[#2354d1]' : r.id === 'cover' ? 'border-2 border-[#914b00]' : 'hatch border border-[#b42318]'
          return <div key={r.id} className={`absolute ${cls}`} style={{ ...s, outline: on ? '2px solid #fff' : undefined, boxShadow: on ? '0 0 0 4px rgba(35,84,209,.5)' : undefined }} />
        })}
      </div>
      {regs.map((r) => {
        const s = to(r.rect)
        const col = r.id === 'target' ? '#2354d1' : r.id === 'cover' ? '#914b00' : '#b42318'
        return (
          <button key={r.id} onClick={() => onSelect(selected === r.id ? null : r.id)} aria-label={`Callout ${r.n}: ${r.label}`} aria-pressed={selected === r.id}
            className="absolute grid size-6 place-items-center rounded-full border-2 border-white text-xs font-bold text-white"
            style={{ background: col, left: Math.min(Math.max(r.id === 'cover' ? s.left + s.width - 12 : r.id === 'mask' ? s.left + s.width / 2 - 12 : s.left - 12, 2), c.w * scale - 26), top: Math.min(Math.max(r.id === 'mask' ? s.top + s.height - 10 : s.top - 12, 2), c.h * scale - 26) }}>{r.n}</button>
        )
      })}
    </div>
  )
}
