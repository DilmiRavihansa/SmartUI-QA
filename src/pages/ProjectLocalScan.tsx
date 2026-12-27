import { JourneyEditor } from '../components/JourneyResearch'
import { EMPTY_EVIDENCE, type JourneyEvidence } from '../lib/severity'
import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, CircleAlert, Monitor, ScanLine, Smartphone, Tablet } from 'lucide-react'
import type { LocalScanResult } from '../../server/localScan'

type ScanStatus = { available: boolean; allowedOrigin: string | null; browserAvailable: boolean }
const unavailable: ScanStatus = { available: false, allowedOrigin: null, browserAvailable: false }
const endpoint = '/__smartui/local-scan'

export function useProjectLocalScan(url: string | null) {
  const [status,setStatus]=useState<ScanStatus|null>(null)
  const [result,setResult]=useState<LocalScanResult|null>(null)
  const [running,setRunning]=useState(false)
  const [error,setError]=useState('')
  const active=useRef<AbortController|null>(null)
  useEffect(()=>{
    const controller=new AbortController()
    fetch(endpoint,{signal:controller.signal,headers:{Accept:'application/json'}}).then(async response=>{
      if(!response.ok||!response.headers.get('content-type')?.includes('application/json'))return unavailable
      const value=await response.json();return typeof value?.available==='boolean'?value:unavailable
    }).then(value=>{if(!controller.signal.aborted)setStatus(value)}).catch(()=>{if(!controller.signal.aborted)setStatus(unavailable)})
    return()=>controller.abort()
  },[])
  useEffect(()=>{active.current?.abort();active.current=null;setRunning(false);setResult(null);setError('');return()=>active.current?.abort()},[url])
  const ready=Boolean(url&&status?.available&&new URL(url).origin===status.allowedOrigin)
  async function start(){
    if(!url||!ready||active.current)return
    const controller=new AbortController();active.current=controller;setRunning(true);setError('');setResult(null)
    try{
      const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify({url,authorized:true}),signal:controller.signal})
      if(!response.headers.get('content-type')?.includes('application/json'))throw new Error('The local scan service is not connected.')
      const value=await response.json()
      if(!response.ok)throw new Error(typeof value?.error==='string'?value.error:'Local scan failed.')
      if(!Array.isArray(value?.captures))throw new Error('The local scanner returned an invalid result.')
      if(!controller.signal.aborted)setResult(value)
    }catch(e){if(!controller.signal.aborted)setError(e instanceof Error?e.message:'Local scan failed.')}
    finally{if(active.current===controller){active.current=null;setRunning(false)}}
  }
  function cancel(){active.current?.abort();active.current=null;setRunning(false);setError('Scan cancelled.')}
  return {status,ready,result,running,error,start,cancel}
}

const categoryLabels={overflow:'Horizontal overflow',clipping:'Clipping',overlap:'Overlap',runtime:'Page error'}
export default function ProjectLocalScanResults({result,running,error}:{result:LocalScanResult|null;running:boolean;error:string}){
  const [selected,setSelected]=useState(0)
  const [finding,setFinding]=useState<number|null>(null)
  const [assessments,setAssessments]=useState<Record<string,JourneyEvidence>>({})
  useEffect(()=>{setSelected(0);setFinding(null);setAssessments({})},[result])
  const captured=result?.captures.filter(c=>c.screenshot).length??0
  const count=result?.captures.reduce((sum,c)=>sum+c.findings.length,0)??0
  const capture=result?.captures[selected]
  const box=capture&&finding!==null?capture.findings[finding]?.rect:null
  return <section className="project-live-results" aria-label="Current localhost scan results">
    <header><ScanLine size={20}/><div><h4>Current localhost scan</h4><p>Real browser screenshots and UI issue candidates</p></div>{result&&<span className="project-issue-count">{count}</span>}</header>
    {running&&<div className="project-live-pending" role="status"><span className="project-live-spinner"/>Scanning mobile, tablet and desktop viewports…</div>}
    {error&&<div className="project-live-error" role="alert"><CircleAlert size={17}/>{error}</div>}
    {result&&<>
      <div className="project-live-summary"><div><strong>{captured}/{result.captures.length}</strong><span>Captured viewports</span></div><div><strong>{count}</strong><span>Issue candidates</span></div></div>
      <div className="project-live-devices" role="group" aria-label="Select scan viewport">{result.captures.map((c,i)=>{const Icon=c.width<600?Smartphone:c.width<1000?Tablet:Monitor;return <button type="button" key={c.width+'x'+c.height} aria-pressed={selected===i} onClick={()=>{setSelected(i);setFinding(null)}}><Icon size={17}/><span>{c.width} × {c.height}</span></button>})}</div>
      {capture&&<>
        {capture.screenshot&&<div className="project-live-screenshot"><div style={{maxWidth:Math.round(340*capture.width/capture.height)+'px'}}><img src={'data:image/jpeg;base64,'+capture.screenshot} alt={`Captured localhost page at ${capture.width} by ${capture.height} pixels`}/>{box&&<span className="project-live-highlight" style={{left:100*box.x/capture.width+'%',top:100*box.y/capture.height+'%',width:100*box.w/capture.width+'%',height:100*box.h/capture.height+'%'}}/>}</div></div>}
        {capture.error&&<p className="project-file-error" role="status">{capture.error}</p>}
        <div className="project-live-findings">{capture.findings.map((issue,i)=><button type="button" key={i} aria-pressed={finding===i} onClick={()=>setFinding(finding===i?null:i)}><span className="project-live-finding-type">{categoryLabels[issue.category]}</span><strong>{issue.title}</strong><small>{issue.detail}</small>{issue.rect&&<span className="project-live-finding-link">{finding===i?'Hide evidence highlight':'Show screenshot location'}</span>}</button>)}</div>
        {finding!==null&&capture.findings[finding]&&<><p className="project-evidence-help">Task assessment for the selected candidate. Inputs are kept for this scan session only.</p><JourneyEditor expanded key={`${selected}:${finding}`} evidence={assessments[`${selected}:${finding}`]??EMPTY_EVIDENCE} onSave={e=>setAssessments(a=>({...a,[`${selected}:${finding}`]:e}))}/></>}
        {!capture.findings.length&&!capture.error&&<p className="project-live-clear"><CheckCircle2 size={17}/> No candidates found by these checks in this viewport.</p>}
      </>}
      <p className="project-evidence-help">Heuristic findings require human verification. Only the entered page and its initial visible viewport are inspected. {result.blockedRequests>0?`${result.blockedRequests} off-origin or non-read requests blocked; layout may differ.`:'External requests are restricted.'}</p>
    </>}
    {!result&&!running&&!error&&<p className="project-evidence-help">Run an authorized localhost scan to see its screenshots and detected candidates here.</p>}
  </section>
}
