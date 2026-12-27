import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bot, CircleAlert, Gauge, Route, TimerReset } from 'lucide-react'
import { useApp } from '../lib/store'
import type { Finding } from '../lib/fixtures'
import { EFFORT_FIELDS, EMPTY_EVIDENCE, JOURNEY, RECOVERY, OUTCOME_LABEL, RECOVERY_LABEL, estimateSeverity, evidenceFor, validEvidence, type JourneyEvidence } from '../lib/severity'
import { severityUrl, type SeverityPanel } from '../lib/severityNavigation'
import './JourneyResearch.css'

export function SeverityTag({evidence}:{evidence:JourneyEvidence}) {
  const s=estimateSeverity(evidence)
  return <span className={`journey-tag journey-${s.level.toLowerCase()}`} title={`${s.reason} ${evidence.source==='illustrative'?'Illustrative scenario.':'Reviewer-entered evidence.'}`}>{s.level}{s.score!==null&&<small>{s.score}/100</small>}</span>
}
export const pillars=[
  {id:'impact',title:'User journey impact',icon:Route,detail:'Task, affected page or step, and completion outcome.'},
  {id:'recovery',title:'Recovery effort',icon:TimerReset,detail:'Extra clicks, retries, scrolling and time versus the normal task.'},
  {id:'prediction',title:'AI severity prediction',icon:Bot,detail:'Estimate severity from both inputs; validate against human labels.'},
] as const
export function ResearchWorkflow({findings,scanId,planned=false}:{findings?:Finding[];scanId?:string;planned?:boolean}) {
  const {data,mode}=useApp()
  const evidence=(findings??[]).map(f=>evidenceFor(data.journeyEvidence,f.id,mode==='demo'))
  const count=evidence.filter(e=>estimateSeverity(e).score!==null).length
  const high=evidence.filter(e=>['High','Critical'].includes(estimateSeverity(e).level)).length
  const scope=scanId??(findings?.length&&findings.every(f=>f.scanId===findings[0].scanId)?findings[0].scanId:undefined)
  const metrics=[`${evidence.filter(e=>e.outcome!=='unknown'&&e.task.trim()&&e.step.trim()).length} / ${findings?.length??0} scenarios`,`${evidence.filter(e=>estimateSeverity(e).effort!==null).length} / ${findings?.length??0} effort inputs`,`${high} high / critical · ${count} estimated`]
  return <section className="journey-suite" aria-label="Journey-based severity research">
    <header className="journey-head"><div><span className="journey-eyebrow"><Gauge size={14}/> Research focus</span><h2>Journey-based defect severity</h2></div><span className="journey-status">{planned?'Planned analysis':mode==='demo'?'Demo / research prototype':'Research prototype'}</span></header>
    <div className="journey-pillars">{pillars.map((p,i)=>{
      const content=<><span className="journey-icon"><p.icon size={21}/></span><div><h3>{p.title}</h3><p>{p.detail}</p>{findings&&<strong>{metrics[i]}</strong>}</div>{!planned&&<ArrowRight className="journey-card-arrow" size={17}/>}</>
      return planned?<article key={p.id}>{content}</article>:<Link key={p.id} className="journey-pillar-link" to={severityUrl({scanId:scope,panel:p.id})} aria-label={`Open ${p.title}`}>{content}</Link>
    })}</div>
    <footer><span>{planned?'Task assessment is available in Severity Analysis once candidate evidence exists.':'Rule-based severity prototype; trained AI and automatic task observation are not connected.'}</span>{!planned&&<Link className="journey-summary-action" to={severityUrl({scanId:scope})}>Open Severity Analysis <ArrowRight size={15}/></Link>}</footer>
  </section>
}
export function ResearchEvidenceSummary({evidence}:{evidence:JourneyEvidence}) {
  const s=estimateSeverity(evidence)
  return <div className="journey-snapshot"><div className="journey-snapshot-top"><span>{sourceLabel(evidence)}</span><SeverityTag evidence={evidence}/></div><dl><div><dt>Task / journey step</dt><dd>{evidence.task||'Not recorded'}{evidence.step&&` / ${evidence.step}`}</dd></div><div><dt>Journey impact</dt><dd>{OUTCOME_LABEL[evidence.outcome]}</dd></div><div><dt>Recovery effort</dt><dd>{RECOVERY_LABEL[evidence.recovery]}</dd></div>{evidence.recovery==='workaround'&&EFFORT_FIELDS.map(f=><div key={f.key}><dt>{f.label}</dt><dd>{evidence[f.key]??'Unknown'}</dd></div>)}</dl><div className="journey-score-pair"><Score label="Journey impact" score={s.impact}/><Score label="Recovery effort" score={s.effort}/></div><p className="journey-note">{s.reason}</p>{evidence.note&&<p className="journey-note">{evidence.note}</p>}</div>
}
function sourceLabel(evidence:JourneyEvidence){return evidence.source==='illustrative'?'Illustrative scenario':!evidence.task&&!evidence.step?'No task evidence recorded':'Reviewer-entered evidence'}
function Score({label,score}:{label:string;score:number|null}){return <div className="journey-score"><div><span>{label}</span><strong>{score===null?'N/A':`${score}/100`}</strong></div><div className="journey-meter" aria-hidden="true"><i style={{width:`${score??0}%`}}/></div></div>}
const methodText='Journey scores: unaffected 0, delayed 30, impaired 65, blocked 100. Recovery scores: no recovery needed 0; no workaround 100; otherwise the average of normalized extra clicks (cap 10), retries (5), scroll actions (10), and seconds (120). Overall score = 60% journey + 40% recovery. Low 0–24, Medium 25–54, High 55–79, Critical 80–100. These weights and thresholds are illustrative, not calibrated.'

