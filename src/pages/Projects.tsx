import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Archive, ArrowLeft, ArrowRight, ArrowUpRight, Bot, CheckCircle2, ChevronRight, CloudUpload, Code2, FolderKanban, Globe2, Layers3, Monitor, Pencil, Plus, RotateCcw, ScanLine, Search, ShieldAlert, Smartphone, Sparkles, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { Badge, Empty, PredictionBadge, fmtDate } from '../components/ui'
import { Thumb } from '../components/PagePreview'
import './Projects.css'
import ProjectSource, { type ProjectSourceSelection } from './ProjectSource'
import ProjectScreenshotEvidence from './ProjectScreenshotEvidence'
import { ResearchWorkflow, SeverityTag } from '../components/JourneyResearch'
import { evidenceFor } from '../lib/severity'
import ProjectLocalScanResults, { useProjectLocalScan } from './ProjectLocalScan'
import type { Project } from '../lib/fixtures'
import { parseViewports, validateTarget } from '../lib/validate'

function Form({ initial, onSave, onCancel }: { initial?: Project; onSave: (p: Omit<Project, 'id' | 'archived'>) => void; onCancel: () => void }) {
  const [v, setV] = useState({ name: initial?.name ?? '', origin: initial?.origin ?? '', env: initial?.env ?? 'Staging', viewports: initial?.viewports ?? '360×800, 390×844, 768×1024, 1024×768, 1440×900', build: initial?.build ?? '' })
  const [tried, setTried] = useState(false)
  const errs = { name: v.name.trim() ? '' : 'Name is required.', origin: validateTarget(v.origin) ?? '', viewports: parseViewports(v.viewports) ? '' : 'Enter unique sizes from 200 to 4000 CSS px, such as 390x844, 1440x900.' }
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value })
  return (
    <form className="panel project-form mb-5 grid gap-4 p-5 md:grid-cols-2" onSubmit={(e) => { e.preventDefault(); setTried(true); if (!Object.values(errs).some(Boolean)) onSave({ ...v, name: v.name.trim(), origin: new URL(v.origin).origin }) }} aria-label={initial ? 'Edit project' : 'New project'}>
      <div><label htmlFor="pn" className="font-medium">Display name</label><input id="pn" className="field" value={v.name} onChange={set('name')} aria-invalid={tried && !!errs.name} />{tried && errs.name && <p role="alert" className="meta !text-harm">{errs.name}</p>}</div>
      <div><label htmlFor="po" className="font-medium">Permitted origin</label><input id="po" className="field mono" placeholder="https://example.com" value={v.origin} onChange={set('origin')} aria-invalid={tried && !!errs.origin} />{tried && errs.origin && <p role="alert" className="meta !text-harm">{errs.origin}</p>}</div>
      <div><label htmlFor="pe" className="font-medium">Environment label</label><input id="pe" className="field" value={v.env} onChange={set('env')} /></div>
      <div><label htmlFor="pb" className="font-medium">Build tag (optional)</label><input id="pb" className="field mono" value={v.build} onChange={set('build')} /></div>
      <div className="md:col-span-2"><label htmlFor="pv" className="font-medium">Default viewport set</label><input id="pv" className="field mono" value={v.viewports} onChange={set('viewports')} aria-invalid={tried && !!errs.viewports} />{tried && errs.viewports && <p className="meta !text-harm" role="alert">{errs.viewports}</p>}</div>
      <div className="flex gap-2 md:col-span-2"><button className="btn btn-primary" type="submit">{initial ? 'Save changes' : 'Create project'}</button><button type="button" className="btn" onClick={onCancel}>Cancel</button></div>
    </form>
  )
}

const PREVIEW_STAGES = [
  { name: 'Prepare target', detail: 'Confirm project origin and selected viewports.' },
  { name: 'Browser capture', detail: 'Collect screenshot and DOM evidence at each viewport.' },
  { name: 'Detect UI problems', detail: 'Check visual overlaps, clipping, and horizontal overflow.' },
  { name: 'Verify evidence', detail: 'Compare layout geometry and available pixel evidence.' },
  { name: 'User journey impact', detail: 'Identify the affected task and completion outcome.' },
  { name: 'Recovery effort', detail: 'Record extra clicks, retries, scroll actions and time.' },
  { name: 'Severity prediction', detail: 'Combine task impact and recovery evidence using the prototype rubric.' },
  { name: 'Prepare review report', detail: 'Organize findings for human verification.' },
]

