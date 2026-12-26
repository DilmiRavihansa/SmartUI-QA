import { useEffect, useRef, useState, type DragEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronRight, CircleAlert, CloudUpload, Crosshair, FileImage, Globe2, Laptop, Layers3, LockKeyhole, Monitor, MoveHorizontal, Plus, Radar, ScanLine, Scissors, Settings2, ShieldCheck, Smartphone, Tablet, Trash2, X } from 'lucide-react'
import { useApp } from '../lib/store'
import { parseViewports, validateTarget, type Viewport } from '../lib/validate'
import './Scans.css'
import './NewScan.css'

const PRESETS: Viewport[] = [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900]].map(([w, h]) => ({ w, h, on: true }))
const STEPS = [
  { title: 'Target', description: 'Project and page URL', icon: Globe2 },
  { title: 'Viewports', description: 'Responsive device sizes', icon: Monitor },
  { title: 'Detection', description: 'QA checks and options', icon: Settings2 },
]
const CHECKS = [
  { key: 'overlap', title: 'Element overlap', description: 'Find components that intersect and may obstruct content.', icon: Layers3 },
  { key: 'clipping', title: 'Content clipping', description: 'Find content cut off by its container or viewport.', icon: Scissors },
  { key: 'overflow', title: 'Horizontal overflow', description: 'Find content that extends beyond horizontal boundaries.', icon: MoveHorizontal },
] as const

function DeviceIcon({ width, size=23 }: {width:number;size?:number}) {
  const Icon=width<600?Smartphone:width<900?Tablet:width<1200?Laptop:Monitor
  return <Icon size={size} strokeWidth={1.65}/>
}
function DeviceLabel({ width }: {width:number}) {
  return <>{width<600?'Mobile':width<900?'Tablet':width<1200?'Laptop':'Desktop'}</>
}

