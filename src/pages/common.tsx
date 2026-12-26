import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Clock, Loader2, XCircle } from 'lucide-react'
import type { Category, Finding, Scan, WidthState } from '../lib/fixtures'
import { Badge } from '../components/ui'
import { useApp } from '../lib/store'

export const CATS: { v: Category; label: string }[] = [{ v: 'overlap', label: 'Overlap' }, { v: 'clipping', label: 'Clipping' }, { v: 'overflow', label: 'Horizontal overflow' }]

export function WidthStateBadge({ s }: { s: WidthState }) {
  if (s === 'ok') return <Badge tone="ok" icon={<CheckCircle2 size={12} aria-hidden />}>Captured</Badge>
  if (s === 'failed') return <Badge tone="harm" icon={<XCircle size={12} aria-hidden />}>Failed</Badge>
  if (s === 'unstable') return <Badge tone="warn" icon={<AlertTriangle size={12} aria-hidden />}>Unstable</Badge>
  if (s === 'queued') return <Badge tone="primary" icon={<Loader2 size={12} aria-hidden />}>Retry queued</Badge>
  return <Badge tone="neutral" icon={<Clock size={12} aria-hidden />}>Not tested</Badge>
}

/** Width by defect matrix. Distinguishes zero findings from failed or untested widths. */
export function WidthMatrix({ scan, findings }: { scan: Scan; findings: Finding[] }) {
  const { data } = useApp()
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full min-w-[480px] text-left">
        <caption className="sr-only">Candidate counts by tested width and defect category for {scan.run}</caption>
        <thead><tr className="border-b border-line text-muted"><th scope="col" className="p-3 font-medium">Width</th>{CATS.map((c) => <th key={c.v} scope="col" className="p-3 font-medium">{c.label}</th>)}<th scope="col" className="p-3 font-medium">Capture</th></tr></thead>
        <tbody>
          {scan.widths.map((w) => {
            const state = data.scanOps[`${scan.id}:${w.width}`] === 'retry' ? 'queued' : w.state
            return (
              <tr key={w.width} className="border-b border-line last:border-0">
                <th scope="row" className="mono p-3 font-medium">{w.width} × {w.height}</th>
                {CATS.map((c) => {
                  const n = findings.filter((f) => f.width === w.width && f.category === c.v).length
                  if (state !== 'ok') return <td key={c.v} className="p-3 text-muted"><span aria-label="No reliable count: capture incomplete or unstable">-</span></td>
                  return <td key={c.v} className="p-3">{n > 0 ? <Link className="mono font-semibold text-primary underline" to={`/scans/${scan.id}/results?w=${w.width}&type=${c.v}`}>{n}<span className="sr-only"> candidate, open filtered list</span></Link> : <span className="mono text-muted">0</span>}</td>
                })}
                <td className="p-3"><WidthStateBadge s={state} /></td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
