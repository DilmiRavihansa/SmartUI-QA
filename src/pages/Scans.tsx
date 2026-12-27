import { severityUrl } from '../lib/severityNavigation'
import { ResearchWorkflow, SeverityTag } from '../components/JourneyResearch'
import { evidenceFor, estimateSeverity } from '../lib/severity'
import { useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ArrowUpRight, CheckCircle2, ChevronRight, CircleAlert, Clock, Crosshair, FileText, Globe2, Layers3, Monitor, Plus, Radar, RefreshCw, ScanLine, Search, ShieldAlert, Smartphone, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { Badge, Empty, PageHeader, PredictionBadge, ReviewBadge, Section, Segmented, fmtDate } from '../components/ui'
import { WidthMatrix, WidthStateBadge, CATS } from './common'
import { Thumb } from '../components/PagePreview'
import { type Finding, type Scan } from '../lib/fixtures'

import './Scans.css'

function ScanHeading({title, sub, actions, back}: {title:string;sub?:ReactNode; actions?:ReactNode;back?:string}) {
  return <header className="scan-page-heading"><div className="min-w-0">{back && <Link className="scan-back" to={back}><ArrowLeft size={14}/> All scans</Link>}<div className="scan-kicker"><Radar size={14}/> Scan operations</div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{actions && <div className="scan-heading-actions">{actions}</div>}</header>
}
function ScanStatus({scan, cancelled=false}:{scan:Scan;cancelled?:boolean}) {
  return <Badge tone={cancelled?'neutral':scan.status==='complete'?'ok':scan.status==='partial'?'warn':'primary'}>{cancelled?'Cancelled':scan.status==='complete'?'Complete':scan.status==='partial'?'Partial capture':'Running'}</Badge>
}
function ScanRadar({scan,cancelled=false}:{scan?:Scan;cancelled?:boolean}) {
  const captured = scan?.widths.filter(w=>w.state==='ok').length??0
  const total = scan?.widths.length??0
  const pct = total?Math.round(captured/total*100):0
  return <div className={`scan-radar-stage ${scan?.status==='running'&&!cancelled?'scan-radar-active':''}`}>
    <div className="scan-radar-grid" aria-hidden="true"/><div className="scan-radar-cross scan-radar-cross-x" aria-hidden="true"/><div className="scan-radar-cross scan-radar-cross-y" aria-hidden="true"/>
    <div className="scan-radar-dial" aria-hidden="true"/><div className="scan-radar-ring scan-radar-outer" aria-hidden="true"/><div className="scan-radar-ring scan-radar-inner" aria-hidden="true"/><div className="scan-radar-sweep" aria-hidden="true"/>
    <div className="scan-radar-gauge" style={{background:`conic-gradient(var(--qa-tone-7cecf9, #7cecf9) ${pct}%,var(--qa-tone-234b60, #234b60) ${pct}% 100%)`}}><div className="scan-radar-face"><ScanLine size={24} strokeWidth={1.5}/><span className="scan-radar-value">{total?pct+'%':'—'}</span><span>CAPTURE COVERAGE</span><small>{captured} / {total} viewports</small></div></div>
    <div className="scan-radar-marker marker-one" aria-hidden="true"/><div className="scan-radar-marker marker-two" aria-hidden="true"/>
  </div>
}
function StageRail({scan}:{scan?:Scan}) {
  const stages=scan?.stages??['Queued','Capturing','Detecting','Verifying','Evaluating context','Generating report'].map(name=>({name,done:false}))
  return <ol className="scan-stages" aria-label="Recorded QA pipeline">{stages.map((s,i)=><li key={s.name} className={s.done?'scan-stage-done':''}><span className="scan-stage-icon">{s.done?<CheckCircle2 size={15}/>:String(i+1).padStart(2,'0')}</span><span className="scan-stage-name">{s.name}</span><span className="scan-stage-label">{s.done?'Done':'Not reached'}</span></li>)}</ol>
}
const EXPLAIN: Record<string, string> = {
  failed: 'Timed out: the page did not finish loading or settling within the time limit, so this width has no capture. Retry it, or check that the page loads quickly.',
  unstable: 'Unstable layout: element positions changed between two captures (for example a moving carousel), so results at this width are not trusted.',
}
function CaptureGrid({scan, detailed=false}:{scan:Scan;detailed?:boolean}) {
  const {data,findings}=useApp()
  return <div className={`scan-device-grid ${detailed?'scan-device-detailed':''}`}>{scan.widths.map(w=>{
    const retry=data.scanOps[`${scan.id}:${w.width}`]==='retry'
    const state=retry?'queued':w.state
    const f=findings.find(x=>x.scanId===scan.id&&x.width===w.width)
    return <article key={w.width} className={`scan-device scan-device-${state}`}>
      <div className="scan-device-top"><span className="scan-device-icon">{w.width<600?<Smartphone size={18}/>:<Monitor size={18}/>}</span><WidthStateBadge s={state}/></div>
      <strong>{w.width} <span>×</span> {w.height}</strong>
      {detailed && <div className="scan-device-details">{f&&<Thumb f={f} size={58}/>}<div><p>{retry?'Retry queued. Demo mode: no worker is connected, so nothing will run.':EXPLAIN[w.state]??w.note}</p>{!retry&&EXPLAIN[w.state]&&<small>{w.note}</small>}</div></div>}
      <div className="scan-device-foot">{state==='ok'?<Link to={`/scans/${scan.id}/results?w=${w.width}`}>{w.candidates} candidate{w.candidates===1?'':'s'} <ChevronRight size={12}/></Link>:<span>Evidence unavailable</span>}</div>
    </article>
  })}</div>
}
function ScanFindingPreview({scan}:{scan:Scan}) {
  const {findings,statusOf}=useApp()
  const fs=findings.filter(f=>f.scanId===scan.id)
  return <section className="scan-evidence-section"><div className="scan-section-head"><div><h2>Evidence preview</h2><p>{fs.length} recorded candidates · illustrative capture previews</p></div><Link to={`/scans/${scan.id}/results`} className="scan-text-link">All results <ArrowRight size={14}/></Link></div>{fs.length?<div className="scan-finding-grid">{fs.slice(0,4).map(f=><Link className="panel scan-finding-card" key={f.id} to={`/scans/${f.scanId}/review/${f.id}`}><div className="scan-finding-thumb"><Thumb f={f} size={72}/></div><div className="scan-finding-info"><span className="meta mono">{f.id} · {f.width}px</span><strong>{f.title}</strong><PredictionBadge p={f.prediction}/><ReviewBadge d={statusOf(f.id)}/></div><ChevronRight size={15} className="text-muted shrink-0"/></Link>)}</div>:<div className="panel scan-no-findings"><CircleAlert size={22}/><span>No candidates were flagged in this recorded scan. Incomplete or unstable widths do not count as passes.</span></div>}</section>
}
export function ScanList() {
  const {scans,mode,findings,statusOf,data,liveAvailable,setMode}=useApp()
  const [selectedId,setSelectedId]=useState('')
  const [query,setQuery]=useState('')
  const [filter,setFilter]=useState<'all'|'complete'|'partial'|'running'>('all')
  const visible=scans.filter(s=>(filter==='all'||s.status===filter)&&(s.run+' '+s.url).toLowerCase().includes(query.trim().toLowerCase()))
  const scan=visible.find(s=>s.id===selectedId)??visible[0]
  const fs=findings.filter(f=>f.scanId===scan?.id)
  const metrics=[
    {label:'Scan records',value:scans.length,icon:ScanLine,tone:'cyan'},
    {label:'Completed',value:scans.filter(s=>s.status==='complete').length,icon:CheckCircle2,tone:'green'},
    {label:'Capture warnings',value:scans.reduce((n,s)=>n+s.widths.filter(w=>w.state==='failed'||w.state==='unstable').length,0),icon:CircleAlert,tone:'amber'},
    {label:'Pending review',value:findings.filter(f=>statusOf(f.id)==='unreviewed').length,icon:Layers3,tone:'violet'},
  ]
  return <div className="scan-page">
    <ScanHeading title="Scans" sub="Monitor captures, inspect the QA pipeline, and investigate scan evidence." actions={<Link to="/scans/new" className="btn btn-primary"><Plus size={17}/> New scan</Link>}/>
    <div className="scan-summary-grid">{metrics.map(m=><div className={`panel scan-summary-card scan-tone-${m.tone}`} key={m.label}><span className="scan-metric-icon"><m.icon size={20}/></span><div><span>{m.label}</span><strong>{m.value.toString().padStart(2,'0')}</strong></div></div>)}</div>
    <section className="scan-command-center" aria-label="Scan command center">
      <div className="scan-command-top"><div><Radar size={19}/><h2>Scan command center</h2></div><span><span className={liveAvailable?"status-dot online":"status-dot"}/>{liveAvailable?'Capture worker reachable':'Capture worker disconnected'}</span></div>
      <div className="scan-command-grid">
        <section className="scan-console-panel scan-registry">
          <header className="scan-panel-head"><Layers3 size={16}/><div><h3>Scan registry</h3><p>{scans.length} recorded runs</p></div></header>
          <div className="scan-search"><Search size={15}/><input placeholder="Search scans" aria-label="Search scans" value={query} onChange={e=>setQuery(e.target.value)}/></div>
          <select className="scan-filter-select" aria-label="Filter scan status" value={filter} onChange={e=>setFilter(e.target.value as typeof filter)}><option value="all">All statuses</option><option value="complete">Complete</option><option value="partial">Partial capture</option><option value="running">Running</option></select>
          <div className="scan-registry-list">{visible.length?visible.map(s=><button key={s.id} type="button" onClick={()=>setSelectedId(s.id)} className={`scan-registry-item ${s.id===scan?.id?'scan-registry-selected':''}`} aria-pressed={s.id===scan?.id}><span className="scan-registry-icon"><ScanLine size={18}/></span><span className="scan-registry-info"><strong>{s.run}</strong><span title={s.url}>{s.url.replace(/^https?:\/\//,'')}</span><small>{fmtDate(s.date)}</small><ScanStatus scan={s} cancelled={data.scanOps[s.id]==='cancelled'}/></span><ChevronRight size={14}/></button>):<p className="scan-console-empty">{scans.length?'No scans match your filters.':'No recorded scans yet.'}</p>}</div>
          <Link className="scan-secondary-action" to="/scans/new"><Plus size={15}/> Configure new scan</Link>
        </section>
        <section className="scan-console-panel scan-monitor">
          <header className="scan-panel-head"><Crosshair size={16}/><div><h3>Capture monitor</h3><p>{scan?scan.run+' · '+(mode==='demo'?'Demo snapshot':'Recorded scan'):'Awaiting scan'}</p></div>{scan&&<ScanStatus scan={scan} cancelled={data.scanOps[scan.id]==='cancelled'}/>}</header>
          <ScanRadar scan={scan} cancelled={scan?data.scanOps[scan.id]==='cancelled':false}/>
          <div className="scan-target-strip"><Globe2 size={16}/><span title={scan?.url}>{scan?.url??'No target selected'}</span></div>
          <div className="scan-monitor-stats"><div><span>Elapsed</span><strong>{scan?.elapsed??'—'}</strong></div><div><span>Detected</span><strong>{fs.length}</strong></div><div><span>Review queue</span><strong>{fs.filter(f=>statusOf(f.id)==='unreviewed').length}</strong></div></div>
          {scan?<div className="scan-monitor-actions"><Link className="scan-secondary-action" to={`/scans/${scan.id}`}>Scan activity <Activity size={15}/></Link><Link className="scan-primary-action" to={`/scans/${scan.id}/results`}>View results <ArrowRight size={15}/></Link></div>:<div className="scan-monitor-actions"><Link to="/scans/new" className="scan-primary-action">Configure scan <ArrowRight size={15}/></Link>{mode==='real'&&<button type="button" className="scan-secondary-action" onClick={()=>setMode('demo')}>Explore demo</button>}</div>}
        </section>
        <section className="scan-console-panel">
          <header className="scan-panel-head"><Activity size={16}/><div><h3>QA pipeline</h3><p>Recorded processing stages</p></div><span className="scan-stage-total">{scan?.stages.filter(s=>s.done).length??0}/{scan?.stages.length??6}</span></header>
          <StageRail scan={scan}/>
          <div className="scan-mini-divider"/>
          <div className="scan-prediction-head"><ShieldAlert size={16}/><strong>Predicted impact</strong></div>
          <div className="scan-impact-row"><span>Likely harmful</span><strong className="scan-impact-harm">{fs.filter(f=>f.prediction==='harmful').length}</strong></div>
          <div className="scan-impact-row"><span>Likely harmless</span><strong className="scan-impact-ok">{fs.filter(f=>f.prediction==='harmless').length}</strong></div>
          <div className="scan-impact-row"><span>Uncertain</span><strong className="scan-impact-warn">{fs.filter(f=>f.prediction==='uncertain').length}</strong></div>
        </section>
      </div>
      <div className="scan-command-foot"><span>{mode==='demo'?'Demo workspace · Simulated measurements':'Real workspace · Recorded data'}</span><span>Capture status reflects recorded data, not a simulated live scan.</span></div>
    </section>
    <ResearchWorkflow findings={scan?findings.filter(f=>f.scanId===scan.id):[]} scanId={scan?.id}/>
    {scan&&<><section className="scan-evidence-section"><div className="scan-section-head"><div><h2>Viewport capture health</h2><p>{scan.run} · Evidence availability by screen size</p></div><Link to={`/scans/${scan.id}`} className="scan-text-link">Capture details <ArrowRight size={14}/></Link></div><CaptureGrid scan={scan}/></section><ScanFindingPreview scan={scan}/></>}
  </div>
}

export function ScanActivity() {
  const {id}=useParams()
  const {scans,data,update,say,mode,findings,statusOf}=useApp()
  const s=scans.find(x=>x.id===id)
  if(!s) return <><PageHeader title="Scan not found"/><Empty title="No scan with this ID in the current workspace" actions={<Link className="btn" to="/scans">All scans</Link>}>It may belong to the other workspace.</Empty></>
  const cancelled=data.scanOps[s.id]==='cancelled'
  const failed=s.widths.filter(w=>w.state==='failed'&&data.scanOps[`${s.id}:${w.width}`]!=='retry')
  const done=s.widths.filter(w=>w.state==='ok').length
  const fs=findings.filter(f=>f.scanId===s.id)
  return <div className="scan-page">
    <ScanHeading title={s.run+' activity'} sub={<span className="mono break-all">{s.url}</span>} back="/scans" actions={<><button className="btn" disabled={s.status!=='running'||cancelled} title={s.status!=='running'?'Nothing is running':undefined} onClick={()=>{void update(d=>({...d,scanOps:{...d.scanOps,[s.id]:'cancelled'}}));say('Scan cancelled')}}><X size={16}/> Cancel</button><button className="btn" disabled={!failed.length} onClick={()=>{void update(d=>({...d,scanOps:{...d.scanOps,...Object.fromEntries(failed.map(w=>[`${s.id}:${w.width}`,'retry']))}}));say(`Retry queued for ${failed.length} width`)}}><RefreshCw size={15}/> Retry failed widths</button><Link className="btn btn-primary" to={`/scans/${s.id}/results`}>Review results <ArrowRight size={15}/></Link></>}/>
    <section className="scan-command-center">
      <div className="scan-command-top"><div><Radar size={19}/><h2>Capture diagnostics</h2></div><ScanStatus scan={s} cancelled={cancelled}/></div>
      <div className="scan-command-grid scan-activity-grid">
        <section className="scan-console-panel scan-monitor"><header className="scan-panel-head"><Crosshair size={16}/><div><h3>Viewport coverage</h3><p>Recorded scan snapshot</p></div></header><ScanRadar scan={s} cancelled={cancelled}/><div className="scan-monitor-stats"><div><span>Captured</span><strong>{done}/{s.widths.length}</strong></div><div><span>Elapsed</span><strong>{s.elapsed}</strong></div></div></section>
        <section className="scan-console-panel"><header className="scan-panel-head"><Activity size={16}/><div><h3>Processing timeline</h3><p>Stage completion</p></div><span className="scan-stage-total">{s.stages.filter(st=>st.done).length}/{s.stages.length}</span></header><StageRail scan={s}/></section>
        <section className="scan-console-panel scan-diagnostic-panel"><header className="scan-panel-head"><ShieldAlert size={16}/><div><h3>Run intelligence</h3><p>{mode==='demo'?'Demo data':'Recorded data'}</p></div></header><div className="scan-diagnostic-number"><strong>{fs.length}</strong><span>Detected candidates</span></div><div className="scan-impact-row"><span>Likely harmful</span><strong className="scan-impact-harm">{fs.filter(f=>f.prediction==='harmful').length}</strong></div><div className="scan-impact-row"><span>Awaiting review</span><strong>{fs.filter(f=>statusOf(f.id)==='unreviewed').length}</strong></div><div className="scan-mini-divider"/><dl><div><dt>Browser</dt><dd>{s.browser}</dd></div><div><dt>Recorded</dt><dd>{fmtDate(s.date)}</dd></div></dl><Link className="scan-primary-action" to={`/scans/${s.id}/results`}>Inspect evidence <ArrowRight size={15}/></Link></section>
      </div>
      <div className="scan-command-foot">{s.fixtureNote} Status and elapsed time are read from the recorded job, not simulated.</div>
    </section>
    <section className="scan-evidence-section"><div className="scan-section-head"><div><h2>Viewport evidence</h2><p>{done} of {s.widths.length} captured</p></div></div><CaptureGrid scan={s} detailed/></section>
    <p className="meta mt-3">Blocked targets (private, loopback, link-local and metadata addresses) are rejected before capture. None occurred in this scan.</p>
    <ResearchWorkflow findings={fs} scanId={s.id}/>
    <ScanFindingPreview scan={s}/>
  </div>
}
export function ScanResults() {
  const { id } = useParams(); const { scans, findings: all, statusOf, data, mode } = useApp(); const nav = useNavigate()
  const [sp, setSp] = useSearchParams(); const [tab, setTab] = useState<'raw' | 'grouped' | 'reviewed'>('raw')
  const [sort, setSort] = useState<{ k: 'id' | 'width' | 'type' | 'pred' | 'severity' | 'status'; asc: boolean }>({ k: 'id', asc: true })
  const s = scans.find((x) => x.id === id)
  const fs = useMemo(() => all.filter((f) => f.scanId === id && (!sp.get('w') || String(f.width) === sp.get('w')) && (!sp.get('type') || f.category === sp.get('type')) && (!sp.get('pred') || f.prediction === sp.get('pred')) && (!sp.get('status') || statusOf(f.id) === sp.get('status')) && (sp.get('unstable') !== '1' || f.unstable)), [all, id, sp, statusOf, data])
  if (!s) return <Empty title="Scan not found" actions={<Link className="btn" to="/scans">All scans</Link>} />
  const scanFs = all.filter((f) => f.scanId === id)
  const rows = [...fs].sort((a, b) => {
    const v = (f: Finding) => sort.k === 'id' ? f.id : sort.k === 'width' ? f.width : sort.k === 'type' ? f.category : sort.k === 'pred' ? f.prediction : sort.k === 'severity' ? estimateSeverity(evidenceFor(data.journeyEvidence,f.id,mode==='demo')).score??-1 : statusOf(f.id)
    return (v(a) < v(b) ? -1 : v(a) > v(b) ? 1 : 0) * (sort.asc ? 1 : -1)
  })
  const setF = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n })
  const th = (k: typeof sort.k, l: string) => (
    <th scope="col" aria-sort={sort.k === k ? (sort.asc ? 'ascending' : 'descending') : 'none'} className="p-3 font-medium">
      <button className="inline-flex items-center gap-1" onClick={() => setSort({ k, asc: sort.k === k ? !sort.asc : true })}>{l}{sort.k === k && (sort.asc ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}</button></th>
  )
  const preds = (['harmful', 'harmless', 'uncertain'] as const).map((p) => ({ p, n: scanFs.filter((f) => f.prediction === p).length }))
  const gm = new Map<string, Finding[]>(); fs.forEach((f) => { const k = `${s.url}|${f.target.selector}|${f.cover?.selector ?? '-'}|${f.category}`; gm.set(k, [...(gm.get(k) ?? []), f]) })
  const groups = [...gm.values()]
  const reviewed = fs.filter((f) => statusOf(f.id) !== 'unreviewed')
  const qs = sp.toString()
  return (
    <div className="scan-page scan-results-page">
      <ScanHeading title={`${s.run} results`} sub={<span className="mono break-all">{s.url}</span>} back="/scans" actions={<><Link className="btn" to={`/scans/${s.id}`}><Activity size={15}/> Scan activity</Link><Link className="btn" to={severityUrl({scanId:s.id})}><ShieldAlert size={16}/> Severity Analysis</Link><Link className="btn btn-primary" to={`/reports/${s.id.replace('scan', 'rep')}${qs ? `?${qs}` : ''}`}><FileText size={16}/> Create report</Link></>} />
      <div className="scan-summary-grid scan-results-summary">
        <div className="panel scan-summary-card scan-tone-cyan"><span className="scan-metric-icon"><Crosshair size={20}/></span><div><span>Recorded candidates</span><strong>{scanFs.length}</strong></div></div>
        {preds.map(x=><button type="button" key={x.p} onClick={()=>setF('pred',sp.get('pred')===x.p?'':x.p)} aria-pressed={sp.get('pred')===x.p} className={`panel scan-summary-card scan-tone-${x.p==='harmful'?'red':x.p==='harmless'?'green':'amber'}`}><span className="scan-metric-icon"><ShieldAlert size={20}/></span><div><span>{x.p==='harmful'?'Likely harmful':x.p==='harmless'?'Likely harmless':'Uncertain'}</span><strong>{x.n}</strong></div></button>)}
      </div>
      {scanFs.length === 0 ? (
        <Empty title="No candidates flagged">
          Tested widths: {s.widths.filter((w) => w.state === 'ok').map((w) => w.width).join(', ') || 'none'}.
          {s.widths.some((w) => w.state !== 'ok') && ` Not usable: ${s.widths.filter((w) => w.state !== 'ok').map((w) => `${w.width} (${w.state})`).join(', ')}.`}{' '}
          This only covers those widths and the checks enabled for this run. It does not show the page is free of layout failures.
        </Empty>
      ) : null}
      <ResearchWorkflow findings={scanFs} scanId={s.id}/>
      <div className="scan-results-matrix"><Section title="Viewport evidence matrix"><WidthMatrix scan={s} findings={scanFs} /></Section></div>
      <p className="meta mb-4">Predictions are machine output; review decisions are tracked separately. Select a prediction card to filter the {scanFs.length} recorded candidates.</p>
      <div className="scan-results-toolbar mb-3 flex flex-wrap items-center gap-2">
        <Segmented label="List type" value={tab} onChange={setTab} options={[{ v: 'raw', label: `Raw candidates (${fs.length})` }, { v: 'grouped', label: `Grouped issues (${groups.length})` }, { v: 'reviewed', label: `Reviewed outcomes (${reviewed.length})` }]} />
        {[['type', 'Type', CATS.map((c) => c.v)], ['status', 'Review', ['unreviewed', 'harmful', 'harmless', 'uncertain']]].map(([k, l, o]) => (
          <select key={k as string} aria-label={`Filter by ${l}`} className="field !w-auto" value={sp.get(k as string) ?? ''} onChange={(e) => setF(k as string, e.target.value)}><option value="">{l as string}: all</option>{(o as string[]).map((x) => <option key={x} value={x}>{x === 'unreviewed' ? 'pending' : x}</option>)}</select>
        ))}
        {qs && <button className="btn btn-sm" onClick={() => setSp({})}>Clear filters</button>}
      </div>
      {tab === 'raw' && (
        <div className="panel scan-results-table overflow-x-auto">
          <table className="w-full min-w-[720px] text-left"><caption className="sr-only">Findings</caption>
            <thead><tr className="border-b border-line text-muted">{th('id', 'ID')}<th scope="col" className="p-3 font-medium">Finding</th>{th('width', 'Width')}{th('type', 'Type')}{th('pred', 'Visual prediction')}{th('severity', 'Journey severity')}{th('status', 'Review')}</tr></thead>
            <tbody>{rows.map((f) => (
              <tr key={f.id} className="cursor-pointer border-b border-line last:border-0 hover:bg-bg" onClick={() => nav(`/scans/${f.scanId}/review/${f.id}`)}>
                <td className="mono p-3">{f.id}</td><td className="p-3"><Link className="font-medium text-primary underline" to={`/scans/${f.scanId}/review/${f.id}`} onClick={(e) => e.stopPropagation()}>{f.title}</Link></td>
                <td className="mono p-3">{f.width}</td><td className="p-3 capitalize">{f.category}</td><td className="p-3"><PredictionBadge p={f.prediction} /></td><td className="p-3"><Link className="journey-severity-link" to={severityUrl({scanId:f.scanId,findingId:f.id})} onClick={e=>e.stopPropagation()} aria-label={`Assess severity of ${f.title}`}><SeverityTag evidence={evidenceFor(data.journeyEvidence,f.id,mode==='demo')}/><ChevronRight size={14}/></Link></td><td className="p-3"><ReviewBadge d={statusOf(f.id)} /></td></tr>))}
              {!rows.length && <tr><td colSpan={7} className="p-6 text-center text-muted">No candidates match the current filters.</td></tr>}</tbody></table>
        </div>
      )}
      {tab === 'grouped' && (
        <ul className="space-y-2">{groups.map((g) => (
          <li key={g[0].id} className="panel p-3"><p className="font-medium">{g[0].title}</p><p className="mono text-muted">{g[0].target.selector}{g[0].cover ? ` ← ${g[0].cover.selector}` : ''}</p>
            <p className="meta">Grouped by page, target, obstruction and category. Widths with evidence: {g.map((x) => x.width).join(', ')}. Each width keeps its own evidence.</p>
            <div className="mt-1 flex gap-2">{g.map((x) => <Link key={x.id} className="btn btn-sm" to={`/scans/${x.scanId}/review/${x.id}`}>{x.id} at {x.width}</Link>)}</div></li>))}
          {!groups.length && <li className="panel p-6 text-center text-muted">No grouped issues for these filters.</li>}</ul>
      )}
      {tab === 'reviewed' && (
        <div className="panel p-3">
          {reviewed.length ? <ul className="space-y-2">{reviewed.map((f) => <li key={f.id} className="flex flex-wrap items-center gap-2"><span className="mono">{f.id}</span> Predicted <PredictionBadge p={f.prediction} /> Reviewer: <ReviewBadge d={statusOf(f.id)} /></li>)}</ul> : <p className="text-muted">No reviewed outcomes yet.</p>}
          <p className="meta mt-2">Agreement between a prediction and a review is shown, not scored.</p>
        </div>
      )}
    </div>
  )
}



