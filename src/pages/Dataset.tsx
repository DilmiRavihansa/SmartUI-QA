import { ResearchWorkflow } from '../components/JourneyResearch'
import { evidenceFor, OUTCOME_LABEL, RECOVERY_LABEL, EFFORT_FIELDS, SEVERITIES, type SeverityLevel } from '../lib/severity'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bot, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, CircleHelp, ClipboardCheck, Crosshair, Database, Eye, EyeOff, FileImage, Layers3, ListChecks, Loader2, LockKeyhole, Maximize, Monitor, Radar, ScanLine, ShieldAlert, Smartphone, Tablet, Users, ZoomIn, ZoomOut } from 'lucide-react'
import { useApp } from '../lib/store'
import { Badge, PredictionBadge } from '../components/ui'
import PagePreview from '../components/PagePreview'
import type { Annotation } from '../lib/api'
import type { Finding } from '../lib/fixtures'
import './Dataset.css'

type L = Annotation['label']
const PILOT_MIN=200, PILOT_MAX=400
const LABELS: { value:L; label:string; icon:typeof ShieldAlert; description:string }[] = [
  {value:'harmful',label:'Harmful',icon:ShieldAlert,description:'Meaningful content is obscured or a task control is impeded.'},
  {value:'harmless',label:'Harmless',icon:CheckCircle2,description:'Expected decoration or containment, with readability and interaction preserved.'},
  {value:'uncertain',label:'Uncertain',icon:CircleHelp,description:'The evidence is insufficient.'},
]
function DeviceIcon({width,size=20}:{width:number;size?:number}) {
  const Icon=width<600?Smartphone:width<900?Tablet:Monitor
  return <Icon size={size}/>
}
function CaptureCanvas({ f, mine, busy, current, count, onPrev, onNext }: {f:Finding;mine?:Annotation;busy:boolean;current:number;count:number;onPrev:()=>void;onNext:()=>void}) {
  const box=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(460)
  const [zoom,setZoom]=useState<number|'fit'>('fit')
  useEffect(()=>{
    const el=box.current
    if(!el)return
    const ro=new ResizeObserver(()=>setWidth(el.clientWidth))
    ro.observe(el);setWidth(el.clientWidth)
    return()=>ro.disconnect()
  },[])
  useEffect(()=>{setZoom('fit');if(box.current){box.current.scrollTop=0;box.current.scrollLeft=0}},[f.id])
  const fit=Math.max(.1,Math.min(1,(width-32)/f.shot.width,460/f.shot.height))
  const scale=zoom==='fit'?fit:zoom
  const step=(factor:number)=>setZoom(Math.min(2,Math.max(.1,Number((scale*factor).toFixed(3)))))
  return <section className="dataset-panel dataset-evidence" aria-label="Capture evidence">
    <header className="dataset-panel-head"><span className="dataset-panel-icon"><FileImage size={19}/></span><div><h3>Capture evidence</h3><p>{f.id} / {f.width} x {f.height} CSS px</p></div><span className="dataset-tag">{mine?'Label saved':'Independent'}</span></header>
    <div className="dataset-canvas-toolbar">
      <div className="dataset-viewport"><DeviceIcon width={f.width} size={16}/><span>{f.width<600?'Mobile':f.width<900?'Tablet':'Desktop'} viewport</span></div>
      <div className="dataset-zoom-controls"><button type="button" className={`dataset-tool ${zoom==='fit'?'dataset-tool-active':''}`} aria-pressed={zoom==='fit'} onClick={()=>setZoom('fit')}><Maximize size={14}/> Fit</button><button type="button" className={`dataset-tool ${zoom===1?'dataset-tool-active':''}`} aria-pressed={zoom===1} onClick={()=>setZoom(1)}>100%</button><button type="button" className="dataset-tool dataset-icon-tool" aria-label="Zoom out" onClick={()=>step(1/1.25)}><ZoomOut size={15}/></button><span aria-live="polite">{Math.round(scale*100)}%</span><button type="button" className="dataset-tool dataset-icon-tool" aria-label="Zoom in" onClick={()=>step(1.25)}><ZoomIn size={15}/></button></div>
    </div>
    <div className="dataset-canvas" ref={box} role="region" aria-label="Scrollable capture preview" tabIndex={0}>
      <figure className="dataset-capture-figure" style={{minWidth:`${f.shot.width*scale}px`}}>
        <div className="dataset-capture-page" role="img" aria-label={`Illustrative full-page capture ${f.id}, viewport ${f.width} by ${f.height}`} style={{width:f.shot.width*scale,height:f.shot.height*scale}}>
          <div aria-hidden="true" style={{width:f.shot.width,height:f.shot.height,transform:`scale(${scale})`,transformOrigin:'0 0'}}><PagePreview f={f} fullPage/></div>
        </div>
        <figcaption><span>Illustrative full-page rendering</span><span>{f.shot.width} x {f.shot.height} CSS px</span></figcaption>
      </figure>
    </div>
    <div className="dataset-evidence-note"><EyeOff size={16}/><span>Independent annotation uses the original rendering, without automated defect overlays. The prediction is revealed only after your label is saved.</span></div>
    <footer className="dataset-canvas-footer"><button type="button" className="dataset-secondary" disabled={busy||current===0} onClick={onPrev}><ChevronLeft size={16}/> Previous</button><span>Capture {current+1} of {count}</span><button type="button" className="dataset-secondary" disabled={busy||current===count-1} onClick={onNext}>Next <ChevronRight size={16}/></button></footer>
  </section>
}