export function JourneyEditor({evidence,onSave,expanded=false,focus}:{evidence:JourneyEvidence;onSave:(e:JourneyEvidence)=>Promise<void>|void;expanded?:boolean;focus?:SeverityPanel}) {
  const [draft,setDraft]=useState(evidence)
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
  const patch=(p:Partial<JourneyEvidence>)=>{setDraft(e=>({...e,...p}));setStatus('')}
  const draftEstimate=estimateSeverity(draft)
  const dirty=JSON.stringify(draft)!==JSON.stringify(evidence)
  async function save(){
    const next:JourneyEvidence={...draft,task:draft.task.trim(),step:draft.step.trim(),note:draft.note.trim(),source:'reviewer-entered'}
    if(next.recovery!=='workaround')for(const f of EFFORT_FIELDS)next[f.key]=next.recovery==='not-needed'?0:null
    if(!validEvidence(next)){setStatus('Enter valid nonnegative whole numbers.');return}
    setBusy(true);setStatus('')
    try{await onSave(next);setDraft(next);setStatus('Assessment saved.')}catch{setStatus('Could not save. Your draft is preserved.')}finally{setBusy(false)}
  }
  const impactFields=<><label>Target user task<input value={draft.task} maxLength={180} placeholder="e.g. Create an account" onChange={e=>patch({task:e.target.value})}/></label><label>Affected page / task step<input value={draft.step} maxLength={180} placeholder="e.g. Registration / enter password" onChange={e=>patch({step:e.target.value})}/></label><label>Task completion outcome<select value={draft.outcome} onChange={e=>patch({outcome:e.target.value as JourneyEvidence['outcome']})}>{JOURNEY.map(v=><option key={v} value={v}>{OUTCOME_LABEL[v]}</option>)}</select></label></>
  const recoveryFields=<><label>Recovery status<select value={draft.recovery} onChange={e=>patch({recovery:e.target.value as JourneyEvidence['recovery']})}>{RECOVERY.map(v=><option key={v} value={v}>{RECOVERY_LABEL[v]}</option>)}</select></label>{draft.recovery==='workaround'?<><p className="journey-note">Enter extra effort beyond a normal, successful task. Leave unknown measurements empty.</p><div className="journey-effort-fields">{EFFORT_FIELDS.map(f=><label key={f.key}>{f.label}<input type="number" min="0" max="100000" step="1" value={draft[f.key]??''} placeholder="Unknown" onChange={e=>patch({[f.key]:e.target.value===''?null:Number(e.target.value)})}/></label>)}</div></>:expanded&&<div className="severity-effort-hint">{draft.recovery==='not-needed'?'No extra recovery actions required.':draft.recovery==='no-workaround'?'No workable recovery; verify the task is blocked.':'Select “Workaround available” to enter extra clicks, retries, scrolling and time.'}</div>}</>
  const notes=<label>Evidence / workaround notes<textarea rows={3} maxLength={1000} placeholder="Describe observations, baseline and workaround. Do not enter personal data." value={draft.note} onChange={e=>patch({note:e.target.value})}/></label>
  const controls=<><button className="btn btn-primary" type="submit" disabled={busy}>{busy?'Saving…':'Save assessment'}</button><button className="btn" type="button" onClick={()=>{setDraft(evidence);setStatus('Draft reset to saved values.')}}>Reset draft</button><button className="btn" type="button" onClick={()=>{setDraft({...EMPTY_EVIDENCE});setStatus('')}}>Clear draft</button>{status&&<p role="status" className="journey-note">{status}</p>}</>
  if(expanded)return <section className="journey-assessment severity-expanded" aria-label="Severity assessment editor"><header className="severity-editor-heading"><div><h3>Defect assessment</h3><p>{sourceLabel(evidence)} · {dirty?'Unsaved changes':'Current evidence'}</p></div><div className="severity-saved"><span>Saved severity</span><SeverityTag evidence={evidence}/></div></header><form className="journey-editor" onSubmit={e=>{e.preventDefault();void save()}}><fieldset disabled={busy} className="severity-form-grid">
    <section id="severity-impact" tabIndex={-1} className={`severity-module ${focus==='impact'?'severity-module-focused':''}`}><div className="severity-module-head"><span className="journey-icon"><Route size={22}/></span><div><h3>User journey impact</h3><p>What goal is disrupted?</p></div></div>{impactFields}<Score label="Journey impact" score={draftEstimate.impact}/></section>
    <section id="severity-recovery" tabIndex={-1} className={`severity-module ${focus==='recovery'?'severity-module-focused':''}`}><div className="severity-module-head"><span className="journey-icon"><TimerReset size={22}/></span><div><h3>Recovery effort</h3><p>What must the user do to recover?</p></div></div>{recoveryFields}<Score label="Recovery effort" score={draftEstimate.effort}/></section>
    <section id="severity-prediction" tabIndex={-1} className={`severity-module severity-prediction ${focus==='prediction'?'severity-module-focused':''}`}><div className="severity-module-head"><span className="journey-icon"><Bot size={22}/></span><div><h3>AI severity prediction</h3><p>Rule-based draft estimate</p></div></div><div className="severity-prediction-body"><div className="severity-dial" style={{background:`conic-gradient(var(--jr-cyan) ${draftEstimate.score??0}%, var(--jr-line) 0)`}}><div><strong>{draftEstimate.score??'—'}</strong><small>out of 100</small></div></div><div><SeverityTag evidence={draft}/><p className="journey-note">{draftEstimate.reason}</p></div></div><div className="severity-weights"><Score label="Journey score · weight 60%" score={draftEstimate.impact}/><Score label="Recovery score · weight 40%" score={draftEstimate.effort}/></div><p className="journey-disclaimer"><CircleAlert size={14}/> Prototype rubric, not trained AI inference.</p></section>
    <div className="severity-notes">{notes}</div><div className="severity-save" aria-live="polite">{controls}</div>
  </fieldset></form><details className="journey-editor"><summary>Scoring method and thresholds</summary><p className="journey-note">{methodText}</p></details></section>
  return <section className="journey-assessment" aria-label="User journey and severity assessment"><header><div className="journey-icon"><Bot size={21}/></div><div><h3>AI severity prediction</h3><p>Journey + recovery rubric preview</p></div></header><ResearchEvidenceSummary evidence={evidence}/><details className="journey-editor"><summary>Record / update journey evidence</summary><form onSubmit={e=>{e.preventDefault();void save()}}><fieldset disabled={busy}>{impactFields}{recoveryFields}{notes}<div className="journey-draft"><span>Draft estimate</span><SeverityTag evidence={draft}/><p>{draftEstimate.reason}</p></div>{controls}</fieldset></form></details><details className="journey-editor"><summary>Scoring method</summary><p className="journey-note">{methodText}</p></details><p className="journey-disclaimer"><CircleAlert size={14}/> Prototype scoring, not trained AI inference or validated severity.</p></section>
}
export function FindingJourneyEditor({finding,expanded=false,focus}:{finding:Finding;expanded?:boolean;focus?:SeverityPanel}) {
  const {data,mode,update}=useApp()
  const evidence=evidenceFor(data.journeyEvidence,finding.id,mode==='demo')
  return <>{!expanded&&<Link className="btn btn-primary btn-sm journey-open-workspace" to={severityUrl({scanId:finding.scanId,findingId:finding.id})}><Gauge size={16}/> Open Severity Analysis <ArrowRight size={15}/></Link>}<JourneyEditor key={finding.id} expanded={expanded} focus={focus} evidence={evidence} onSave={e=>update(d=>({...d,journeyEvidence:{...d.journeyEvidence,[finding.id]:e}}))}/></>
}