function ProjectWorkspace({ project, onSelect, projects = [] }: { project?: Project; onSelect?: (id: string) => void; projects?: Project[] }) {
  const { scans, findings, mode, statusOf, liveAvailable, data } = useApp()
  const runs = scans.filter(s => s.projectId === project?.id)
  const run = runs[0]
  const issues = findings.filter(f => f.scanId === run?.id)
  const harmful = issues.filter(f => f.prediction === 'harmful').length
  const pending = issues.filter(f => statusOf(f.id) === 'unreviewed').length
  const [step, setStep] = useState(-1)
  const [source, setSource] = useState<ProjectSourceSelection>({ fileName: null, fileKind: null, path: '', localUrl: null })
  const localScan = useProjectLocalScan(source.localUrl)
  const agentRef = useRef<HTMLElement>(null)
  const onSourceChange = useCallback((next: ProjectSourceSelection) => { setSource(next); setStep(-1) }, [])
  const [filter, setFilter] = useState<'all' | 'harmful' | 'pending'>('all')
  const working = step >= 0 && step < PREVIEW_STAGES.length
  const finished = step === PREVIEW_STAGES.length
  const isPreview = step >= 0
  const shown = issues.filter(f => filter === 'all' || (filter === 'harmful' ? f.prediction === 'harmful' : statusOf(f.id) === 'unreviewed'))
  const captureCount = run?.widths.filter(w => w.state === 'ok').length ?? 0
  const coverage = run?.widths.length ? Math.round(captureCount / run.widths.length * 100) : 0
  const viewportCount = source.localUrl ? 3 : project ? parseViewports(project.viewports)?.length ?? 0 : 5
  const canPreview = Boolean(source.localUrl || source.fileName || source.path || (project && !project.archived))
  const previewTarget = source.localUrl ?? source.fileName ?? (source.path || project?.origin || 'Choose a file or path')
  const sourceType = source.localUrl ? 'Localhost URL' : source.fileKind === 'screenshot' ? 'Screenshot' : source.fileKind === 'archive' ? 'Project archive' : source.path ? 'Local path reference' : project ? 'Saved project origin' : 'No source selected'
  const progress = finished ? 100 : working ? Math.round(step / PREVIEW_STAGES.length * 100) : 0
  const agentWorking = source.localUrl ? localScan.running : working
  const localReady = source.localUrl && localScan.ready
  function startPreview() {
    if (!canPreview) return
    setStep(0)
    agentRef.current?.scrollIntoView({ block: 'nearest', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }
  useEffect(() => {
    if (!working) return
    const t = window.setTimeout(() => setStep(s => s + 1), 850)
    return () => window.clearTimeout(t)
  }, [step, working])
  return (
    <section className="project-workstation" aria-label="Project AI QA workspace">
      <div className="project-workstation-head">
        <div className="project-workstation-title"><span className="project-head-icon"><ScanLine size={20}/></span><div><h2>Project analysis workspace</h2><p>{project ? project.name + ' / ' + project.env : 'Choose a source to preview the scan'}</p></div></div>
        <div className="project-workstation-actions">
          {onSelect && <label className="project-picker"><span className="sr-only">Select saved project (optional)</span><select className="field" value={project?.id ?? ''} onChange={e=>onSelect(e.target.value)} disabled={!projects.length}><option value="" disabled>Select project</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>}
          <span className="project-worker-status"><span className={(source.localUrl?Boolean(localReady):liveAvailable) ? 'status-dot online' : 'status-dot'}/>{source.localUrl?(localReady?'Local scanner ready':'Local scanner offline'):liveAvailable?'Worker reachable':'Worker disconnected'}</span>
        </div>
      </div>
      <div className="project-station-grid">
        <section className="project-station-panel project-source-panel" aria-labelledby="project-source-title">
          <header className="project-panel-heading project-source-heading"><span className="project-source-heading-icon"><CloudUpload size={27}/></span><div><h3 id="project-source-title">Project source</h3><p>Upload your project or add its path, then preview the scan here.</p></div></header>
          <ProjectSource scope={project ? mode+":"+project.id : undefined} onSourceChange={onSourceChange}/>
          <div className="project-source-footer project-direct-scan-footer">
            <div className="project-target project-preview-target"><ScanLine size={20}/><div className="min-w-0"><small>{sourceType}</small><strong title={previewTarget}>{previewTarget}</strong></div>{canPreview&&<CheckCircle2 size={17}/>}</div>
            <div className="project-source-stats"><div><Monitor size={15}/><strong>{viewportCount}</strong><span>Default viewports</span></div><div><Layers3 size={15}/><strong>{source.localUrl?4:3}</strong><span>Planned checks</span></div></div>
            {source.localUrl?<button type="button" className="project-action-primary project-direct-scan" disabled={!localReady} onClick={localScan.running?localScan.cancel:localScan.start}>{localScan.running?<X size={18}/>:<ScanLine size={18}/>} {localScan.running?'Cancel scan':localScan.result?'Scan again':'Scan localhost'} {!localScan.running&&<ArrowRight size={17}/>}</button>:<button type="button" className="project-action-primary project-direct-scan" disabled={!canPreview} onClick={working?()=>setStep(-1):startPreview}>{working?<X size={18}/>:<ScanLine size={18}/>} {working?'Cancel preview':finished?'Run preview again':'Preview UI scan'} {!working&&<ArrowRight size={17}/>}</button>}
          </div>
          {source.localUrl?<div className="project-scan-notice"><ShieldAlert size={16}/><div>{localReady?<><strong>Local scanner ready.</strong> Only scan your authorized test application. Screenshots and geometry checks run automatically at three viewports.</>:new URL(source.localUrl).protocol==='https:'?<><strong>HTTPS manual evidence only.</strong> The read-only worker accepts HTTP loopback URLs. Use Capture Tab below for HTTPS.</>:localScan.status===null?<span>Checking the local scanner…</span>:<><strong>{localScan.status.allowedOrigin?'Local scanner unavailable for this URL.':'Local scanner is not enabled.'}</strong><p>Start SmartUI QA with the permitted origin in PowerShell:</p><code className="project-local-start-command">$env:SMARTUI_LOCAL_TARGET="{new URL(source.localUrl).origin}"; npm run dev</code><p>Open SmartUI QA on localhost and enter the same URL. Chrome or Edge must be installed.</p></>}</div></div>:<p className="project-scan-notice"><ShieldAlert size={16}/><span><strong>Archive preview only.</strong> Enter your running localhost URL to scan a real page. Uploaded archives are not executed or automatically deployed.</span></p>}
        </section>
        <section ref={agentRef} className="project-station-panel project-agent-panel" aria-label="Scan preview status">
          <header className="project-panel-heading"><Bot size={17}/><div><h3>QA scan agent</h3><p>{source.localUrl?(localScan.running?'Local browser scan in progress':localScan.result?'Local scan finished':'Waiting for local scan'):working?'Workflow preview in progress':finished?'Workflow preview complete':'Ready for a scan preview'}</p></div><span className={`project-agent-badge ${agentWorking ? 'agent-processing' : ''}`}><span className="status-dot online"/>{agentWorking?'Working':source.localUrl&&localScan.result||!source.localUrl&&finished?'Finished':'Standby'}</span></header>
          <div className={`project-agent-visual ${agentWorking ? 'bot-working' : ''}`} aria-hidden="true">
            <div className="project-agent-grid"/><div className="bot-orbit bot-orbit-outer"/><div className="bot-orbit bot-orbit-inner"/><div className="bot-radar"/>
            <div className="qa-bot"><span className="bot-antenna"/><span className="bot-ear bot-ear-left"/><span className="bot-ear bot-ear-right"/><div className="bot-head"><div className="bot-face"><span className="bot-eye"/><span className="bot-eye"/><span className="bot-smile"/></div><span className="bot-head-line"/></div><span className="bot-body-glow"/></div>
            <span className="agent-node agent-node-left"/><span className="agent-node agent-node-right"/>
            <div className="agent-visual-label">SMARTUI / QA AGENT</div>
          </div>
          <div className="project-agent-message" role="status"><Sparkles size={14}/>{source.localUrl?(localScan.running?'Inspecting layouts and capturing screenshots…':localScan.result?'Local scan finished. Review the actual captures and candidates in UI Scan Results.':localScan.error||'Start a scan to inspect your localhost application.'):working?'Preview: '+PREVIEW_STAGES[step].detail:finished?'Preview complete. No new findings were generated.':'Choose a project source above and select Preview UI scan.'}</div>
          {source.localUrl?<div className="project-preview-progress"><div><span>{localScan.running?'Browser scan running':localScan.result?'Scan finished':localReady?'Ready':'Scanner offline'}</span>{localScan.running&&<span className="project-live-spinner"/>}</div><small>Automatic viewport inspection and capture; no manual configuration steps.</small></div>:<div className="project-preview-progress">
            <div><span>{working ? PREVIEW_STAGES[step].name : finished ? 'Preview finished' : 'Waiting to start'}</span><strong>{progress}%</strong></div>
            <div className="project-preview-progress-track" role="progressbar" aria-label="Workflow preview progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{width:progress+'%'}}/></div>
            <small>{isPreview ? 'Simulated workflow progress, not a live scan.' : 'Automatic preview; no configuration steps to fill.'}</small>
          </div>}
          {!source.localUrl&&isPreview&&<button type="button" className="project-preview-btn" onClick={()=>setStep(-1)}>{working?<X size={16}/>:<RotateCcw size={16}/>} {working?'Cancel preview':'Reset preview'}</button>}
        </section>
        <section className="project-station-panel project-issues-panel">
          <header className="project-panel-heading"><ShieldAlert size={17}/><div><h3>UI scan results</h3><p>Screenshot evidence and recorded findings</p></div></header>
          {source.localUrl&&<ProjectLocalScanResults result={localScan.result} running={localScan.running} error={localScan.error}/>}
          <ProjectScreenshotEvidence targetUrl={source.localUrl}/>
          <div className="project-recorded-heading"><div><h4>Recorded UI issues</h4><p>{run ? mode==='demo'?'Existing demo scan':'Previously recorded findings':'No recorded scan'}</p></div><span className="project-issue-count">{issues.length}</span></div>
          {run&&<p className="project-recorded-note"><ShieldAlert size={15}/> Recorded results from {run.run}; not findings from the current upload or preview.</p>}
          <div className="project-issue-metrics"><button type="button" aria-pressed={filter==='all'} onClick={()=>setFilter('all')}><strong>{issues.length}</strong><span>All</span></button><button type="button" className="issue-harmful-stat" aria-pressed={filter==='harmful'} onClick={()=>setFilter('harmful')}><strong>{harmful}</strong><span>Likely harmful</span></button><button type="button" className="issue-pending-stat" aria-pressed={filter==='pending'} onClick={()=>setFilter('pending')}><strong>{pending}</strong><span>Pending</span></button></div>
          <div className="project-issues-list">
            {shown.length ? shown.map(f=><Link key={f.id} to={`/scans/${f.scanId}/review/${f.id}`} className="project-issue-item"><div className="project-issue-thumb"><Thumb f={f} size={58}/></div><div className="project-issue-info"><strong>{f.title}</strong><span className="project-issue-meta">{f.id} · {f.width}px · {f.category}</span><PredictionBadge p={f.prediction}/><SeverityTag evidence={evidenceFor(data.journeyEvidence,f.id,mode==='demo')}/></div><ChevronRight size={14}/></Link>) : <div className="project-no-issues"><span><Search size={26}/></span><strong>{issues.length ? 'No matching issues' : 'No recorded findings yet'}</strong><p>{issues.length ? 'Choose another filter.' : 'A live scan engine is required to generate new findings.'}</p></div>}
          </div>
          <div className="project-coverage"><div><span>Capture coverage</span><strong>{run ? coverage+'%' : '—'}</strong></div><div className="project-coverage-track"><span style={{width:`${coverage}%`}}/></div><small>{run ? `${captureCount}/${run.widths.length} viewports · ${run.run}` : 'No capture recorded'}</small></div>
          {run && <Link className="project-action-secondary" to={`/scans/${run.id}/results`}>View scan evidence <ArrowRight size={15}/></Link>}
        </section>
      </div>
    </section>
  )
}

export function ProjectList() {
  const { data, update, projectCreate, say, scans, mode } = useApp()
  const [sp, setSp] = useSearchParams()
  const [edit, setEdit] = useState<string | null>(null)
  const [confirm, setConfirm] = useState<string | null>(null)
  const [showArchived, setShowArchived] = useState(false)
  const [query, setQuery] = useState('')
  const [selectedId,setSelectedId] = useState('')
  const active = data.projects.filter(p=>!p.archived)
  const selected = active.find(p=>p.id===selectedId) ?? active[0]
  const list = data.projects.filter(p=>p.archived===showArchived && (p.name+' '+p.origin+' '+p.env).toLowerCase().includes(query.trim().toLowerCase()))
  const editing = data.projects.find(p=>p.id===edit)
  function create() { setEdit(null); setSp({new:'1'}) }
  function archive(p:Project) { void update(d=>({...d,projects:d.projects.map(x=>x.id===p.id?{...x,archived:true}:x)}));setConfirm(null);say('Project archived') }
  return (
    <div className="projects-page">
      <header className="project-page-heading"><div><div className="project-kicker"><FolderKanban size={14}/> Project workspace</div><h1>Projects</h1><p>Manage application targets and investigate UI quality in one workspace.</p></div><button className="btn btn-primary" onClick={create}><Plus size={17}/> New project</button></header>
      {sp.get('new') && <Form onCancel={()=>setSp({})} onSave={p=>{projectCreate(p);setSp({});say('Project created')}}/>}
      {editing && <Form key={editing.id} initial={editing} onCancel={()=>setEdit(null)} onSave={p=>{void update(d=>({...d,projects:d.projects.map(x=>x.id===edit?{...x,...p}:x)}));setEdit(null);say('Project saved')}}/>}
      <ProjectWorkspace key={mode+':'+(selected?.id??'none')} project={selected} projects={active} onSelect={setSelectedId}/>
      <ResearchWorkflow planned/>
      <section className="project-directory">
        <div className="project-directory-head"><div><h2>Project directory <span>{data.projects.length}</span></h2><p>Choose a target to focus its analysis workspace.</p></div><div className="project-directory-tools"><div className="project-search"><Search size={15}/><input aria-label="Search projects" placeholder="Search projects" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="project-directory-tabs" role="group" aria-label="Project status"><button aria-pressed={!showArchived} onClick={()=>setShowArchived(false)}>Active <span>{active.length}</span></button><button aria-pressed={showArchived} onClick={()=>setShowArchived(true)}>Archived <span>{data.projects.length-active.length}</span></button></div></div></div>
        {!list.length ? <Empty title={query ? 'No matching projects' : showArchived ? 'No archived projects' : 'No projects yet'} actions={query ? <button className="btn" onClick={()=>setQuery('')}>Clear search</button> : !showArchived ? <button className="btn btn-primary" onClick={create}>New project</button> : undefined}>A project stores a permitted origin and default viewports for scans.</Empty> : <div className="project-directory-grid">{list.map(p=>{
          const runs=scans.filter(s=>s.projectId===p.id)
          return <article key={p.id} className={`panel project-directory-card ${selected?.id===p.id?'is-selected':''}`}><div className="project-card-top"><span className="project-card-icon"><Globe2 size={22}/></span><div className="min-w-0 flex-1"><Link className="project-card-name" to={`/projects/${p.id}`}>{p.name}</Link><span className="project-card-origin" title={p.origin}>{p.origin}</span></div><Badge tone={p.archived?'neutral':'primary'}>{p.archived?'Archived':p.env}</Badge></div><div className="project-card-details"><span><Monitor size={15}/>{parseViewports(p.viewports)?.length??0} viewports</span><span><ScanLine size={15}/>{runs.length} scans</span><span><Code2 size={15}/>{p.build||'No build tag'}</span></div><div className="project-card-actions">{!p.archived && <button className="btn btn-sm" onClick={()=>setSelectedId(p.id)} aria-pressed={selected?.id===p.id} disabled={selected?.id===p.id}>{selected?.id===p.id?<><CheckCircle2 size={14}/> Selected</>:<><ScanLine size={14}/> Select</>}</button>}<Link className="btn btn-sm" to={`/projects/${p.id}`}>Open <ArrowUpRight size={14}/></Link><button className="btn btn-sm" onClick={()=>{setSp({});setEdit(p.id)}} aria-label={`Edit ${p.name}`}><Pencil size={14}/> Edit</button>{p.archived?<button className="btn btn-sm" onClick={()=>{void update(d=>({...d,projects:d.projects.map(x=>x.id===p.id?{...x,archived:false}:x)}));say('Project restored')}}><RotateCcw size={14}/> Restore</button>:<button className="btn btn-sm" onClick={()=>setConfirm(p.id)} aria-label={`Archive ${p.name}`}><Archive size={14}/></button>}</div>{confirm===p.id&&<div className="project-archive-confirm"><span>Archive {p.name}?</span><button className="btn btn-sm !text-harm" onClick={()=>archive(p)}>Confirm archive</button><button className="btn btn-sm" onClick={()=>setConfirm(null)}>Keep</button></div>}</article>
        })}</div>}
      </section>
    </div>
  )
}

export function ProjectDetail() {
  const { id } = useParams()
  const { data, scans, mode } = useApp()
  const p=data.projects.find(x=>x.id===id)
  if (!p) return <Empty title="Project not found" actions={<Link className="btn" to="/projects">All projects</Link>}/>
  const runs=scans.filter(s=>s.projectId===p.id)
  const lastOk=runs.find(s=>s.widths.some(w=>w.state==='ok'))
  return <div className="projects-page"><Link to="/projects" className="project-back"><ArrowLeft size={15}/> All projects</Link><header className="project-page-heading"><div><div className="project-kicker"><FolderKanban size={14}/> {p.archived?'Archived project':'Project workspace'}</div><h1>{p.name}</h1><p>{p.origin}</p></div>{p.archived&&<Badge tone="neutral">Archived</Badge>}</header>
    <ProjectWorkspace key={mode+':'+p.id} project={p}/>
    <ResearchWorkflow planned/>
    <div className="project-detail-grid"><section className="panel project-detail-panel"><h2>Project configuration</h2><dl>{([['Environment',p.env],['Build tag',p.build||'Not set'],['Last successful capture',lastOk?fmtDate(lastOk.date):'None yet']] as const).map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl><h3>Default viewports</h3><div className="project-viewport-list">{parseViewports(p.viewports)?.map(v=><span key={v.w+'x'+v.h}>{v.w<600?<Smartphone size={14}/>:<Monitor size={14}/>} {v.w} × {v.h}</span>)??<span>No valid viewport set</span>}</div></section>
    <section className="panel project-detail-panel"><h2>Run history</h2>{runs.length?<div className="project-run-list">{runs.map(s=><div key={s.id} className="project-run-row"><span className="project-run-icon"><ScanLine size={19}/></span><div className="min-w-0 flex-1"><Link to={`/scans/${s.id}`} className="font-semibold">{s.run}</Link><span className="meta block">{fmtDate(s.date)}</span></div><Badge tone={s.status==='partial'?'warn':s.status==='complete'?'ok':'primary'}>{s.status}</Badge><div className="project-run-actions"><Link className="btn btn-sm" to={`/scans/${s.id}/results`}>Results</Link><Link className="btn btn-sm" to={`/reports/${s.id.replace('scan','rep')}`}>Report</Link></div></div>)}</div>:<p className="text-muted mt-3">Run history appears after the first scan.</p>}</section></div>
  </div>
}