function AnnotationAssistant({ f,mine,busy }: {f:Finding;mine?:Annotation;busy:boolean}) {
  return <section className={`dataset-panel dataset-assistant ${busy?'dataset-assistant-working':''}`} aria-label="Annotation assistant">
    <div className="dataset-assistant-identity"><span className="dataset-bot-visual" aria-hidden="true"><i/><i/><i/><span className="dataset-bot-core"><Bot size={34} strokeWidth={1.55}/></span></span><div><h3>QA assistant</h3><p>Rule-based demo evidence</p><span role="status" className={`dataset-bot-state ${busy?'dataset-bot-saving':mine?'dataset-bot-done':''}`}><i/>{busy?'Saving annotation':mine?'Annotation recorded':'Awaiting label'}</span></div></div>
    <div className="dataset-assistant-steps">
      <div><CheckCircle2 size={15}/><span>Capture loaded</span><strong>Ready</strong></div>
      <div className={mine?'dataset-assistant-complete':''}>{mine?<CheckCircle2 size={15}/>:busy?<Loader2 size={15} className="animate-spin"/>:<ScanLine size={15}/>}<span>Independent annotation</span><strong>{busy?'Saving':mine?'Saved':'Required'}</strong></div>
      <div className={mine?'dataset-assistant-complete':''}>{mine?<Eye size={15}/>:<LockKeyhole size={15}/>}<span>Original prediction</span><strong>{mine?'Visible':'Locked'}</strong></div>
    </div>
    {mine?<div className="dataset-revealed"><div className="dataset-revealed-head"><span>Recorded prediction</span><PredictionBadge p={f.prediction}/></div><strong>{f.title}</strong><p>{f.summary}</p><div className="dataset-compare-label"><span>Your label: <b>{mine.label}</b></span><span>{mine.label===f.prediction?'Matches prediction':'Differs from prediction'}</span></div><details><summary>Prediction evidence</summary><ul>{f.reasons.map(reason=><li key={reason}>{reason}</li>)}</ul></details><Link to={`/scans/${f.scanId}/review/${f.id}`} className="dataset-text-link">Open detailed review <ArrowRight size={13}/></Link></div>:<div className="dataset-locked"><LockKeyhole size={18}/><div><strong>Blind annotation active</strong><p>Save your own judgment first. The assistant will then show the stored demo prediction and supporting evidence.</p></div></div>}
  </section>
}

