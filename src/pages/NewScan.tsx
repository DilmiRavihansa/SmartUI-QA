import { ResearchWorkflow } from '../components/JourneyResearch'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Bot, Camera, CheckCircle2, ChevronRight, CircleAlert, Code2, Crosshair, Globe2, LayoutDashboard, Layers3, ListTree, LockKeyhole, Monitor, MoveHorizontal, Radar, ScanLine, Scissors, ShieldCheck, Smartphone, Tablet, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { parseViewports, validateTarget, type Viewport } from '../lib/validate'
import { Thumb } from '../components/PagePreview'
import { PredictionBadge } from '../components/ui'
import './Scans.css'
import './NewScan.css'

const PRESETS: Viewport[] = [[360,800],[390,844],[768,1024],[1024,768],[1440,900]].map(([w,h])=>({w,h,on:true}))
const SCOPES = [
  { value:'all', label:'All screens', detail:'Mobile, tablet & desktop', icon:Layers3 },
  { value:'mobile', label:'Mobile web', detail:'Phone viewports', icon:Smartphone },
  { value:'desktop', label:'Desktop web', detail:'Laptop & desktop', icon:Monitor },
] as const
type Scope = typeof SCOPES[number]['value']
const CHECKS = [
  { name:'Element overlap', icon:Layers3 },
  { name:'Clipped content', icon:Scissors },
  { name:'Horizontal overflow', icon:MoveHorizontal },
  { name:'Page errors', icon:Code2 },
] as const
const WORKFLOW = [
  { title:'Validate target', detail:'Review the entered URL and authorized origin.', icon:ShieldCheck },
  { title:'Discover application pages', detail:'Plan same-origin route and link discovery.', icon:Globe2 },
  { title:'Identify page sections', detail:'Plan layout and component inspection per page.', icon:ListTree },
  { title:'Detect UI issues', detail:'Plan geometry and page-error checks across viewports.', icon:Crosshair },
  { title:'Capture screenshot evidence', detail:'Plan automatic screenshots and defect locations.', icon:Camera },
  { title:'Assess user journey impact', detail:'Plan task and affected step analysis.', icon:ListTree },
  { title:'Measure recovery effort', detail:'Plan comparison of extra clicks, retries, scrolls and task time.', icon:Crosshair },
  { title:'Predict severity', detail:'Combine journey impact and recovery effort; unmeasured inputs remain unknown.', icon:Bot },
  { title:'Organize scan results', detail:'Plan page, section, issue and evidence grouping.', icon:LayoutDashboard },
] as const

function devicesFor(scope:Scope, defaults:Viewport[]):Viewport[]{
  const choose=(v:Viewport)=>scope==='all'||(scope==='mobile'?v.w<600:v.w>=900)
  const selected=defaults.filter(choose)
  return selected.length?selected:PRESETS.filter(choose)
}
function DeviceIcon({width,size=17}:{width:number;size?:number}){const Icon=width<600?Smartphone:width<900?Tablet:Monitor;return <Icon size={size}/>}

