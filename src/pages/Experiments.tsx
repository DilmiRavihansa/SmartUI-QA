import { ResearchWorkflow } from '../components/JourneyResearch'
import { SEVERITY_METHOD } from '../lib/severity'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Activity, ArrowRight, BarChart3, Bot, CheckCircle2, ChevronRight, CircleAlert, ClipboardCheck, Crosshair, Database, Download, FileChartColumn, FlaskConical, GitCompare, Grid2X2, Layers3, LockKeyhole, Radar, ScanLine, ShieldCheck, Workflow } from 'lucide-react'
import { useApp } from '../lib/store'
import { download } from '../components/ui'
import { fmt, f1, fpPer100, precision, recall } from '../lib/metrics'
import './Experiments.css'

const METHODS = [
  { k: 'A', name: 'DOM geometry alone', desc: 'Rectangle intersections, clipped text and document width.', icon:Crosshair, features:['DOM geometry'], detail:'Baseline method. Uses element rectangles and document dimensions to flag possible layout defects.' },
  { k: 'B', name: 'Geometry plus visible pixel checks', desc: 'Adds isolated recapture and obscured-pixel estimate.', icon:ScanLine, features:['DOM geometry','Visible pixels'], detail:'Adds visual evidence to distinguish geometric intersections from potentially obscured content.' },
  { k: 'C', name: 'Geometry, pixels and CSS context', desc: 'Adds hit testing, stacking, role and focusability.', icon:Layers3, features:['DOM geometry','Visible pixels','CSS context'], detail:'Adds interaction and contextual evidence to investigate whether flagged layout defects impede usability.' },
] as const
const METRICS=[
  {key:'precision',label:'Precision',formula:'TP / (TP + FP)',description:'Proportion of predicted positive cases that are correct.',calculate:()=>precision({tp:0,fp:0,fn:0})},
  {key:'recall',label:'Recall',formula:'TP / (TP + FN)',description:'Proportion of ground-truth positive cases detected.',calculate:()=>recall({tp:0,fp:0,fn:0})},
  {key:'f1',label:'F1 score',formula:'2TP / (2TP + FP + FN)',description:'Combined balance of precision and recall.',calculate:()=>f1({tp:0,fp:0,fn:0})},
  {key:'fp',label:'FP / 100',formula:'FP per 100 candidates',description:'False positives normalized to the number of candidates.',calculate:()=>fpPer100({tp:0,fp:0,fn:0},0)},
] as const
const zero={tp:0,fp:0,fn:0}
const settings={schema:'smartui-eval-settings/1',methods:METHODS.map(m=>({id:m.k,name:m.name})),split:'by website before model selection; near-identical views kept together',thresholdsLocked:false,matching:'one-to-one by page, width, category and affected element; missed ground truth counts as FN',metrics:{precision:'TP/(TP+FP)',recall:'TP/(TP+FN)',f1:'2TP/(2TP+FP+FN)',fpPer100Candidates:'FP/candidates*100'},undefinedMetric:'N/A',frozenCaptures:null,heldOutSites:null,journeySeverity:{method:SEVERITY_METHOD,weights:{journey:0.6,recovery:0.4},plannedComparisons:['visual-only severity baseline','journey impact only','journey impact + recovery effort','trained AI using both features'],label:'Independent user-task severity labels',evaluation:'Held-out sites; macro F1, ordinal MAE and per-level confusion matrix',evaluated:false}}