export default function NewScan() {
  const { liveAvailable, data, mode } = useApp()
  const [params] = useSearchParams()
  const projects = data.projects.filter((p) => !p.archived)
  const [projectId, setProjectId] = useState(params.get('project') ?? projects[0]?.id ?? '')
  const project = projects.find((p) => p.id === projectId)
  const [step, setStep] = useState(0)
  const [url, setUrl] = useState(project?.origin ?? '')
  const [auth, setAuth] = useState(false)
  const [touched, setTouched] = useState(false)
  const [vps, setVps] = useState<Viewport[]>(parseViewports(project?.viewports ?? '') ?? PRESETS)
  const [cw, setCw] = useState('')
  const [ch, setCh] = useState('')
  const [checks, setChecks] = useState({ overlap: true, clipping: true, overflow: true })
  const [settle, setSettle] = useState(500)
  const [img, setImg] = useState<string | null>(null)
  const [imageName,setImageName] = useState('')
  const [imageError,setImageError] = useState('')
  const [dragging,setDragging] = useState(false)
  const imageInput=useRef<HTMLInputElement>(null)
  useEffect(() => () => { if (img) URL.revokeObjectURL(img) }, [img])
  useEffect(() => {
    const next = projects.find((p) => p.id === params.get('project')) ?? projects[0]
    setProjectId(next?.id ?? '')
    setUrl(next?.origin ?? '')
    setVps(parseViewports(next?.viewports ?? '') ?? PRESETS)
    setStep(0)
    setAuth(false)
    setTouched(false)
  }, [mode])
  const urlErr = validateTarget(url)
  const originMismatch = !urlErr && project && (validateTarget(project.origin) !== null || new URL(url).origin !== new URL(project.origin).origin)
  const dup = vps.some((a, i) => vps.findIndex((b) => b.w === a.w && b.h === a.h) !== i)
  const bad = vps.some((v) => !(Number.isInteger(v.w) && Number.isInteger(v.h) && v.w >= 200 && v.w <= 4000 && v.h >= 200 && v.h <= 4000))
  const active = vps.filter((v) => v.on)
  const stepErr = [urlErr ?? (!project ? 'Select an active project first.' : originMismatch ? 'Page URL must match the permitted project origin.' : !auth ? 'Confirm you are authorized to scan this page.' : null), dup ? 'Two viewports are identical.' : bad ? 'Sizes must be whole numbers from 200 to 4000 CSS px.' : !active.length ? 'Select at least one viewport.' : null, !Object.values(checks).some(Boolean) ? 'Enable at least one check.' : !Number.isInteger(settle) || settle < 100 || settle > 5000 ? 'Layout settle limit must be 100 to 5000 ms.' : null]
  const readyCount=stepErr.filter(e=>!e).length
  const readyPct=Math.round(readyCount/3*100)
  const enabledChecks=CHECKS.filter(c=>checks[c.key])
  const customValid=Number.isInteger(+cw)&&Number.isInteger(+ch)&&+cw>=200&&+cw<=4000&&+ch>=200&&+ch<=4000&&!vps.some(v=>v.w===+cw&&v.h===+ch)
  const addCustom = () => {
    const w = +cw, h = +ch
    if (!(Number.isInteger(w) && Number.isInteger(h) && w >= 200 && w <= 4000 && h >= 200 && h <= 4000)) return
    if (vps.some((v) => v.w === w && v.h === h)) return
    setVps([...vps, { w, h, on: true }]); setCw(''); setCh('')
  }
  function selectProject(id:string) {
    const p=projects.find(x=>x.id===id)
    setProjectId(id);setUrl(p?.origin??'');setVps(parseViewports(p?.viewports??'')??PRESETS);setAuth(false);setTouched(false)
  }
  function selectImage(file?:File) {
    if(!file) return
    if(!['image/png','image/jpeg'].includes(file.type)) {setImageError('Choose a PNG or JPEG screenshot.');return}
    setImageError('');setImageName(file.name);setImg(URL.createObjectURL(file))
  }
  function dropImage(event:DragEvent<HTMLDivElement>) {event.preventDefault();setDragging(false);selectImage(event.dataTransfer.files[0])}

  return (
    <div className="scan-page newscan-page">
      <header className="scan-page-heading">
        <div className="min-w-0"><Link to="/scans" className="scan-back"><ArrowLeft size={14}/> All scans</Link><div className="scan-kicker"><Radar size={14}/> Scan operations</div><h1>New scan</h1><p>Build a responsive UI quality test and review its configuration before capture.</p></div>
        <span className="newscan-header-status"><span className={liveAvailable?'status-dot online':'status-dot'}/>{liveAvailable?'Capture worker reachable':'Capture worker disconnected'}</span>
      </header>

      <section className="newscan-workspace" aria-label="Scan configuration command center">
        <header className="newscan-workspace-head"><div className="newscan-workspace-title"><span className="newscan-title-icon"><ScanLine size={22}/></span><div><h2>Scan setup console</h2><p>{mode==='demo'?'Demo workspace':'Real workspace'} · Configure target and QA checks</p></div></div><span className="newscan-workspace-phase"><span className="newscan-phase-dot"/> Configuration</span></header>
        <ol className="newscan-steps" aria-label="Configuration steps">
          {STEPS.map((s,i)=><li key={s.title}><button type="button" className={`newscan-step ${step===i?'newscan-step-active':''} ${i<step&&!stepErr[i]?'newscan-step-complete':''}`} aria-current={step===i?'step':undefined} disabled={i>step&&stepErr.slice(0,i).some(Boolean)} onClick={()=>setStep(i)}><span className="newscan-step-icon">{i<step&&!stepErr[i]?<CheckCircle2 size={20}/>:<s.icon size={20}/>}</span><span className="newscan-step-copy"><strong>{s.title}</strong><small>{s.description}</small></span><span className="newscan-step-num">0{i+1}</span></button></li>)}
        </ol>
        <div className="newscan-layout">
          <section className="newscan-panel newscan-main-panel">
            <div className="newscan-panel-head"><div className="newscan-panel-title"><span className="newscan-panel-icon">{step===0?<Globe2 size={18}/>:step===1?<Monitor size={18}/>:<Crosshair size={18}/>}</span><div><h3>{['Target configuration','Viewport configuration','Detection settings'][step]}</h3><p>{['Choose an authorized application page.','Set the exact browser capture dimensions.','Choose the defects and capture controls to use.'][step]}</p></div></div><span className="newscan-step-count">Step {step+1} / 3</span></div>

            {step===0&&<div className="newscan-target-layout">
              <div className="newscan-target-fields">
                <div className="newscan-field-group"><label htmlFor="prj">Application project</label><div className="newscan-input-shell"><Layers3 size={17}/><select id="prj" disabled={!projects.length} value={project?.id??''} onChange={e=>selectProject(e.target.value)}><option value="">{projects.length?'Select a project':'Create a project first'}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name} · {p.origin}</option>)}</select></div>{!projects.length&&<Link to="/projects?new=1" className="newscan-inline-link">Create project <ArrowRight size={13}/></Link>}</div>
                <div className="newscan-field-group"><label htmlFor="url">Page URL</label><div className={`newscan-input-shell ${touched&&urlErr?'newscan-invalid':''}`}><Globe2 size={17}/><input id="url" inputMode="url" placeholder="https://example.com/page" value={url} onBlur={()=>setTouched(true)} onChange={e=>setUrl(e.target.value)} aria-invalid={touched&&!!urlErr} aria-describedby="url-e"/></div><p id="url-e" className={`newscan-help ${touched&&urlErr?'newscan-error':''}`}>{touched&&urlErr?urlErr:'Public HTTP or HTTPS URLs only. Internal and private destinations are blocked.'}</p></div>
                {project&&<div className="newscan-origin-info"><span><LockKeyhole size={13}/> Permitted origin</span><strong title={project.origin}>{project.origin}</strong></div>}
                <label className={`newscan-auth-card ${auth?'newscan-authorized':''}`}><span className="newscan-auth-icon"><ShieldCheck size={23}/></span><span><strong>Authorized target</strong><small>I have permission to scan this page. The scan will not submit forms or collect credentials.</small></span><input type="checkbox" checked={auth} onChange={e=>setAuth(e.target.checked)}/></label>
                {touched&&stepErr[0]&&!urlErr&&<p className="newscan-error" role="alert"><CircleAlert size={14}/>{stepErr[0]}</p>}
              </div>
              <div className="newscan-import">
                <div className="newscan-import-heading"><FileImage size={17}/><div><h4>Screenshot import</h4><p>Optional · Local preview only</p></div></div>
                <div className={`newscan-dropzone ${dragging?'newscan-dragging':''}`} onDragOver={e=>{e.preventDefault();setDragging(true)}} onDragLeave={()=>setDragging(false)} onDrop={dropImage}>
                  <input ref={imageInput} type="file" accept="image/png,image/jpeg" className="sr-only" tabIndex={-1} aria-label="Screenshot to import" onChange={e=>{selectImage(e.target.files?.[0]);e.target.value=''}}/>
                  {img?<div className="newscan-image-preview"><img src={img} alt="Imported screenshot for manual annotation"/><strong title={imageName}>{imageName}</strong><div><button type="button" onClick={()=>imageInput.current?.click()}>Replace</button><button type="button" onClick={()=>{setImg(null);setImageName('');setImageError('')}}><X size={13}/> Remove</button></div></div>:<button type="button" className="newscan-drop-button" onClick={()=>imageInput.current?.click()}><span className="newscan-upload-icon"><CloudUpload size={29}/></span><strong>Drop a screenshot</strong><span>or <b>browse files</b></span><small>PNG or JPEG</small></button>}
                </div>
                {imageError&&<p className="newscan-error" role="alert">{imageError}</p>}
                <p className="newscan-help">The image stays in your browser. DOM, computed CSS and interaction evidence are unavailable for imports. Drawing annotations is deferred.</p>
              </div>
            </div>}

            {step===1&&<div className="newscan-viewport-step">
              <div className="newscan-setting-row"><span><strong>{active.length} / {vps.length} viewports selected</strong><small>Fixed-width captures · CSS pixels</small></span><div className="newscan-small-actions"><button type="button" onClick={()=>setVps(vps.map(v=>({...v,on:true})))}>Select all</button><button type="button" onClick={()=>setVps(vps.map(v=>({...v,on:false})))}>Clear</button></div></div>
              <div className="newscan-device-grid">{vps.map((v,i)=><div key={i} className={`newscan-device ${v.on?'newscan-device-selected':''}`}><div className="newscan-device-head"><span className="newscan-device-icon"><DeviceIcon width={v.w}/></span><div><strong><DeviceLabel width={v.w}/></strong><small>{v.w} × {v.h}</small></div><input aria-label={`Include ${v.w} by ${v.h}`} type="checkbox" checked={v.on} onChange={e=>setVps(vps.map((x,j)=>j===i?{...x,on:e.target.checked}:x))}/></div><div className="newscan-size-inputs"><label><span>Width</span><input aria-label={`Viewport ${i+1} width`} type="number" min={200} max={4000} value={v.w} onChange={e=>setVps(vps.map((x,j)=>j===i?{...x,w:+e.target.value}:x))}/></label><span>×</span><label><span>Height</span><input aria-label={`Viewport ${i+1} height`} type="number" min={200} max={4000} value={v.h} onChange={e=>setVps(vps.map((x,j)=>j===i?{...x,h:+e.target.value}:x))}/></label>{i>=PRESETS.length&&<button className="newscan-remove-device" type="button" aria-label={`Remove ${v.w} by ${v.h}`} onClick={()=>setVps(vps.filter((_,j)=>j!==i))}><Trash2 size={15}/></button>}</div></div>)}</div>
              <div className="newscan-custom"><div><h4>Custom viewport</h4><p>Add any unique size from 200 to 4000 CSS px.</p></div><div><label><span>Width (px)</span><input placeholder="Width" aria-label="Custom width" type="number" min={200} max={4000} value={cw} onChange={e=>setCw(e.target.value)}/></label><span>×</span><label><span>Height (px)</span><input placeholder="Height" aria-label="Custom height" type="number" min={200} max={4000} value={ch} onChange={e=>setCh(e.target.value)}/></label><button type="button" disabled={!customValid} onClick={addCustom}><Plus size={15}/> Add</button></div></div>
              {stepErr[1]&&<p className="newscan-error" role="alert"><CircleAlert size={14}/>{stepErr[1]}</p>}
              <p className="newscan-help">Each selected size gets a primary capture. Adaptive sampling is not implemented.</p>
            </div>}

            {step===2&&<div className="newscan-detection-step">
              <div className="newscan-setting-row"><span><strong>UI defect detection</strong><small>{enabledChecks.length} of 3 checks enabled</small></span><Crosshair size={19} className="newscan-accent"/></div>
              <fieldset className="newscan-check-list"><legend className="sr-only">Defect checks</legend>{CHECKS.map(c=><label key={c.key} className={`newscan-check-card ${checks[c.key]?'newscan-check-selected':''}`}><span className="newscan-check-icon"><c.icon size={21}/></span><span><strong>{c.title}</strong><small>{c.description}</small></span><input type="checkbox" checked={checks[c.key]} onChange={e=>setChecks({...checks,[c.key]:e.target.checked})}/></label>)}</fieldset>
              <fieldset className="newscan-capture-settings"><legend>Capture settings</legend><div className="newscan-protected-option"><ShieldCheck size={17}/><span><strong>Stable screenshots</strong><small>Wait for fonts and reduce animations</small></span><span className="newscan-fixed-tag">Always on</span></div><div className="newscan-protected-option"><LockKeyhole size={17}/><span><strong>Mask sensitive fields</strong><small>Mask sensitive inputs before storing captures</small></span><span className="newscan-fixed-tag">Always on</span></div><div className="newscan-settle-row"><div><label htmlFor="settle">Layout settle limit</label><p>100–5000 milliseconds</p></div><div><input id="settle" type="number" value={settle} min={100} max={5000} onChange={e=>setSettle(+e.target.value)}/><span>ms</span></div></div></fieldset>
              <div className="newscan-module-note"><CircleAlert size={16}/><span>Accessibility checks are unavailable because the optional axe-core module is not installed.</span></div>
              {stepErr[2]&&<p className="newscan-error" role="alert"><CircleAlert size={14}/>{stepErr[2]}</p>}
            </div>}

            <div className="newscan-panel-footer"><button type="button" className="newscan-secondary-button" disabled={step===0} onClick={()=>setStep(step-1)}><ArrowLeft size={15}/> Back</button><span>Step {step+1} of {STEPS.length}</span>{step<2?<button type="button" className="newscan-primary-button" onClick={()=>{setTouched(true);if(!stepErr[step])setStep(step+1)}}>Continue <ArrowRight size={15}/></button>:<button type="button" className="newscan-primary-button" disabled={!liveAvailable||stepErr.some(Boolean)} aria-describedby="start-why"><ScanLine size={16}/> Start scan</button>}</div>
            {step===2&&<p id="start-why" className="newscan-help">{!liveAvailable?'Live mode is disabled: the capture worker is not reachable. ':''}{stepErr.find(Boolean)??''}</p>}
          </section>

          <aside className="newscan-panel newscan-summary" aria-label="Live-updating scan configuration summary">
            <div className="newscan-panel-head"><div className="newscan-panel-title"><span className="newscan-panel-icon"><Radar size={18}/></span><div><h3>Scan readiness</h3><p>Configuration summary</p></div></div><span className="newscan-summary-live"><span/> Updating</span></div>
            <div className="newscan-readiness-stage"><div className="newscan-radar-grid" aria-hidden="true"/><div className="newscan-radar-orbit" aria-hidden="true"/><div className="newscan-radar-ticks" aria-hidden="true"/><div className="newscan-readiness-ring" style={{background:`conic-gradient(#83edf6 ${readyPct}%,#24465b ${readyPct}% 100%)`}}><div><Crosshair size={20}/><strong>{readyCount}<small>/3</small></strong><span>SECTIONS READY</span></div></div></div>
            <div className="newscan-readiness-list">{STEPS.map((s,i)=><div key={s.title}><span className={`newscan-readiness-icon ${!stepErr[i]?'newscan-ready':''}`}>{!stepErr[i]?<CheckCircle2 size={15}/>:<CircleAlert size={15}/>}</span><span>{s.title}</span><strong className={!stepErr[i]?'newscan-ready-text':''}>{!stepErr[i]?'Ready':'Needs input'}</strong></div>)}</div>
            <div className="newscan-summary-divider"/>
            <div className="newscan-summary-target"><span><Globe2 size={14}/> TARGET</span><strong>{url||'Not configured'}</strong></div>
            <div className="newscan-summary-metrics"><div><span><Monitor size={14}/> Viewports</span><strong>{active.length}</strong></div><div><span><Crosshair size={14}/> Checks</span><strong>{enabledChecks.length}</strong></div></div>
            <div className="newscan-summary-devices" aria-label="Selected devices">{active.length?active.map((v,i)=><span key={i} title={`${v.w} × ${v.h}`}><DeviceIcon width={v.w} size={15}/><small>{v.w}</small></span>):<span className="newscan-help">No viewports selected</span>}</div>
            <p className="newscan-help">{active.length} primary captures, plus isolated recaptures when overlap is suspected.</p><div className="newscan-summary-checks">{enabledChecks.map(c=><span key={c.key}><CheckCircle2 size={12}/> {c.title}</span>)}</div>
            <div className="newscan-worker-note"><span className={liveAvailable?'status-dot online':'status-dot'}/><div><strong>{liveAvailable?'Worker reachable':'Worker disconnected'}</strong><p>{liveAvailable?'Capture availability is reported by the existing worker.':mode==='demo'?'Live capture is unavailable. Configure the scan or explore recorded demo results.':'Live capture is unavailable. Switch to the demo workspace to explore example results.'}</p></div></div>
            {mode==='demo'&&!liveAvailable&&<Link to="/scans/scan-024" className="newscan-demo-link">Open a demo scan <ChevronRight size={14}/></Link>}
          </aside>
        </div>
      </section>
    </div>
  )
}
