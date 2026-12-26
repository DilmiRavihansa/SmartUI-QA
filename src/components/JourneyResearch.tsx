import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bot, CircleAlert, Gauge, Route, TimerReset } from 'lucide-react'
import { useApp } from '../lib/store'
import type { Finding } from '../lib/fixtures'
import { EFFORT_FIELDS, EMPTY_EVIDENCE, JOURNEY, RECOVERY, OUTCOME_LABEL, RECOVERY_LABEL, estimateSeverity, evidenceFor, validEvidence, type JourneyEvidence } from '../lib/severity'
import './JourneyResearch.css'

export function SeverityTag({evidence}:{evidence:JourneyEvidence}) {
  const s=estimateSeverity(evidence)
  return <span className={`journey-tag journey-${s.level.toLowerCase()}`} title={`${s.reason} ${evidence.source==='illustrative'?'Illustrative scenario.':'Reviewer-entered evidence.'}`}>{s.level}{s.score!==null&&<small>{s.score}/100</small>}</span>
}
const pillars=[{title:'User journey impact',icon:Route,detail:'Task, affected page or step, and completion outcome.'},{title:'Recovery effort',icon:TimerReset,detail:'Extra clicks, retries, scrolling and time versus the normal task.'},{title:'AI severity prediction',icon:Bot,detail:'Estimate severity from both inputs; validate against human labels.'}] as const
export function ResearchWorkflow({findings,link='/review',planned=false}:{findings?:Finding[];link?:string;planned?:boolean}) {
  const {data,mode}=useApp()
  const evidence=(findings??[]).map(f=>evidenceFor(data.journeyEvidence,f.id,mode==='demo'))
  const count=evidence.filter(e=>estimateSeverity(e).score!==null).length
  const high=evidence.filter(e=>['High','Critical'].includes(estimateSeverity(e).level)).length
  return <section className="journey-suite" aria-label="Journey-based severity research"><header className="journey-head"><div><span className="journey-eyebrow"><Gauge size={14}/> Research focus</span><h2>Journey-based defect severity</h2></div><span className="journey-status">{planned?'Planned analysis':mode==='demo'?'Demo / research prototype':'Research prototype'}</span></header><div className="journey-pillars">{pillars.map((p,i)=><article key={p.title}><span className="journey-icon"><p.icon size={21}/></span><div><h3>{p.title}</h3><p>{p.detail}</p>{findings&&<strong>{i===0?`${evidence.filter(e=>e.outcome!=='unknown'&&e.task.trim()&&e.step.trim()).length} / ${findings.length} scenarios`:i===1?`${evidence.filter(e=>estimateSeverity(e).effort!==null).length} / ${findings.length} effort inputs`:`${high} high / critical · ${count} estimated`}</strong>}</div></article>)}</div><footer><span>Rule-based severity prototype; trained AI and automatic task observation are not connected.</span>{!planned&&<Link to={link}>Explore assessment <ArrowRight size={15}/></Link>}</footer></section>
}
export function ResearchEvidenceSummary({evidence}:{evidence:JourneyEvidence}) {
  const s=estimateSeverity(evidence)
  return <div className="journey-snapshot"><div className="journey-snapshot-top"><span>{evidence.source==='illustrative'?'Illustrative scenario':!evidence.task&&!evidence.step?'No task evidence recorded':'Reviewer-entered evidence'}</span><SeverityTag evidence={evidence}/></div><dl><div><dt>Task / journey step</dt><dd>{evidence.task||'Not recorded'}{evidence.step&&` / ${evidence.step}`}</dd></div><div><dt>Journey impact</dt><dd>{OUTCOME_LABEL[evidence.outcome]}</dd></div><div><dt>Recovery effort</dt><dd>{RECOVERY_LABEL[evidence.recovery]}</dd></div>{evidence.recovery==='workaround'&&EFFORT_FIELDS.map(f=><div key={f.key}><dt>{f.label}</dt><dd>{evidence[f.key]??'Unknown'}</dd></div>)}</dl><div className="journey-score-pair"><Score label="Journey impact" score={s.impact}/><Score label="Recovery effort" score={s.effort}/></div><p className="journey-note">{s.reason}</p>{evidence.note&&<p className="journey-note">{evidence.note}</p>}</div>
}
function Score({label,score}:{label:string;score:number|null}){return <div className="journey-score"><div><span>{label}</span><strong>{score===null?'N/A':`${score}/100`}</strong></div><div className="journey-meter" aria-hidden="true"><i style={{width:`${score??0}%`}}/></div></div>}
export function JourneyEditor({evidence,onSave}:{evidence:JourneyEvidence;onSave:(e:JourneyEvidence)=>Promise<void>|void}) {
  const [draft,setDraft]=useState(evidence)
  const [busy,setBusy]=useState(false),[status,setStatus]=useState('')
  const patch=(p:Partial<JourneyEvidence>)=>{setDraft(e=>({...e,...p}));setStatus('')}
  const draftEstimate=estimateSeverity(draft)
  async function save(){
    const next:JourneyEvidence={...draft,task:draft.task.trim(),step:draft.step.trim(),note:draft.note.trim(),source:'reviewer-entered'}
    if(next.recovery!=='workaround')for(const f of EFFORT_FIELDS)next[f.key]=next.recovery==='not-needed'?0:null
    if(!validEvidence(next)){setStatus('Enter valid nonnegative whole numbers.');return}
    setBusy(true);setStatus('')
    try{await onSave(next);setDraft(next);setStatus('Assessment saved.')}catch{setStatus('Could not save. Your draft is preserved.')}finally{setBusy(false)}
  }
  return <section className="journey-assessment" aria-label="User journey and severity assessment"><header><div className="journey-icon"><Bot size={21}/></div><div><h3>AI severity prediction</h3><p>Journey + recovery rubric preview</p></div></header><ResearchEvidenceSummary evidence={evidence}/><details className="journey-editor"><summary>Record / update journey evidence</summary><form onSubmit={e=>{e.preventDefault();void save()}}><fieldset disabled={busy}><label>Target user task<input value={draft.task} maxLength={180} placeholder="e.g. Create an account" onChange={e=>patch({task:e.target.value})}/></label><label>Affected page / task step<input value={draft.step} maxLength={180} placeholder="e.g. Registration / enter password" onChange={e=>patch({step:e.target.value})}/></label><label>User journey impact<select value={draft.outcome} onChange={e=>patch({outcome:e.target.value as JourneyEvidence['outcome']})}>{JOURNEY.map(v=><option key={v} value={v}>{OUTCOME_LABEL[v]}</option>)}</select></label><label>Recovery effort<select value={draft.recovery} onChange={e=>patch({recovery:e.target.value as JourneyEvidence['recovery']})}>{RECOVERY.map(v=><option key={v} value={v}>{RECOVERY_LABEL[v]}</option>)}</select></label>{draft.recovery==='workaround'&&<><p className="journey-note">Enter extra effort beyond a normal, successful task. Leave unknown measurements empty.</p><div className="journey-effort-fields">{EFFORT_FIELDS.map(f=><label key={f.key}>{f.label}<input type="number" min="0" max="100000" step="1" value={draft[f.key]??''} placeholder="Unknown" onChange={e=>patch({[f.key]:e.target.value===''?null:Number(e.target.value)})}/></label>)}</div></>}<label>Evidence / workaround notes<textarea rows={3} maxLength={1000} placeholder="Describe observations, baseline and workaround. Do not enter personal data." value={draft.note} onChange={e=>patch({note:e.target.value})}/></label><div className="journey-draft"><span>Draft estimate</span><SeverityTag evidence={draft}/><p>{draftEstimate.reason}</p></div><button className="btn btn-primary" type="submit" disabled={busy}>{busy?'Saving…':'Save assessment'}</button><button className="btn" type="button" onClick={()=>{setDraft({...EMPTY_EVIDENCE});setStatus('')}}>Clear draft</button>{status&&<p role="status" className="journey-note">{status}</p>}</fieldset></form></details><details className="journey-editor"><summary>Scoring method</summary><p className="journey-note">Journey scores: unaffected 0, delayed 30, impaired 65, blocked 100. Recovery scores: no recovery needed 0; no workaround 100; otherwise the average of normalized extra clicks (cap 10), retries (5), scroll actions (10), and seconds (120). Overall score = 60% journey + 40% recovery. Low 0–24, Medium 25–54, High 55–79, Critical 80–100. These weights and thresholds are illustrative, not calibrated.</p></details><p className="journey-disclaimer"><CircleAlert size={14}/> Prototype scoring, not trained AI inference or validated severity.</p></section>
}
export function FindingJourneyEditor({finding}:{finding:Finding}) {
  const {data,mode,update}=useApp()
  const evidence=evidenceFor(data.journeyEvidence,finding.id,mode==='demo')
  return <JourneyEditor key={finding.id} evidence={evidence} onSave={e=>update(d=>({...d,journeyEvidence:{...d.journeyEvidence,[finding.id]:e}}))}/>
}