export default function NewScan(){
  const {mode,data,scans,findings}=useApp()
  const [params]=useSearchParams()
  const requestedProject=params.get('project')
  const projects=data.projects.filter(p=>!p.archived)
  const initial=projects.find(p=>p.id===requestedProject)
  const [projectId,setProjectId]=useState(initial?.id??'')
  const [url,setUrl]=useState(initial?.origin??'')
  const [auth,setAuth]=useState(false)
  const [scope,setScope]=useState<Scope>('all')
  const [touched,setTouched]=useState(false)
  const [phase,setPhase]=useState(-1)
  const project=projects.find(p=>p.id===projectId)
  const urlError=validateTarget(url)
  const originMismatch=Boolean(!urlError&&project&&(validateTarget(project.origin)!==null||new URL(url).origin!==new URL(project.origin).origin))
  const targetError=urlError??(originMismatch?'The URL must match the selected project’s permitted origin.':null)
  const ready=!targetError&&auth
  const viewports=devicesFor(scope,parseViewports(project?.viewports??'')??PRESETS)
  const running=phase>=0&&phase<WORKFLOW.length
  const completed=phase===WORKFLOW.length
  const progress=completed?100:running?Math.round(phase/WORKFLOW.length*100):0
  const targetUrl=targetError?null:url.trim()
  const recordedScans=mode==='demo'?scans.slice(0,2):[]
  useEffect(()=>{
    const p=projects.find(item=>item.id===requestedProject)
    setProjectId(p?.id??'');setUrl(p?.origin??'');setScope('all');setTouched(false);setAuth(false);setPhase(-1)
  },[mode,requestedProject])
  useEffect(()=>{
    if(!running)return
    const timeout=window.setTimeout(()=>setPhase(p=>Math.min(WORKFLOW.length,p+1)),700)
    return()=>window.clearTimeout(timeout)
  },[phase,running])
  function selectProject(id:string){
    const p=projects.find(item=>item.id===id)
    setProjectId(id);if(p)setUrl(p.origin);setAuth(false);setTouched(false);setPhase(-1)
  }
  function start(){setTouched(true);if(ready)setPhase(0)}
  return <div className="scan-page newscan-page">
    <header className="scan-page-heading"><div className="min-w-0"><Link to="/scans" className="scan-back"><ArrowLeft size={14}/> All scans</Link><div className="scan-kicker"><Radar size={14}/> Scan operations</div><h1>New scan</h1><p>Plan a scan of a running web application across pages, sections and responsive devices.</p></div></header>
    <section className="newscan-workspace" aria-label="URL scan command center">
      <header className="newscan-workspace-head"><div className="newscan-workspace-title"><span className="newscan-title-icon"><ScanLine size={24}/></span><div><h2>Application scan</h2><p>Enter your authorized live website or mobile web application URL.</p></div></div><span className="newscan-workspace-phase"><span className="newscan-phase-dot"/> Frontend preview</span></header>
      <div className="newscan-url-grid">
        <form className="newscan-panel newscan-url-panel" onSubmit={e=>{e.preventDefault();if(running)setPhase(-1);else start()}} aria-label="Application scan URL">
          <div className="newscan-panel-title"><span className="newscan-panel-icon"><Globe2 size={23}/></span><div><h3>Application URL</h3><p>Running application only</p></div></div>
          <div className="newscan-field-group"><label htmlFor="scan-url">Website or mobile web URL</label><div className={`newscan-input-shell ${touched&&targetError?'newscan-invalid':''}`}><Globe2 size={19}/><input id="scan-url" inputMode="url" placeholder="https://your-application.com" value={url} disabled={running} onChange={e=>{setUrl(e.target.value);setAuth(false);setTouched(false);setPhase(-1)}} onBlur={()=>setTouched(true)} aria-invalid={touched&&!!targetError} aria-describedby="scan-url-help" spellCheck={false} autoComplete="off"/></div><p id="scan-url-help" className={touched&&targetError?'newscan-error':'newscan-help'}>{touched&&targetError?targetError:'Use a public HTTP or HTTPS URL. Native mobile app packages and private/internal URLs are not supported here.'}</p></div>
          <fieldset className="newscan-scope"><legend>Responsive scan coverage</legend><div>{SCOPES.map(s=><button key={s.value} type="button" aria-pressed={scope===s.value} disabled={running} onClick={()=>{setScope(s.value);setPhase(-1)}}><s.icon size={22}/><strong>{s.label}</strong><small>{s.detail}</small></button>)}</div></fieldset>
          <div className="newscan-viewport-chips" aria-label="Planned viewports">{viewports.map(v=><span key={v.w+'x'+v.h}><DeviceIcon width={v.w}/>{v.w} × {v.h}</span>)}</div>
          {projects.length>0&&<details className="newscan-optional-project" open={projectId?true:undefined}><summary>Saved project (optional)</summary><div><label htmlFor="scan-project">Associate with a permitted origin</label><div className="newscan-input-shell"><Layers3 size={16}/><select id="scan-project" value={projectId} disabled={running} onChange={e=>selectProject(e.target.value)}><option value="">No saved project — preview only</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div>{project&&<p className="newscan-help"><LockKeyhole size={13}/> {project.origin}</p>}</div></details>}
          <label className={`newscan-auth-card ${auth?'newscan-authorized':''}`}><span className="newscan-auth-icon"><ShieldCheck size={23}/></span><span><strong>Authorized application</strong><small>I own this application or have permission to test it.</small></span><input type="checkbox" checked={auth} disabled={running} onChange={e=>{setAuth(e.target.checked);setPhase(-1)}}/></label>
          <div className="newscan-url-footer"><button type="submit" className="newscan-primary-button" disabled={!running&&!ready}>{running?<X size={19}/>:<ScanLine size={19}/>} {running?'Cancel preview':completed?'Preview scan again':'Preview full application scan'}{!running&&<ArrowRight size={18}/>}</button><p className="newscan-help">{running?'Preview runs automatically; no configuration steps to fill.':!ready?'Enter a valid URL and confirm authorization.':'Valid target. Live page discovery and capture require a connected scanner.'}</p></div>
        </form>
        <aside className="newscan-panel newscan-summary" aria-label="Scan workflow preview">
          <div className="newscan-panel-title"><span className="newscan-panel-icon"><Bot size={22}/></span><div><h3>QA analysis agent</h3><p>{running?'Workflow preview active':completed?'Preview completed':'Waiting for application URL'}</p></div></div>
          <div className={`newscan-readiness-stage ${running?'newscan-agent-active':''}`} aria-hidden="true"><div className="newscan-radar-grid"/><div className="newscan-radar-orbit"/><div className="newscan-radar-ticks"/><div className="newscan-readiness-ring" style={{background:`conic-gradient(var(--qa-tone-8cebf5, #8cebf5) ${progress}%,var(--qa-tone-234b60, #234b60) 0)`}}><div><Bot size={34}/><strong>{progress}<small>%</small></strong><span>PREVIEW PROGRESS</span></div></div></div>
          <p className="newscan-agent-message" role="status">{running?WORKFLOW[phase].detail:completed?'Preview finished. No application pages were scanned and no screenshots were captured.':'Ready to preview an authorized application scan.'}</p>
          <div className="newscan-workflow-progress" role="progressbar" aria-label="Simulated workflow progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width:progress+'%'}}/></div>
          <ul className="newscan-automatic-phases" aria-label="Automatic workflow preview">{WORKFLOW.map((stage,i)=>{const active=running&&i===phase,done=phase>i;return <li key={stage.title} className={active?'newscan-phase-active':done?'newscan-phase-done':''}><span>{done?<CheckCircle2 size={16}/>:<stage.icon size={16}/>}</span><strong>{stage.title}</strong><small>{active?'Previewing':done?'Previewed':'Planned'}</small></li>})}</ul>
        </aside>
      </div>
      <div className="newscan-worker-warning"><CircleAlert size={19}/><div><strong>Frontend-only scan preview</strong><p>The browser cannot crawl, inspect or automatically screenshot arbitrary external websites across origins. This page does not send the URL to a scanner or generate live findings. Existing recorded demo findings remain separate.</p></div></div>
      <ResearchWorkflow planned/>
      <section className="newscan-results" aria-label="Application UI scan results">
        <header className="newscan-results-heading"><div><h2>UI scan results</h2><p>Page and section discovery, UI problems, and associated screenshot evidence.</p></div><span className="newscan-result-state">{completed?'Preview only — no live results':running?'Preview in progress':'Awaiting live scan'}</span></header>
        <div className="newscan-result-grid">
          <section className="newscan-panel newscan-result-panel"><div className="newscan-panel-title"><span className="newscan-panel-icon"><ListTree size={20}/></span><div><h3>Pages &amp; sections</h3><p>Automatic discovery plan</p></div></div><div className="newscan-result-metric"><strong>—</strong><span>Discovered pages</span></div><div className="newscan-target-row"><Globe2 size={17}/><div><strong>Requested entry page</strong><span title={targetUrl??undefined}>{targetUrl??'Enter an application URL'}</span></div></div><div className="newscan-empty-result"><ListTree size={25}/><strong>No routes or sections discovered</strong><p>Discovered page URLs and section names will appear after a real scan.</p></div></section>
          <section className="newscan-panel newscan-result-panel"><div className="newscan-panel-title"><span className="newscan-panel-icon"><Crosshair size={20}/></span><div><h3>UI bugs &amp; errors</h3><p>Planned defect categories</p></div></div><div className="newscan-result-metric"><strong>—</strong><span>Detected issues</span></div><div className="newscan-check-categories">{CHECKS.map(c=><div key={c.name}><c.icon size={17}/><span>{c.name}</span><small>Not tested</small></div>)}</div><div className="newscan-empty-result"><Crosshair size={25}/><strong>No new findings available</strong><p>Live issues will be linked to their affected page, section and viewport.</p></div></section>
          <section className="newscan-panel newscan-result-panel"><div className="newscan-panel-title"><span className="newscan-panel-icon"><Camera size={20}/></span><div><h3>Screenshot evidence</h3><p>Automatic capture plan</p></div></div><div className="newscan-result-metric"><strong>—</strong><span>Captured screenshots</span></div><div className="newscan-capture-placeholder"><Camera size={32}/><strong>No screenshot captured</strong><span>Live captures and highlighted issue locations will appear here.</span></div><div className="newscan-capture-queue">{viewports.map(v=><span key={v.w+'x'+v.h}><DeviceIcon width={v.w}/>{v.w} × {v.h}<small>Pending capture</small></span>)}</div></section>
        </div>
      </section>
      {recordedScans.length>0&&<details className="newscan-demo-examples"><summary><span><LayoutDashboard size={18}/> Recorded demo examples — separate from the entered URL</span><ChevronRight size={17}/></summary><div className="newscan-demo-body"><p>These are seeded example pages with simulated measurements and illustrative previews, not results from this scan.</p><div className="newscan-demo-pages">{recordedScans.map(scan=>{const issues=findings.filter(f=>f.scanId===scan.id);return <article key={scan.id}><header><div><strong>{scan.run} / Demo page</strong><span>{scan.url}</span></div><Link to={`/scans/${scan.id}/results`}>View results <ArrowRight size={13}/></Link></header>{issues.slice(0,4).map(f=><Link key={f.id} to={`/scans/${scan.id}/review/${f.id}`} className="newscan-demo-finding"><Thumb f={f} size={48}/><div><strong>{f.title}</strong><small>{f.target.label} / {f.width}px</small><PredictionBadge p={f.prediction}/></div><ChevronRight size={16}/></Link>)}{issues.length===0&&<p>No recorded findings for this demo page.</p>}</article>})}</div></div></details>}
    </section>
  </div>
}
