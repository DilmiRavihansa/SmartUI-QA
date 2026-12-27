import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowRight, Bot, ChevronRight, CircleAlert, Gauge, ListChecks, ScanLine, Search } from 'lucide-react'
import { FindingJourneyEditor, SeverityTag } from '../components/JourneyResearch'
import { Thumb } from '../components/PagePreview'
import { useApp } from '../lib/store'
import { estimateSeverity, evidenceFor } from '../lib/severity'
import { isSeverityPanel, severityUrl } from '../lib/severityNavigation'
import './SeverityAnalysis.css'

export default function SeverityAnalysis(){
  const {findings,scans,data,mode,setMode}=useApp()
  const [params,setParams]=useSearchParams()
  const [search,setSearch]=useState('')
  const scanId=params.get('scan')??''
  const scan=scans.find(s=>s.id===scanId)
  const focused=params.get('panel')
  const focus=isSeverityPanel(focused)?focused:undefined
  const scoped=findings.filter(f=>!scan||f.scanId===scan.id)
  const ranked=[...scoped].sort((a,b)=>(estimateSeverity(evidenceFor(data.journeyEvidence,b.id,mode==='demo')).score??-1)-(estimateSeverity(evidenceFor(data.journeyEvidence,a.id,mode==='demo')).score??-1))
  const selected=ranked.find(f=>f.id===params.get('finding'))??ranked[0]
  const selectedScan=scans.find(s=>s.id===selected?.scanId)
  const visible=ranked.filter(f=>`${f.id} ${f.title} ${f.category} ${evidenceFor(data.journeyEvidence,f.id,mode==='demo').task}`.toLowerCase().includes(search.trim().toLowerCase()))
  const evidence=scoped.map(f=>evidenceFor(data.journeyEvidence,f.id,mode==='demo'))
  const estimates=evidence.map(estimateSeverity)
  const assessed=estimates.filter(e=>e.score!==null).length
  const high=estimates.filter(e=>e.level==='High'||e.level==='Critical').length
  useEffect(()=>{
    if(!focus||!selected)return
    const el=document.getElementById(`severity-${focus}`)
    if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:'instant'})}
  },[focus,selected?.id])
  const changeScan=(id:string)=>{setParams(id?{scan:id}:{});setSearch('')}
  const choose=(id:string)=>{setParams(p=>{const next=new URLSearchParams(p);next.set('finding',id);next.delete('panel');return next})}
  return <div className="severity-page">
    <header className="severity-page-heading"><div><span><Gauge size={15}/> Research workspace</span><h1>Severity Analysis</h1><p>Assess a UI defect by its impact on a user task and the effort required to recover.</p></div><Link className="btn" to="/scans"><ScanLine size={16}/> View scans</Link></header>
    <section className="severity-console" aria-label="Journey-based defect severity command center">
      <header className="severity-console-head"><div className="severity-brand"><span className="severity-brand-icon"><Bot size={24}/></span><div><h2>Journey-based defect severity</h2><p>{mode==='demo'?'Demo workspace · illustrative evidence':'Real workspace · reviewer-entered evidence'}</p></div></div><span className="severity-prototype"><CircleAlert size={14}/> Prototype model</span></header>
      <div className="severity-stats"><div><span>Recorded defects</span><strong>{scoped.length}</strong></div><div><span>Severity estimated</span><strong>{assessed} <small>/ {scoped.length}</small></strong></div><div><span>High / critical</span><strong>{high}</strong></div><div><span>Unassessed</span><strong>{scoped.length-assessed}</strong></div></div>
      <div className="severity-scope"><label>Scan scope<select value={scan?.id??''} onChange={e=>changeScan(e.target.value)}><option value="">All recorded scans</option>{scans.map(s=><option key={s.id} value={s.id}>{s.run} · {s.url}</option>)}</select></label>{scan&&<Link className="btn btn-sm" to={`/scans/${scan.id}/results`}>Scan results <ChevronRight size={15}/></Link>}</div>
      {selected?<div className="severity-workspace-grid">
        <aside className="severity-queue" aria-label="Select a defect"><header><ListChecks size={20}/><div><h3>Defects</h3><p>Select a candidate to assess</p></div></header><label className="severity-search"><Search size={16}/><input aria-label="Find defect" placeholder="Find a defect or task" value={search} onChange={e=>setSearch(e.target.value)}/></label><div className="severity-queue-count">{visible.length} found · highest severity first</div><div className="severity-queue-list">{visible.map(f=><button key={f.id} type="button" aria-pressed={selected.id===f.id} onClick={()=>choose(f.id)} className="severity-queue-item"><Thumb f={f} size={40}/><div><small>{f.id} · {f.width}px</small><strong>{f.title}</strong><SeverityTag evidence={evidenceFor(data.journeyEvidence,f.id,mode==='demo')}/></div><ChevronRight size={15}/></button>)}{!visible.length&&<p className="severity-queue-empty">No matching defects.</p>}</div></aside>
        <section className="severity-workspace-detail" aria-label="Selected defect assessment"><header className="severity-defect"><Thumb f={selected} size={64}/><div><span>{selected.id} · {selected.width} × {selected.height} px · {selected.category}</span><h2>{selected.title}</h2><p>{selected.summary}</p>{selectedScan&&<small>Recorded page: {selectedScan.url}</small>}</div><Link className="btn btn-sm" to={`/scans/${selected.scanId}/review/${selected.id}`}><ListChecks size={16}/> Review evidence <ArrowRight size={14}/></Link></header><FindingJourneyEditor key={`${mode}:${selected.id}`} finding={selected} expanded focus={focus}/><div className="severity-bottom-links"><Link to={`/reports/${selected.scanId.replace('scan','rep')}`}>Open report <ArrowRight size={15}/></Link><Link to="/dataset">Independent severity labels <ArrowRight size={15}/></Link></div></section>
      </div>:<section className="severity-empty"><span className="severity-brand-icon"><Gauge size={32}/></span><h2>No recorded defects to assess</h2><p>Severity requires a finding and task evidence. Run or open a recorded scan, or switch to demo mode to explore examples. A frontend preview alone produces no live findings.</p><div><Link className="btn btn-primary" to="/scans/new">Open new scan <ArrowRight size={16}/></Link>{mode==='real'&&<button type="button" className="btn" onClick={()=>{setParams({});setMode('demo')}}>Explore demo examples</button>}{scan&&<Link className="btn" to={severityUrl()}>All assessments</Link>}</div></section>}
    </section>
  </div>
}
