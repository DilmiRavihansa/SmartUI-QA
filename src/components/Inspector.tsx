import { FindingJourneyEditor } from './JourneyResearch'
import { Bot, ChevronDown, Copy, Lightbulb, FileSearch, CircleAlert, ClipboardList } from 'lucide-react'
import type { Finding, Observation } from '../lib/fixtures'
import { PredictionBadge, pctText, fmtDate } from './ui'
import type { Sel } from './Stage'
import type { HistoryEntry } from '../lib/api'

const hl = (sel: Sel, label: string) => (sel === 'target' && /^(Target|Text range)/.test(label)) || (sel === 'cover' && /^(Covering|Ancestor)/.test(label))

function Obs({ o, active }: { o: Observation; active: boolean }) {
  return (
    <div className={`review-observation ${active?'review-observation-active':''}`} data-active={active}>
      <div className="flex justify-between gap-2"><span className="meta">{o.label}</span></div>
      {o.value ? <p className="mono break-words text-ink">{o.value}</p> : <p className="text-warn text-[13px]">Unavailable{o.note ? `: ${o.note}` : ''}</p>}
      <p className="meta">Source: {o.source}</p>
    </div>
  )
}
function Sec({ title, children, open }: { title: string; children: React.ReactNode; open?: boolean }) {
  return (
    <details open={open} className="review-evidence-detail group">
      <summary className="review-detail-title"><span>{title}</span><ChevronDown size={16} className="transition-transform group-open:rotate-180" aria-hidden /></summary>
      <div className="border-t border-line">{children}</div>
    </details>
  )
}
export async function copy(text: string, say: (s: string) => void, what: string) {
  try { await navigator.clipboard.writeText(text) } catch {
    const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove()
  }
  say(`${what} copied`)
}

export default function Inspector({ f, selected, history, say }: { f: Finding; selected: Sel; history: HistoryEntry[]; say: (s: string) => void }) {

  return (
    <div className="review-inspector">
      <header className="review-pane-head">
        <span className="review-pane-icon"><FileSearch size={18}/></span>
        <div><h2>Evidence inspector</h2><p>Prediction and supporting measurements</p></div>
      </header>
      <section className={`review-assistant review-assistant-${f.prediction}`} aria-label="Evidence assistant">
        <div className="review-assistant-top">
          <div className="review-assistant-orb" aria-hidden="true"><span/><span/><i><Bot size={29} strokeWidth={1.5}/></i></div>
          <div><strong>Evidence assistant</strong><small>Rule-based demo analysis</small><PredictionBadge p={f.prediction}/></div>
        </div>
        <h3>{f.title}</h3>
        <p>{f.summary}</p>
        <div className="review-assistant-note"><CircleAlert size={14}/><span>Simulated evidence, method v0.1. No probability or live AI inference.</span></div>
      </section>
      <FindingJourneyEditor finding={f}/>
      <section className="review-metrics" aria-label="Evidence measurements">
        <h3>Measured impact <span>Demo values</span></h3>
        <dl>{f.metrics.map(m=><div key={m.key} className="review-metric">
          <div><dt>{m.name}</dt><dd>{pctText(m.value)}</dd></div>
          {m.value!==null?<div className="review-metric-track"><i style={{width:`${Math.max(0,Math.min(1,m.value))*100}%`}}/></div>:<p className="review-metric-na">{m.na??'Not applicable'}</p>}
          <p className="review-metric-source">{m.denominator}</p>
        </div>)}</dl>
      </section>
      <section className="review-reasons">
        <h3><ClipboardList size={16}/> Why this prediction</h3>
        <ul>{f.reasons.map((r,i)=><li key={r}><span>{i+1}</span>{r}</li>)}</ul>
        {f.missing.length>0&&<div className="review-missing"><h4><CircleAlert size={15}/> Missing evidence</h4><ul>{f.missing.map(r=><li key={r}>{r}</li>)}</ul></div>}
      </section>      <Sec title="Geometry" open>{f.geometry.map((o) => <Obs key={o.label} o={o} active={hl(selected, o.label)} />)}</Sec>
      <Sec title="Pixels">{f.pixels.map((o) => <Obs key={o.label} o={o} active={false} />)}</Sec>
      <Sec title="CSS and interaction">{f.css.map((o) => <Obs key={o.label} o={o} active={hl(selected, o.label)} />)}</Sec>
      {f.cause && (
        <div className="review-css-cause">
          <p className="flex items-center gap-1 font-medium text-warn"><Lightbulb size={14} aria-hidden />Possible CSS cause</p><p className="mt-1">{f.cause}</p>
        </div>
      )}
      <div className="review-copy-actions">
        <button className="btn btn-sm" onClick={() => copy(f.target.selector, say, 'Selector')}><Copy size={14} aria-hidden />Copy selector</button>
        <button className="btn btn-sm" onClick={() => copy(f.repro.map((s, i) => `${i + 1}. ${s}`).join('\n'), say, 'Reproduction steps')}><Copy size={14} aria-hidden />Copy reproduction steps</button>
      </div>
      <div>
        <h3 className="review-history-title">Decision history</h3>
        <p className="meta">Original prediction: {f.prediction} (kept unchanged)</p>
        {history.length === 0 ? <p className="meta">No decisions yet.</p> : (
          <ol className="review-history">{[...history].reverse().map((h, i) => (
            <li key={i} className="review-history-item"><span className="font-medium">{h.action === 'undo' ? 'Undone' : h.decision}</span> <span className="meta">{fmtDate(h.at)}</span>{h.note && <p className="meta">{h.note}</p>}{h.reason && <p className="meta">Reason: {h.reason}</p>}</li>
          ))}</ol>
        )}
      </div>
    </div>
  )
}
