import type { ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, CircleDashed, HelpCircle, Minus, ShieldAlert, ShieldCheck } from 'lucide-react'
import type { Decision, Prediction } from '../lib/fixtures'

export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="qa-logo" style={{ width: size, height: size }} aria-hidden="true">
      <span className="qa-logo-orbit" /><span className="qa-logo-core" />
    </span>
  )
}
export const Wordmark = () => <span className="qa-wordmark font-semibold tracking-tight">SmartUI <span>QA</span></span>

type Tone = 'harm' | 'warn' | 'ok' | 'neutral' | 'primary'
const tones: Record<Tone, string> = {
  harm: 'bg-harm-soft text-harm border-harm/30', warn: 'bg-warn-soft text-warn border-warn/30', ok: 'bg-ok-soft text-ok border-ok/30',
  neutral: 'bg-neutral-soft text-neutral border-line', primary: 'bg-primary-soft text-primary border-primary/30',
}
export function Badge({ tone, icon, children, className = '' }: { tone: Tone; icon?: ReactNode; children: ReactNode; className?: string }) {
  return <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${tones[tone]} ${className}`}>{icon}{children}</span>
}
export function PredictionBadge({ p }: { p: Prediction }) {
  if (p === 'harmful') return <Badge tone="harm" icon={<ShieldAlert size={12} aria-hidden />}>Likely harmful</Badge>
  if (p === 'harmless') return <Badge tone="ok" icon={<ShieldCheck size={12} aria-hidden />}>Likely harmless</Badge>
  return <Badge tone="warn" icon={<HelpCircle size={12} aria-hidden />}>Uncertain</Badge>
}
export function ReviewBadge({ d }: { d: Decision }) {
  const map: Record<Decision, [Tone, ReactNode, string]> = {
    harmful: ['harm', <AlertTriangle size={12} aria-hidden />, 'Reviewed: harmful'],
    harmless: ['ok', <CheckCircle2 size={12} aria-hidden />, 'Reviewed: harmless'],
    uncertain: ['warn', <HelpCircle size={12} aria-hidden />, 'Reviewed: uncertain'],
    unreviewed: ['neutral', <CircleDashed size={12} aria-hidden />, 'Pending review'],
  }
  const [t, i, l] = map[d]
  return <Badge tone={t} icon={i}>{l}</Badge>
}
export const DemoBadge = () => <Badge tone="primary" icon={<Minus size={12} aria-hidden />}>Demo data</Badge>
export const Illustrative = ({ className = '' }: { className?: string }) => <Badge tone="neutral" className={className}>Illustrative</Badge>

export function PageHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0"><h1 className="h1">{title}</h1>{sub && <p className="mt-1 text-muted">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}
export function Empty({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="panel p-8 text-center">
      <h2 className="h2">{title}</h2>
      {children && <p className="mx-auto mt-2 max-w-md text-muted">{children}</p>}
      {actions && <div className="mt-4 flex flex-wrap justify-center gap-2">{actions}</div>}
    </div>
  )
}
export function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="mb-8">
      <div className="mb-3 flex items-center justify-between gap-2"><h2 className="h2">{title}</h2>{action}</div>
      {children}
    </section>
  )
}
export function Segmented<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { v: T; label: string }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button key={o.v} role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
          className={`min-h-9 rounded-md px-3 text-[13px] font-medium ${value === o.v ? 'bg-surface text-ink shadow-sm' : 'text-muted hover:text-ink'}`}>{o.label}</button>
      ))}
    </div>
  )
}
export const pctText = (v: number | null, d = 1) => (v === null ? 'N/A' : `${(v * 100).toFixed(d)}%`)
export const fmtDate = (s: string) => new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
export function download(name: string, mime: string, content: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([content], { type: mime })); a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

