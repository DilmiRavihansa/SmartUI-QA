import { ResearchEvidenceSummary, ResearchWorkflow } from '../components/JourneyResearch'
import { evidenceFor, serializeSeverity, OUTCOME_LABEL, RECOVERY_LABEL, EFFORT_FIELDS, estimateSeverity } from '../lib/severity'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BarChart3, CalendarDays, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, Code2, Download, FileCode2, FileText, Filter, Globe2, Layers3, Monitor, Printer, Radar, Search, ShieldCheck } from 'lucide-react'
import { useApp } from '../lib/store'
import { PredictionBadge, ReviewBadge, download, fmtDate, pctText } from '../components/ui'
import { sanitizeUrl } from '../lib/validate'
import { maskRect } from '../components/Stage'
import type { Finding, Scan } from '../lib/fixtures'
import './Reports.css'

const percent = (part: number, total: number) => total ? Math.round(part / total * 100) : 0
const reportPath = (s: Scan) => `/reports/${s.id.replace('scan','rep')}`
const captureLabel = (s: Scan) => s.status === 'complete' ? 'Complete scan' : s.status === 'partial' ? 'Partial scan' : 'Running scan'
function CaptureBadge({scan}:{scan:Scan}) {
  return <span className={`report-capture-badge report-capture-${scan.status}`}>{scan.status==='complete'?<CheckCircle2 size={13}/>:<CircleAlert size={13}/>} {captureLabel(scan)}</span>
}
function ReportMeter({value,total,label}:{value:number;total:number;label:string}) {
  return <div className="report-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={Math.max(total,1)} aria-valuenow={value}><i style={{width:`${percent(value,total)}%`}}/></div>
}
function ReportHeading({detail=false,children}:{detail?:boolean;children?:React.ReactNode}) {
  return <header className="report-page-header print:hidden"><div>
    {detail&&<Link className="report-back" to="/reports"><ArrowLeft size={14}/> All reports</Link>}
    <span className="report-kicker"><FileText size={15}/> Quality intelligence</span>
    <h1>{detail?'Report workspace':'Reports'}</h1>
    <p>{detail?'Configure, inspect and export your layout evidence.':'Explore scan evidence, review progress and test coverage.'}</p>
  </div>{children&&<div className="report-heading-actions">{children}</div>}</header>
}
function ReportEmpty({message,title='No reports available'}:{message:string;title?:string}) {
  return <section className="report-empty"><div className="report-empty-icon"><FileText size={31}/></div><h2>{title}</h2><p>{message}</p><Link to="/scans" className="report-primary">Explore scans <ArrowRight size={15}/></Link></section>
}