export default function Experiments() {
  const { findings, data, mode, liveAvailable }=useApp()
  const [selected,setSelected]=useState<(typeof METHODS)[number]['k']>('A')
  const [metric,setMetric]=useState<(typeof METRICS)[number]['key']>('precision')
  const method=METHODS.find(m=>m.k===selected)!
  const activeMetric=METRICS.find(m=>m.key===metric)!
  const labeled=findings.filter(f=>data.annotations.some(a=>a.captureId===f.id&&!a.missed)).length
  const paired=findings.filter(f=>['A','B'].every(r=>data.annotations.some(a=>a.captureId===f.id&&a.reviewer===r&&!a.missed))).length
  const stats=[
    {label:'Comparison methods',value:METHODS.length,icon:Layers3,tone:'cyan',note:'Planned protocol'},
    {label:'Labeled pilot captures',value:labeled,icon:ClipboardCheck,tone:'green',note:`${paired} second-reviewed`},
    {label:'Held-out sites',value:'N/A',icon:Database,tone:'violet',note:'Not configured'},
    {label:'Completed evaluations',value:0,icon:Activity,tone:'amber',note:'No evaluation yet'}
  ]
  return <div className="experiment-page">
    <header className="experiment-page-heading">
      <div><span className="experiment-kicker"><FlaskConical size={15}/> Research workspace</span><h1>Experiments</h1><p>Compare layout-detection methods on the same held-out sites and frozen captures.</p></div>
      <div className="experiment-heading-actions"><Link className="btn" to="/dataset"><Database size={16}/> Dataset</Link><button className="btn btn-primary" onClick={()=>download('evaluation-settings.json','application/json',JSON.stringify(settings,null,2))}><Download size={16}/> Evaluation settings</button></div>
    </header>
    <ResearchWorkflow findings={findings}/>
    <section className="experiment-console" aria-label="Evaluation command center">
      <header className="experiment-console-head"><div><span className="experiment-head-icon"><Radar size={23}/></span><div><h2>AI research command center</h2><p>{mode==='demo'?'Demo workspace':'Real workspace'} / Method evaluation and experimental protocol</p></div></div><span className="experiment-status"><span/> Evaluation not started</span></header>
      <div className="experiment-kpis">{stats.map(s=><div className={`experiment-kpi experiment-tone-${s.tone}`} key={s.label}><span className="experiment-kpi-icon"><s.icon size={21}/></span><div><span>{s.label}</span><strong>{s.value}</strong><small>{s.note}</small></div></div>)}</div>
      <div className="experiment-main-grid">
        <section className="experiment-panel experiment-methods">
          <header className="experiment-panel-head"><span className="experiment-panel-icon"><GitCompare size={18}/></span><div><h3>Method comparison lab</h3><p>Select a method to inspect its evidence pipeline.</p></div></header>
          <div className="experiment-research-question"><span><Crosshair size={16}/> Research question</span><p>Can user journey impact and recovery effort improve severity prediction over visual-only evidence? Evaluate geometry, pixels and CSS as detection baselines, then compare severity models using independent task labels.</p></div>
          <div className="experiment-method-list" role="group" aria-label="Select comparison method">
            {METHODS.map(m=><button type="button" key={m.k} aria-pressed={selected===m.k} onClick={()=>setSelected(m.k)} className={`experiment-method-card experiment-method-${m.k.toLowerCase()} ${selected===m.k?'experiment-method-selected':''}`}>
              <span className="experiment-method-icon"><m.icon size={22}/></span>
              <span className="experiment-method-copy"><span><b>Method {m.k}</b><strong>{m.name}</strong></span><small>{m.desc}</small><span className="experiment-feature-chips">{m.features.map(f=><span key={f}>{f}</span>)}</span></span>
              <ChevronRight size={17}/>
            </button>)}
          </div>
          <div className="experiment-method-detail" aria-live="polite"><div><span className="experiment-detail-code">METHOD {method.k}</span><span className="experiment-tag">Not evaluated</span></div><h4>{method.name}</h4><p>{method.detail}</p><div className="experiment-pipeline" aria-label="Selected method evidence stages">{method.features.map((f,i)=><div key={f}><span><Layers3 size={14}/> {f}</span>{i<method.features.length-1&&<ArrowRight size={14}/>}</div>)}<span className="experiment-pipeline-end"><Workflow size={14}/> Candidate evaluation</span></div><small>Planned evidence sequence, not a running evaluation.</small></div>
        </section>
        <aside className="experiment-panel experiment-monitor" aria-label="Evaluation readiness">
          <header className="experiment-panel-head"><span className="experiment-panel-icon"><Bot size={18}/></span><div><h3>Evaluation assistant</h3><p>Research readiness monitor</p></div><span className="experiment-status experiment-waiting"><span/> Standby</span></header>
          <div className="experiment-core-stage" aria-hidden="true"><span className="experiment-core-grid"/><span className="experiment-orbit experiment-orbit-one"/><span className="experiment-orbit experiment-orbit-two"/><span className="experiment-orbit experiment-orbit-three"/><span className="experiment-core-ticks"/><span className="experiment-core-sphere"><Bot size={42} strokeWidth={1.4}/></span></div>
          <div className="experiment-monitor-state"><span><LockKeyhole size={15}/> Awaiting held-out data</span><p>Evaluation is not available yet. No model performance or accuracy has been measured.</p></div>
          <div className="experiment-readiness">
            <div><span className={`experiment-check-icon ${labeled?'experiment-check-ok':''}`}>{labeled?<CheckCircle2 size={16}/>:<CircleAlert size={16}/>}</span><span><strong>Pilot annotation</strong><small>Dataset examples labeled</small></span><b>{labeled}</b></div>
            <div><span className={`experiment-check-icon ${paired?'experiment-check-ok':''}`}>{paired?<CheckCircle2 size={16}/>:<CircleAlert size={16}/>}</span><span><strong>Second review</strong><small>Paired reviewer labels</small></span><b>{paired}</b></div>
            <div><span className="experiment-check-icon"><LockKeyhole size={16}/></span><span><strong>Held-out sites</strong><small>Split by website first</small></span><b>Not set</b></div>
            <div><span className="experiment-check-icon"><LockKeyhole size={16}/></span><span><strong>Frozen captures</strong><small>Identical inputs for A, B and C</small></span><b>Not set</b></div>
            <div><span className="experiment-check-icon"><LockKeyhole size={16}/></span><span><strong>Thresholds</strong><small>Lock before held-out evaluation</small></span><b>Unlocked</b></div>
          </div>
          <div className="experiment-worker-note"><span className={`experiment-worker-dot ${liveAvailable?'experiment-worker-online':''}`}/><div><strong>{liveAvailable?'Capture worker reachable':'Capture worker disconnected'}</strong><p>Capture availability is separate from experimental evaluation.</p></div></div>
          <Link className="experiment-primary" to="/dataset"><Database size={15}/> Open dataset <ArrowRight size={15}/></Link>
        </aside>
      </div>
      <section className="experiment-panel experiment-protocol"><header className="experiment-panel-head"><span className="experiment-panel-icon"><GitCompare size={18}/></span><div><h3>Journey-based severity evaluation</h3><p>Proposed ablation study — no measured results yet</p></div></header><div className="experiment-protocol-grid"><div><span>Baseline</span><strong>Visual-only severity</strong><p>Compare with geometry, pixel and CSS features.</p></div><div><span>Impact only</span><strong>User journey</strong><p>Task completion and affected step.</p></div><div><span>Combined</span><strong>Journey + recovery</strong><p>Extra clicks, retries, scrolling and time.</p></div><div><span>Future model</span><strong>AI severity prediction</strong><p>Train on independent severity labels. Evaluate macro F1 and ordinal mean absolute error on held-out sites.</p></div></div></section>
      <section className="experiment-panel experiment-results" aria-label="Evaluation results">
        <header className="experiment-panel-head"><span className="experiment-panel-icon"><BarChart3 size={19}/></span><div><h3>Evaluation results</h3><p>Performance metrics appear after a valid held-out evaluation.</p></div><span className="experiment-tag">No recorded run</span></header>
        <div className="experiment-results-grid">
          <div className="experiment-metric-summary">
            <div className="experiment-metric-tabs" role="group" aria-label="Select metric for comparison">{METRICS.map(m=><button type="button" key={m.key} aria-pressed={metric===m.key} onClick={()=>setMetric(m.key)}>{m.label}</button>)}</div>
            <div className="experiment-metric-title"><div><h4>{activeMetric.label}</h4><p>{activeMetric.description}</p></div><span>{activeMetric.formula}</span></div>
            <div className="experiment-chart" role="group" aria-label={`${activeMetric.label} by method, no measured values`}>
              {METHODS.map(m=><div className="experiment-chart-row" key={m.k}><span>Method {m.k}</span><div><span>No evaluation data</span></div><strong>{fmt(activeMetric.calculate())}</strong></div>)}
            </div>
            <p className="experiment-help"><CircleAlert size={14}/> N/A means undefined, not zero performance.</p>
          </div>
          <div className="experiment-metric-cards">{METRICS.map(m=><button className={`experiment-metric-card ${metric===m.key?'experiment-metric-active':''}`} type="button" key={m.key} onClick={()=>setMetric(m.key)} aria-pressed={metric===m.key}><span>{m.label}</span><strong>{fmt(m.calculate())}</strong><small>Awaiting evaluation</small></button>)}</div>
        </div>
        <div className="experiment-table-heading"><h4>Detailed method comparison</h4><span>All methods use the same evaluation inputs.</span></div>
        <div className="experiment-table-scroll" tabIndex={0} role="region" aria-label="Scrollable method comparison table">
          <table><caption className="sr-only">Method comparison. All performance values are undefined until a real evaluation exists.</caption>
            <thead><tr>{['Method','N','TP / FP / FN','Precision','Recall','F1','FP per 100 candidates','Runtime per page','95% CI'].map(h=><th scope="col" key={h}>{h}</th>)}</tr></thead>
            <tbody>{METHODS.map(m=><tr key={m.k} className={selected===m.k?'experiment-table-active':''}><th scope="row"><span>Method {m.k}</span>{m.name}</th><td>0</td><td>0 / 0 / 0</td><td>{fmt(precision(zero))}</td><td>{fmt(recall(zero))}</td><td>{fmt(f1(zero))}</td><td>{fmt(fpPer100(zero,0))}</td><td>N/A</td><td>N/A</td></tr>)}</tbody>
          </table>
        </div>
        <details className="experiment-metric-definitions"><summary>Metric definitions and interpretation</summary><ul>{METRICS.map(m=><li key={m.key}><strong>{m.label}</strong> - {m.formula}. {m.description}</li>)}</ul><p>Undefined metrics show N/A. Candidate classification and end-to-end detection will be reported separately, with unresolved labels and abstention coverage shown.</p></details>
      </section>
      <div className="experiment-diagnostics-grid">
        <section className="experiment-panel experiment-diagnostic"><header className="experiment-panel-head"><span className="experiment-panel-icon"><Grid2X2 size={18}/></span><div><h3>Confusion matrices</h3><p>Classification diagnostics</p></div></header><div className="experiment-empty-state"><Grid2X2 size={30}/><strong>Awaiting first evaluation</strong><p>No confusion matrix can be calculated without held-out results.</p></div></section>
        <section className="experiment-panel experiment-diagnostic"><header className="experiment-panel-head"><span className="experiment-panel-icon"><FileChartColumn size={18}/></span><div><h3>Error analysis</h3><p>Inspect false positives and missed findings</p></div></header><div className="experiment-empty-state"><Crosshair size={30}/><strong>No error list yet</strong><p>After the first evaluation, errors will link to the relevant Review examples.</p></div></section>
        <section className="experiment-panel experiment-diagnostic"><header className="experiment-panel-head"><span className="experiment-panel-icon"><ShieldCheck size={18}/></span><div><h3>Adaptive sampling</h3><p>Separate experiment</p></div><span className="experiment-tag">Deferred</span></header><div className="experiment-empty-state"><Workflow size={30}/><strong>Not implemented</strong><p>If added, adaptive sampling will use its own capture budget, not be mixed into methods A, B or C.</p></div></section>
      </div>
      <section className="experiment-panel experiment-protocol"><header className="experiment-panel-head"><span className="experiment-panel-icon"><ClipboardCheck size={18}/></span><div><h3>Evaluation protocol</h3><p>Read-only settings used for the planned comparison</p></div></header><div className="experiment-protocol-grid"><div><span>Dataset split</span><strong>By website</strong><p>Keep near-identical views together before model selection.</p></div><div><span>Matching</span><strong>One-to-one</strong><p>Match by page, width, category and affected element; missed ground truth counts as FN.</p></div><div><span>Thresholds</span><strong>Not locked</strong><p>No thresholds have been frozen for the held-out evaluation.</p></div></div></section>
    </section>
  </div>
}