export default function Dataset() {
  const { findings,mode,data,update,say }=useApp()
  const [rev,setRev]=useState<'A'|'B'>('A')
  const [i,setI]=useState(0)
  const [label,setLabel]=useState<L|null>(null)
  const [severity,setSeverity]=useState<SeverityLevel|null>(null)
  const [note,setNote]=useState<string|null>(null)
  const [el,setEl]=useState<'target'|'cover'|null>(null)
  const [missed,setMissed]=useState('')
  const [busy,setBusy]=useState<'label'|'missed'|null>(null)
  const [err,setErr]=useState('')
  const anns=data.annotations
  const labeled=new Set(anns.filter(a=>!a.missed).map(a=>a.captureId)).size
  const both=findings.filter(x=>['A','B'].every(r=>anns.some(a=>a.captureId===x.id&&a.reviewer===r&&!a.missed)))
  const dis=both.filter(x=>anns.find(a=>a.captureId===x.id&&a.reviewer==='A'&&!a.missed)!.label!==anns.find(a=>a.captureId===x.id&&a.reviewer==='B'&&!a.missed)!.label)
  const myCount=findings.filter(f=>anns.some(a=>a.captureId===f.id&&a.reviewer===rev&&!a.missed)).length
  const pendingDis=dis.filter(x=>!data.adjudications[x.id]).length
  const current=Math.max(0,Math.min(i,findings.length-1))
  const f=mode==='demo'?findings[current]:undefined
  const mine=f?anns.find(a=>a.captureId===f.id&&a.reviewer===rev&&!a.missed):undefined
  const context=f?evidenceFor(data.journeyEvidence,f.id,mode==='demo'):null
  const selectedEl=el??(f?.cover&&mine?.element===f.cover.selector?'cover':'target')
  const resetDraft=()=>{setSeverity(null);setLabel(null);setNote(null);setEl(null);setMissed('');setErr('')}
  const choose=(index:number)=>{if(busy||index===current||index<0||index>=findings.length)return;setI(index);resetDraft()}
  const chooseReviewer=(r:'A'|'B')=>{if(busy||r===rev)return;setRev(r);resetDraft()}
  const add=(a:Omit<Annotation,'id'|'at'>)=>update(d=>({...d,annotations:[...d.annotations.filter(x=>!(x.captureId===a.captureId&&x.reviewer===a.reviewer&&!!x.missed===!!a.missed&&!a.missed)),{...a,id:crypto.randomUUID(),at:new Date().toISOString()}]}))
  const saveLabel=async()=>{
    const selected=label??mine?.label
    if(!f||!selected||busy)return
    setBusy('label');setErr('')
    try{await add({captureId:f.id,reviewer:rev,label:selected,severityLabel:severity??mine?.severityLabel??'Unassessed',note:note??mine?.note??'',element:selectedEl==='cover'&&f.cover?f.cover.selector:f.target.selector});say(`Label saved for ${f.id}`)}
    catch{setErr('The label could not be saved. Your draft is preserved; try again.')}
    finally{setBusy(null)}
  }
  const saveMissed=async()=>{
    if(!f||!missed.trim()||busy)return
    setBusy('missed');setErr('')
    try{await add({captureId:f.id,reviewer:rev,label:'harmful',note:'Missed element',element:missed.trim(),missed:true});setMissed('');say('Missed element recorded')}
    catch{setErr('The missed element could not be saved. Try again.')}
    finally{setBusy(null)}
  }
  const stats=[
    {label:'Available captures',value:mode==='real'?0:findings.length,icon:FileImage,tone:'cyan'},
    {label:'Labeled examples',value:mode==='real'?0:labeled,icon:ClipboardCheck,tone:'green'},
    {label:'Second-reviewed',value:both.length,icon:Users,tone:'violet'},
    {label:'Disagreements',value:dis.length,icon:CircleAlert,tone:'amber'},
  ]
  return <div className="dataset-page">
    <header className="dataset-page-header"><div><span className="dataset-kicker"><Database size={15}/> Research workspace</span><h1>Dataset</h1><p>Independent labeling, capture evidence and reviewer agreement.</p></div>{f&&<div className="dataset-reviewer-switch" role="group" aria-label="Reviewer"><span><Users size={15}/> Reviewer</span>{(['A','B'] as const).map(r=><button key={r} type="button" disabled={!!busy} aria-pressed={rev===r} onClick={()=>chooseReviewer(r)}><span>{r}</span> Reviewer {r}</button>)}</div>}</header>
    <ResearchWorkflow planned/>
    <section className="dataset-console" aria-label="Dataset analysis command center">
      <header className="dataset-console-head"><div><span className="dataset-console-icon"><Radar size={24}/></span><div><h2>Dataset analysis center</h2><p>{mode==='demo'?'Demo workspace - illustrative captures':'Real workspace - independent labeling'}</p></div></div><span className="dataset-tag"><span className="dataset-status-dot"/> {f?`Reviewer ${rev} active`:'No captures'}</span></header>
      <div className="dataset-stats">{stats.map(s=><div className={`dataset-stat dataset-tone-${s.tone}`} key={s.label}><span className="dataset-stat-icon"><s.icon size={20}/></span><div><span>{s.label}</span><strong>{s.value}</strong></div></div>)}</div>
      <section className="dataset-pilot" aria-label="Pilot progress">
        <span className="dataset-pilot-icon"><Layers3 size={21}/></span><div><h3>Pilot dataset progress</h3><p><strong>{mode==='real'?0:labeled}</strong> of {PILOT_MIN}-{PILOT_MAX} target examples labeled</p><progress max={PILOT_MIN} value={Math.min(mode==='real'?0:labeled,PILOT_MIN)} aria-label="Progress toward the 200 example minimum"/><small>Clean pages and controlled injected faults: 0 recorded.</small></div><span className="dataset-pilot-count">{Math.min(100,Math.round((mode==='real'?0:labeled)/PILOT_MIN*100))}%<small>of minimum</small></span>
      </section>
      {!f?<section className="dataset-empty"><span className="dataset-bot-visual" aria-hidden="true"><i/><i/><span className="dataset-bot-core"><Bot size={37}/></span></span><h3>No captures to label</h3><p>The labeling queue is built from completed captures. Counts remain zero until examples are labeled. Switch to the demo workspace to explore sample evidence.</p><Link to="/scans" className="dataset-primary">Open scans <ArrowRight size={15}/></Link></section>:
        <>
          <div className="dataset-workspace-grid">
            <aside className="dataset-panel dataset-queue" aria-label="Capture queue">
              <header className="dataset-panel-head"><span className="dataset-panel-icon"><ListChecks size={18}/></span><div><h3>Capture queue</h3><p>Reviewer {rev}</p></div></header>
              <div className="dataset-queue-progress"><div><span>Your progress</span><strong>{myCount}/{findings.length}</strong></div><progress max={findings.length} value={myCount} aria-label="Current reviewer progress"/></div>
              <ul className="dataset-queue-list">{findings.map((cap,n)=>{const saved=anns.some(a=>a.captureId===cap.id&&a.reviewer===rev&&!a.missed);return <li key={cap.id}><button type="button" disabled={!!busy} onClick={()=>choose(n)} aria-current={current===n?'true':undefined} className={`dataset-queue-item ${current===n?'dataset-queue-active':''}`}><span className="dataset-device"><DeviceIcon width={cap.width}/></span><span><strong>{cap.id}</strong><small>{cap.width} x {cap.height}</small><span className={saved?'dataset-queue-saved':'dataset-queue-pending'}>{saved?<CheckCircle2 size={12}/>:<CircleAlert size={12}/>} {saved?'Labeled':'Pending'}</span></span><ChevronRight size={14}/></button></li>})}</ul>
              <div className="dataset-blind-note"><LockKeyhole size={16}/><span>Other reviewers' labels and automated predictions are not shown before your independent label.</span></div>
            </aside>
            <CaptureCanvas f={f} mine={mine} current={current} count={findings.length} busy={!!busy} onPrev={()=>choose(current-1)} onNext={()=>choose(current+1)}/>
            <aside className="dataset-action-stack">
              <AnnotationAssistant f={f} mine={mine} busy={busy==='label'}/>
              <form className="dataset-panel dataset-form" aria-label="Independent annotation" onSubmit={e=>{e.preventDefault();void saveLabel()}}>
                <header className="dataset-panel-head"><span className="dataset-panel-icon"><Crosshair size={18}/></span><div><h3>Independent annotation</h3><p>Reviewer {rev} / {f.id}</p></div></header>
                <fieldset disabled={!!busy}><legend>Affected element</legend><label className={`dataset-selector ${selectedEl==='target'?'dataset-selector-active':''}`}><input type="radio" name="el" checked={selectedEl==='target'} onChange={()=>setEl('target')}/><span><small>Target element</small><code>{f.target.selector}</code></span></label>{f.cover&&<label className={`dataset-selector ${selectedEl==='cover'?'dataset-selector-active':''}`}><input type="radio" name="el" checked={selectedEl==='cover'} onChange={()=>setEl('cover')}/><span><small>Other element</small><code>{f.cover.selector}</code></span></label>}</fieldset>
                <fieldset disabled={!!busy}><legend>Independent journey severity label</legend>{context&&<div className="dataset-journey-context"><p><strong>{context.source==='illustrative'?'Illustrative task context':'Reviewer-entered task context'}</strong></p><p>{context.task||'Task not recorded'} / {context.step||'Step not recorded'}</p><p>{OUTCOME_LABEL[context.outcome]} · {RECOVERY_LABEL[context.recovery]}</p>{context.recovery==='workaround'&&<p>{EFFORT_FIELDS.map(x=>`${x.label}: ${context[x.key]??'Unknown'}`).join(' · ')}</p>}<p>{context.note}</p></div>}<label className="dataset-field-label" htmlFor="severity-label">Human severity judgment</label><select id="severity-label" className="field" value={severity??mine?.severityLabel??'Unassessed'} onChange={e=>setSeverity(e.target.value as SeverityLevel)}><option value="Unassessed">Unassessed — insufficient evidence</option>{SEVERITIES.map(s=><option key={s}>{s}</option>)}</select><p className="dataset-help">Judge the task and recovery effort independently; the computed severity estimate is not shown here. Demo labels are not held-out research data.</p></fieldset>
                <fieldset disabled={!!busy}><legend>Choose label</legend><div className="dataset-labels">{LABELS.map(l=><label key={l.value} className={`dataset-label-card dataset-label-${l.value} ${(label??mine?.label)===l.value?'dataset-label-selected':''}`}><input type="radio" name="lab" checked={(label??mine?.label)===l.value} onChange={()=>setLabel(l.value)}/><l.icon size={18}/><span><strong>{l.label}</strong><small>{l.description}</small></span></label>)}</div></fieldset>
                <label className="dataset-field-label" htmlFor="en">Evidence note</label><textarea id="en" rows={3} placeholder="Describe what you observed..." disabled={!!busy} value={note??mine?.note??''} onChange={e=>setNote(e.target.value)}/>
                {err.startsWith('The label')&&<p className="dataset-error" role="alert">{err}</p>}
                <button type="submit" className="dataset-primary" disabled={!!busy||!(label??mine?.label)}>{busy==='label'?<Loader2 size={17} className="animate-spin"/>:<ClipboardCheck size={17}/>} {busy==='label'?'Saving label...':mine?`Update label as reviewer ${rev}`:`Save label as reviewer ${rev}`}</button>
                <p className="dataset-help">{mine?`Saved by reviewer ${rev}: ${mine.label}; severity ${mine.severityLabel??'Unassessed'}.`:'Prediction remains hidden until your label is saved.'}</p>
              </form>
            </aside>
          </div>
          <div className="dataset-lower-grid">
            <form className="dataset-panel dataset-missed" onSubmit={e=>{e.preventDefault();void saveMissed()}}><header className="dataset-panel-head"><span className="dataset-panel-icon"><Crosshair size={18}/></span><div><h3>Missed UI element</h3><p>Record a problem not included in the candidate.</p></div><span className="dataset-tag">{anns.filter(a=>a.missed&&a.captureId===f.id).length} recorded</span></header><label className="dataset-field-label" htmlFor="ms">CSS selector</label><div className="dataset-missed-input"><input id="ms" placeholder="e.g. .nav-menu" disabled={!!busy} value={missed} onChange={e=>setMissed(e.target.value)}/><button className="dataset-secondary" type="submit" disabled={!!busy||!missed.trim()}>{busy==='missed'?<Loader2 size={15} className="animate-spin"/>:<Crosshair size={15}/>} Record missed element</button></div>{err.startsWith('The missed')&&<p className="dataset-error" role="alert">{err}</p>}<p className="dataset-help">Missed elements are stored separately from independent labels.</p></form>
            <section className="dataset-panel dataset-rubric"><header className="dataset-panel-head"><span className="dataset-panel-icon"><ClipboardCheck size={18}/></span><div><h3>Label rubric</h3><p>Consistent criteria for both reviewers</p></div></header><div className="dataset-rubric-items">{LABELS.map(l=><div key={l.value} className={`dataset-rubric-item dataset-label-${l.value}`}><l.icon size={17}/><span><strong>{l.label}</strong><small>{l.description}</small></span></div>)}</div></section>
          </div>
          <section className="dataset-panel dataset-adjudication">
            <header className="dataset-panel-head"><span className="dataset-panel-icon"><Users size={19}/></span><div><h3>Second review and adjudication</h3><p>Compare independently saved labels</p></div><span className="dataset-tag">{pendingDis} unresolved</span></header>
            <div className="dataset-agreement-stats"><div><span>Second-reviewed</span><strong>{both.length}</strong></div><div><span>Agreements</span><strong>{both.length-dis.length}</strong></div><div><span>Disagreements</span><strong>{dis.length}</strong></div><div><span>Adjudicated</span><strong>{dis.length-pendingDis}</strong></div></div>
            {!both.length?<div className="dataset-adjudication-empty"><Users size={26}/><strong>No paired labels yet</strong><p>Switch reviewer to add an independent second label for a capture.</p></div>:
              <div className="dataset-table-scroll"><table><caption className="sr-only">Paired reviewer labels and adjudication</caption><thead><tr><th scope="col">Capture</th><th scope="col">Reviewer A</th><th scope="col">Reviewer B</th><th scope="col">Agreement / adjudication</th></tr></thead><tbody>{both.map(x=>{const a=anns.find(y=>y.captureId===x.id&&y.reviewer==='A'&&!y.missed)!,b=anns.find(y=>y.captureId===x.id&&y.reviewer==='B'&&!y.missed)!,agree=a.label===b.label;return <tr key={x.id}><th scope="row">{x.id}</th><td><Badge tone={a.label==='harmful'?'harm':a.label==='harmless'?'ok':'warn'}>{a.label}</Badge></td><td><Badge tone={b.label==='harmful'?'harm':b.label==='harmless'?'ok':'warn'}>{b.label}</Badge></td><td>{agree?<Badge tone="ok">Agree</Badge>:<select aria-label={`Adjudicate ${x.id}`} value={data.adjudications[x.id]??''} onChange={e=>void update(d=>({...d,adjudications:{...d.adjudications,[x.id]:e.target.value as L}})).catch(()=>{})}><option value="">Disagreement: adjudicate</option><option value="harmful">Harmful</option><option value="harmless">Harmless</option><option value="uncertain">Uncertain</option></select>}</td></tr>})}</tbody></table></div>}
          </section>
        </>}
    </section>
  </div>
}