export function ReportList() {
  const { scans, mode, data, findings, statusOf } = useApp()
  const [query,setQuery] = useState('')
  const [state,setState] = useState('')
  const [sort,setSort] = useState('newest')
  const nameOf=(s:Scan)=>data.projects.find(p=>p.id===s.projectId)?.name??s.projectId
  const allReviewed=findings.filter(f=>statusOf(f.id)!=='unreviewed').length
  const totalTested=scans.reduce((n,s)=>n+s.widths.filter(w=>w.state==='ok').length,0)
  const totalWidths=scans.reduce((n,s)=>n+s.widths.length,0)
  const visible=scans.filter(s=>(!state||s.status===state)&&(!query.trim()||[s.run,s.id,nameOf(s),sanitizeUrl(s.url).url].join(' ').toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>sort==='oldest'?a.date.localeCompare(b.date):b.date.localeCompare(a.date))
  return <div className="report-page">
    <ReportHeading><Link to="/scans" className="btn"><Radar size={16}/> View scans</Link></ReportHeading>
    <ResearchWorkflow findings={findings}/>
    <section className="report-console">
      <header className="report-console-head"><div><span className="report-head-icon"><BarChart3 size={23}/></span><div><h2>Report intelligence center</h2><p>{mode==='demo'?'Demo workspace - simulated evidence':'Real workspace'}</p></div></div><span className="report-context"><span className="report-dot"/> {scans.length} report records</span></header>
      <div className="report-kpis">
        {([{label:'Report records',value:scans.length,icon:FileText,tone:'cyan'},{label:'Detected candidates',value:findings.length,icon:Layers3,tone:'violet'},{label:'Reviewed findings',value:allReviewed,icon:ClipboardCheck,tone:'green'},{label:'Captured viewports',value:totalTested,icon:Monitor,tone:'amber'}] as const).map(k=><div className={`report-kpi report-tone-${k.tone}`} key={k.label}><span className="report-kpi-icon"><k.icon size={21}/></span><div><span>{k.label}</span><strong>{k.value}</strong></div></div>)}
      </div>
      {scans.length?<div className="report-library-grid">
        <section className="report-glass report-library">
          <header className="report-section-head"><span className="report-small-icon"><FileText size={18}/></span><div><h3>Report library</h3><p>Open a scan report or narrow the list</p></div><span className="report-context">{visible.length} / {scans.length}</span></header>
          <div className="report-library-filters">
            <label className="report-search"><Search size={16}/><input aria-label="Search reports" placeholder="Search report, project or URL" value={query} onChange={e=>setQuery(e.target.value)}/></label>
            <select aria-label="Filter reports by scan status" value={state} onChange={e=>setState(e.target.value)}><option value="">All scan states</option><option value="complete">Complete</option><option value="partial">Partial</option><option value="running">Running</option></select>
            <select aria-label="Sort reports" value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select>
          </div>
          <div className="report-records">{visible.map(s=>{
            const fs=findings.filter(f=>f.scanId===s.id)
            const done=fs.filter(f=>statusOf(f.id)!=='unreviewed').length
            const tested=s.widths.filter(w=>w.state==='ok').length
            return <article className="report-record" key={s.id}>
              <div className="report-record-top"><div className="report-file-visual" aria-hidden="true"><FileText size={31}/><span>{s.run.replace('Run ','#')}</span></div><div className="report-record-title"><h4>Layout evidence report: {s.run}</h4><p>{nameOf(s)}</p><span className="report-record-url"><Globe2 size={13}/><span>{sanitizeUrl(s.url).url}</span></span></div><CaptureBadge scan={s}/></div>
              <div className="report-record-stats"><div><span>Candidates</span><strong>{fs.length}</strong></div><div><span>Likely harmful</span><strong className="report-harm-text">{fs.filter(f=>f.prediction==='harmful').length}</strong></div><div><span>Reviewed</span><strong>{done} / {fs.length}</strong></div><div><span>Captured</span><strong>{tested} / {s.widths.length}</strong></div></div>
              <div className="report-record-progress"><span>Viewport coverage</span><ReportMeter value={tested} total={s.widths.length} label={`Captured viewports for ${s.run}`}/><strong>{percent(tested,s.widths.length)}%</strong></div>
              <footer className="report-record-footer"><span><CalendarDays size={13}/> {fmtDate(s.date)}</span><Link className="report-primary" to={reportPath(s)}>Open report <ChevronRight size={15}/></Link></footer>
            </article>
          })}
          {!visible.length&&<div className="report-list-empty"><Search size={25}/><strong>No matching reports</strong><p>Try removing the search or status filter.</p><button className="report-secondary" onClick={()=>{setQuery('');setState('')}}>Clear filters</button></div>}
          </div>
        </section>
        <aside className="report-glass report-insights">
          <header className="report-section-head"><span className="report-small-icon"><Radar size={18}/></span><div><h3>Reporting overview</h3><p>Current workspace totals</p></div></header>
          <div className="report-radar-stage"><span className="report-radar-grid"/><span className="report-radar-orbit"/><span className="report-radar-ticks"/><div className="report-radar-dial" style={{background:`conic-gradient(var(--qa-tone-84ecf3, #84ecf3) ${percent(allReviewed,findings.length)}%,var(--qa-tone-29495e, #29495e) 0)`}}><div><ClipboardCheck size={20}/><strong>{allReviewed}<small>/{findings.length}</small></strong><span>REVIEWED</span></div></div></div>
          <div className="report-insight-line"><span>Awaiting review</span><strong>{findings.length-allReviewed}</strong></div>
          <div className="report-insight-line"><span>Complete scans</span><strong>{scans.filter(s=>s.status==='complete').length}</strong></div>
          <div className="report-insight-line"><span>Partial / incomplete scans</span><strong>{scans.filter(s=>s.status!=='complete').length}</strong></div>
          <div className="report-insight-coverage"><span><Monitor size={14}/> Viewport capture coverage</span><strong>{totalTested} / {totalWidths} captured</strong><ReportMeter value={totalTested} total={totalWidths} label="Workspace viewport capture coverage"/></div>
          <p className="report-help"><CircleAlert size={15}/> Report counts reflect the available evidence. Incomplete captures do not prove a page is defect-free.</p>
          <Link className="report-secondary" to="/review"><ClipboardCheck size={15}/> Review candidates <ChevronRight size={15}/></Link>
        </aside>
      </div>:<ReportEmpty message="Reports are created from scan evidence. Start with a scan or switch to the demo workspace to explore an example."/>}
    </section>
  </div>
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const svgCrop = (f: Finding) => {
  const m = maskRect(f); const W = Math.max(f.shot.width, f.target.rect.x + f.target.rect.w + 10); const H = f.shot.height
  const rc = (r: { x: number; y: number; w: number; h: number }, st: string) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" ${st}/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="240" role="img" aria-label="Annotated schematic of ${esc(f.title)}"><rect width="${W}" height="${H}" fill="#f1f5f9"/><rect width="${f.width}" height="${H}" fill="#fff"/>${rc(f.target.rect, 'fill="none" stroke="#2354d1" stroke-width="3" stroke-dasharray="8 4"')}${f.cover ? rc(f.cover.rect, 'fill="none" stroke="#914b00" stroke-width="3"') : ''}${m ? rc(m, 'fill="#b42318" fill-opacity=".45"') : ''}</svg>`
}

export function ReportView() {
  const { id } = useParams(); const { scans, findings, statusOf, mode, say, data } = useApp()
  const [sp, setSp] = useSearchParams()
  const scan = scans.find((s) => s.id === id?.replace('rep', 'scan'))
  const [title, setTitle] = useState(`Layout evidence report: ${scan?.run ?? ''}`)
  const [testUrl, setTestUrl] = useState(`${scan?.url ?? 'https://example.com/'}?token=abc123&utm_source=email#section`)
  const pred = sp.get('pred') ?? '', status = sp.get('status') ?? '', width = sp.get('w') ?? '', category = sp.get('type') ?? '', unstable = sp.get('unstable') === '1'
  const all = findings.filter((f) => f.scanId === scan?.id)
  const inc = useMemo(() => all.filter((f) => (!pred || f.prediction === pred) && (!status || statusOf(f.id) === status) && (!width || String(f.width) === width) && (!category || f.category === category) && (!unstable || f.unstable)), [all, pred, status, width, category, unstable, statusOf])
  if (!scan) return <div className="report-page"><ReportHeading detail/><section className="report-console"><ReportEmpty title="Report not found" message="This report is not available in the current workspace."/></section></div>
  const setF = (k: string, v: string) => setSp((p) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); return n }, { replace: true })
  const safeUrl = sanitizeUrl(scan.url).url, red = sanitizeUrl(testUrl)
  const incomplete = scan.widths.filter((w) => w.state !== 'ok').map((w) => `${w.width}: ${w.state}`)
  const testedList = scan.widths.filter((w) => w.state === 'ok').map((w) => w.width)
  const counts = { candidates: inc.length, harmful: inc.filter((f) => f.prediction === 'harmful').length, harmless: inc.filter((f) => f.prediction === 'harmless').length, uncertain: inc.filter((f) => f.prediction === 'uncertain').length,
    pending: inc.filter((f) => statusOf(f.id) === 'unreviewed').length, reviewed: inc.filter((f) => statusOf(f.id) !== 'unreviewed').length }
  const limitations = [`Only these widths were tested: ${testedList.join(', ')} CSS px. Untested widths are not covered and no claim is made about them.`, ...(incomplete.length ? [`Incomplete checks: ${incomplete.join('; ')}.`] : []), 'Predictions come from versioned rules; they are not reviewer decisions.', 'Journey-based severity is a provisional rubric, not trained AI or validated severity. Illustrative scenarios and reviewer-entered observations are not measured user-study data.', ...(mode === 'demo' ? ['Demo export: measurements are simulated and previews illustrative.'] : [])]
  const json = () => JSON.stringify({ schemaVersion: 'smartui-report/1', demo: mode === 'demo', title, generatedAt: new Date().toISOString(), run: { id: scan.id, label: scan.run, url: safeUrl, build: 'demo-build-024', browser: scan.browser, widths: testedList, incompleteChecks: incomplete,
    captureSettings: { fonts: 'waited', animations: 'reduced', masking: 'on' } }, filters: { prediction: pred || null, review: status || null, width: width || null, category: category || null, unstable }, counts, excluded: all.length - inc.length, limitations,
    findings: inc.map((f) => ({ id: f.id, title: f.title, width: f.width, category: f.category, prediction: f.prediction, review: statusOf(f.id), selector: f.target.selector, coveringSelector: f.cover?.selector ?? null, metrics: f.metrics.map((m) => ({ name: m.name, value: m.value, denominator: m.denominator, source: m.source })), reasons: f.reasons, missingEvidence: f.missing, reproduction: f.repro, coordinateUnits: 'css-px', journeySeverity: serializeSeverity(evidenceFor(data.journeyEvidence,f.id,mode==='demo')) })) }, null, 2)
  const severityHtml = (f: Finding) => {const e=evidenceFor(data.journeyEvidence,f.id,mode==='demo'), s=estimateSeverity(e);return `<h3>Journey-based severity</h3><p>${esc(e.source)} | ${esc(e.task||'Not recorded')} / ${esc(e.step||'Not recorded')}</p><p>Impact: ${esc(OUTCOME_LABEL[e.outcome])}. Recovery: ${esc(RECOVERY_LABEL[e.recovery])}. ${e.recovery==='workaround'?EFFORT_FIELDS.map(x=>`${esc(x.label)}: ${e[x.key]??'Unknown'}`).join('; '):''}</p><p>Severity estimate: ${esc(s.level)} ${s.score??'N/A'} / 100. ${esc(s.reason)}</p><p>${esc(e.note)}</p>`}
  const html = () => `<!doctype html><html lang="en"><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:860px;margin:24px auto;padding:0 16px;color:#132238}figure{break-inside:avoid;margin:0 0 16px;border:1px solid #dce3ed;border-radius:8px;padding:12px}code{font-family:ui-monospace,monospace}.demo{background:#e6edfb;padding:4px 8px;border-radius:6px}</style><h1>${esc(title)}</h1>${mode === 'demo' ? '<p class="demo">Demo export: simulated measurements, illustrative previews.</p>' : ''}<p>${esc(scan.run)} · <code>${esc(safeUrl)}</code> · ${esc(scan.browser)} · ${esc(fmtDate(scan.date))}</p><p>Widths tested: ${testedList.join(', ')}. Incomplete: ${esc(incomplete.join('; ') || 'none')}.</p><p>Candidates in this report: ${counts.candidates} (excluded by filters: ${all.length - inc.length}). Likely harmful ${counts.harmful}, likely harmless ${counts.harmless}, uncertain ${counts.uncertain}. Reviewed ${counts.reviewed}, pending ${counts.pending}.</p>${inc.map((f) => `<figure><h2>${esc(f.id)} · ${esc(f.title)}</h2>${svgCrop(f)}<p>${f.width} px · ${esc(f.category)} · prediction ${esc(f.prediction)} · review ${esc(statusOf(f.id))}</p><p>Target <code>${esc(f.target.selector)}</code>${f.cover ? ` ← <code>${esc(f.cover.selector)}</code>` : ''}</p><ul>${f.metrics.map((m) => `<li>${esc(m.name)}: ${pctText(m.value)} (${esc(m.denominator)})</li>`).join('')}</ul>${severityHtml(f)}<ol>${f.repro.map((r) => `<li>${esc(r)}</li>`).join('')}</ol></figure>`).join('')}<h2>Limitations</h2><ul>${limitations.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></html>`
  const prefix = mode === 'demo' ? 'DEMO-' : ''
  const harmPct=counts.candidates?counts.harmful/counts.candidates*100:0
  const safePct=counts.candidates?counts.harmless/counts.candidates*100:0
  const reviewedPct=percent(counts.reviewed,counts.candidates)
  const distribution=[{label:'Likely harmful',value:counts.harmful,tone:'harm'},{label:'Likely harmless',value:counts.harmless,tone:'safe'},{label:'Uncertain',value:counts.uncertain,tone:'uncertain'}]
  return (
    <div className="report-page report-detail-page">
      <ReportHeading detail>
        <button className="btn" onClick={()=>{download(`${prefix}${scan.id}.html`,'text/html',html());say('HTML downloaded')}}><FileCode2 size={16}/> HTML</button>
        <button className="btn" onClick={()=>{download(`${prefix}${scan.id}.json`,'application/json',json());say('JSON downloaded')}}><Code2 size={16}/> JSON</button>
        <button className="btn btn-primary" onClick={()=>window.print()}><Printer size={16}/> PDF (print)</button>
      </ReportHeading>
      <section className="report-console report-editor">
        <header className="report-console-head print:hidden"><div><span className="report-head-icon"><FileText size={22}/></span><div><h2>Report builder</h2><p>{scan.run} / Live preview of selected evidence</p></div></div><CaptureBadge scan={scan}/></header>
        <div className="report-workspace">
          <aside className="report-edit-sidebar print:hidden" aria-label="Report settings">
            <section className="report-glass report-config">
              <header className="report-section-head"><span className="report-small-icon"><Filter size={17}/></span><div><h3>Report configuration</h3><p>Customize the included evidence</p></div></header>
              <label className="report-input-label" htmlFor="rt">Report title</label><input id="rt" className="report-control" value={title} onChange={e=>setTitle(e.target.value)}/>
              <div className="report-config-divider"/>
              <div className="report-filter-title"><h4>Evidence filters</h4>{sp.toString()&&<button className="report-text-button" onClick={()=>setSp({})}>Clear all</button>}</div>
              <div className="report-filter-fields">
                <label><span>Prediction</span><select aria-label="Prediction" value={pred} onChange={e=>setF('pred',e.target.value)}><option value="">All predictions</option><option value="harmful">Likely harmful</option><option value="harmless">Likely harmless</option><option value="uncertain">Uncertain</option></select></label>
                <label><span>Review status</span><select aria-label="Review status" value={status} onChange={e=>setF('status',e.target.value)}><option value="">All decisions</option><option value="unreviewed">Pending</option><option value="harmful">Harmful</option><option value="harmless">Harmless</option><option value="uncertain">Uncertain</option></select></label>
                <label><span>Viewport width</span><select aria-label="Viewport width" value={width} onChange={e=>setF('w',e.target.value)}><option value="">All widths</option>{scan.widths.map(w=><option key={w.width} value={w.width}>{w.width} px</option>)}</select></label>
                <label><span>Defect category</span><select aria-label="Defect category" value={category} onChange={e=>setF('type',e.target.value)}><option value="">All defect types</option><option value="overlap">Overlap</option><option value="clipping">Clipping</option><option value="overflow">Horizontal overflow</option></select></label>
              </div>
              <label className="report-check"><input type="checkbox" checked={unstable} onChange={e=>setF('unstable',e.target.checked?'1':'')}/> Unstable capture only</label>
              <div className="report-filter-result" role="status"><div><span>Included findings</span><strong>{inc.length} / {all.length}</strong></div><ReportMeter value={inc.length} total={all.length} label="Included findings"/><small>{all.length-inc.length} excluded by current filters</small></div>
            </section>
            <section className="report-glass report-config">
              <header className="report-section-head"><span className="report-small-icon"><ShieldCheck size={18}/></span><div><h3>URL redaction preview</h3><p>Check how URL sanitization works</p></div></header>
              <label className="report-input-label" htmlFor="tu">Try a sample URL</label><input id="tu" className="report-control report-url-input" value={testUrl} onChange={e=>setTestUrl(e.target.value)}/>
              <div className="report-redaction-output"><span><ShieldCheck size={14}/> Exported form</span><strong>{red.url||'Invalid URL'}</strong></div>
              <p className="report-help">Removed parameters: {red.removed.join(', ')||'none'}. Fragments and credentials are always removed.</p>
              <p className="report-help">This preview does not change the scan URL in the report.</p>
            </section>
            <section className="report-glass report-export-info">
              <header className="report-section-head"><span className="report-small-icon"><Download size={18}/></span><div><h3>Export formats</h3><p>Use the controls above</p></div></header>
              <div><FileCode2 size={17}/><span><strong>HTML document</strong><small>Portable evidence report</small></span></div>
              <div><Code2 size={17}/><span><strong>JSON data</strong><small>Structured findings and metrics</small></span></div>
              <div><Printer size={17}/><span><strong>PDF via print</strong><small>Printable document preview</small></span></div>
            </section>
          </aside>
          <div className="report-preview-frame">
            <div className="report-preview-bar print:hidden"><span><FileText size={16}/> Report preview</span><span><span className="report-dot"/> Updates with filters</span></div>
            <article className="report-paper" aria-label="Report preview">
              <header className="report-paper-head">
                <div className="report-paper-brand"><span><Radar size={20}/></span><div><strong>SmartUI QA</strong><small>Layout evidence report</small></div></div>
                {mode==='demo'&&<span className="report-paper-demo">DEMO EVIDENCE</span>}
                <h2>{title||'Untitled report'}</h2>
                <p className="report-paper-url"><Globe2 size={15}/><span>{safeUrl}</span></p>
                <div className="report-paper-meta"><span><CalendarDays size={14}/> {fmtDate(scan.date)}</span><span><Monitor size={14}/> {scan.browser}</span><span>Build: demo-build-024</span></div>
                <p className="report-paper-settings">Capture settings: fonts awaited, animations reduced, masking on.</p>
              </header>
              {mode==='demo'&&<div className="report-paper-notice"><CircleAlert size={17}/><span>Demo report. Measurements are simulated, previews are illustrative, and predictions are rule-based.</span></div>}
              <section className="report-paper-section">
                <div className="report-paper-section-title"><h3>Executive summary</h3><span>{inc.length} included / {all.length} total</span></div>
                <div className="report-paper-stats">
                  <div><span>Candidates</span><strong>{counts.candidates}</strong></div><div className="paper-stat-harm"><span>Likely harmful</span><strong>{counts.harmful}</strong></div><div className="paper-stat-safe"><span>Reviewed</span><strong>{counts.reviewed}</strong></div><div className="paper-stat-warn"><span>Pending</span><strong>{counts.pending}</strong></div>
                </div>
                <div className="report-paper-charts">
                  <div className="report-paper-chart"><h4>Prediction breakdown</h4><div className="report-donut-layout"><div className="report-paper-donut" aria-hidden="true" style={{background:counts.candidates?`conic-gradient(#dc6874 0 ${harmPct}%,#35a68e ${harmPct}% ${harmPct+safePct}%,#dca043 0 100%)`:'#dce6eb'}}><div><strong>{counts.candidates}</strong><small>findings</small></div></div><ul>{distribution.map(d=><li key={d.label}><i className={`report-chart-${d.tone}`}/><span>{d.label}</span><strong>{d.value}</strong></li>)}</ul></div></div>
                  <div className="report-paper-chart"><h4>Review progress</h4><div className="report-paper-review"><strong>{counts.candidates?`${reviewedPct}%`:'N/A'}</strong><span>{counts.reviewed} / {counts.candidates} reviewed</span></div><ReportMeter value={counts.reviewed} total={counts.candidates} label="Included findings reviewed"/><p>{counts.pending} pending human review. Predictions are not reviewer decisions.</p></div>
                </div>
              </section>
              <section className="report-paper-section">
                <div className="report-paper-section-title"><h3>Viewport coverage</h3><span>{testedList.length} / {scan.widths.length} captured</span></div>
                <div className="report-coverage-grid">{scan.widths.map(w=><div className={`report-coverage-card report-coverage-${w.state}`} key={w.width}><Monitor size={19}/><strong>{w.width} x {w.height}</strong><span>{w.state==='ok'?'Captured':w.state==='untested'?'Not tested':w.state.charAt(0).toUpperCase()+w.state.slice(1)}</span></div>)}</div>
                {!!incomplete.length&&<p className="report-incomplete"><CircleAlert size={15}/> Incomplete checks: {incomplete.join('; ')}.</p>}
              </section>
              <section className="report-paper-section">
                <div className="report-paper-section-title"><h3>Finding evidence</h3><span>{inc.length} included</span></div>
                <div className="report-paper-findings">{inc.map(f=><article key={f.id} className="report-finding-card">
                  <div className="report-finding-head"><div><span>{f.id} / {f.width} px / {f.category}</span><h4>{f.title}</h4></div><div className="report-finding-badges"><PredictionBadge p={f.prediction}/><ReviewBadge d={statusOf(f.id)}/></div></div>
                  <div className="report-finding-body">
                    <div className="report-schematic"><div dangerouslySetInnerHTML={{__html:svgCrop(f)}}/><span>Annotated schematic</span></div>
                    <div className="report-finding-info"><p className="report-finding-summary">{f.summary}</p><div className="report-selector"><span>Target selector</span><code>{f.target.selector}</code></div><dl className="report-finding-metrics">{f.metrics.map(m=><div key={m.key}><dt>{m.name}</dt><dd>{pctText(m.value)}</dd><dd className="report-metric-denominator">{m.denominator}</dd></div>)}</dl>
                      <ResearchEvidenceSummary evidence={evidenceFor(data.journeyEvidence,f.id,mode==='demo')}/>
                      <Link className="report-finding-link print:hidden" to={`/scans/${f.scanId}/review/${f.id}`}>Open in Review <ArrowRight size={13}/></Link>
                    </div>
                  </div>
                </article>)}
                {!inc.length&&<div className="report-paper-empty"><FileText size={27}/><strong>No findings included</strong><p>{all.length?'No findings match the current filters.':'No candidates are recorded for this scan. Check viewport coverage and limitations before drawing conclusions.'}</p></div>}
                </div>
              </section>
              <section className="report-paper-section report-limitations">
                <h3><CircleAlert size={17}/> Limitations and interpretation</h3><ul>{limitations.map(l=><li key={l}>{l}</li>)}</ul>
              </section>
            </article>
          </div>
        </div>
      </section>
    </div>
  )
}