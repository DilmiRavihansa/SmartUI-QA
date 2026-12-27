import { severityUrl } from '../lib/severityNavigation'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Bot, CheckCircle2, ChevronLeft, ChevronRight, CircleAlert, Columns2, Crop, Fullscreen, ListChecks, ListFilter, Maximize, Menu, Monitor, Radar, RotateCcw, Search, ShieldAlert, X, ZoomIn, ZoomOut } from 'lucide-react'
import { useApp } from '../lib/store'
import { WIDTHS, type Finding } from '../lib/fixtures'
import { Illustrative, PredictionBadge, ReviewBadge } from '../components/ui'
import { Thumb } from '../components/PagePreview'
import Stage, { cropRect, regionsOf, type Mode, type Sel } from '../components/Stage'
import Inspector from '../components/Inspector'
import DecisionForm, { type Draft } from '../components/DecisionForm'
import { useMedia, useNav } from '../components/Shell'
import './Review.css'

const MODES: { v: Mode; label: string }[] = [{ v: 'original', label: 'Original' }, { v: 'bounds', label: 'Element bounds' }, { v: 'obstruction', label: 'Visible obstruction' }]

function Resizer({ value, onChange, min, max, label, dir }: { value: number; onChange: (n: number) => void; min: number; max: number; label: string; dir: 1 | -1 }) {
  const down = (e: React.PointerEvent) => {
    const sx = e.clientX, sv = value
    const mv = (m: PointerEvent) => onChange(Math.min(max, Math.max(min, sv + dir * (m.clientX - sx))))
    const up = () => { removeEventListener('pointermove', mv); removeEventListener('pointerup', up) }
    addEventListener('pointermove', mv); addEventListener('pointerup', up)
  }
  return (
    <div role="separator" aria-orientation="vertical" aria-label={label} aria-valuenow={value} aria-valuemin={min} aria-valuemax={max} tabIndex={0} onPointerDown={down}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft') onChange(Math.min(max, Math.max(min, value - 16 * dir))); if (e.key === 'ArrowRight') onChange(Math.min(max, Math.max(min, value + 16 * dir))) }}
      className="review-resizer" />
  )
}

function Queue({ list, all, f, params, setP, search, clear, onChoose, onClose }: {
  list: Finding[]; all: Finding[]; f: Finding; params: URLSearchParams; setP: (k: string, v: string) => void
  search: string; clear: () => void; onChoose: () => void; onClose?: () => void
}) {
  const { statusOf } = useApp()
  const pending = all.filter(x => statusOf(x.id) === 'unreviewed').length
  return (
    <section className="review-queue" aria-label="Candidate queue">
      <header className="review-pane-head">
        <span className="review-pane-icon"><ListChecks size={18}/></span>
        <div><h2>Review queue</h2><p>{pending} pending of {all.length} candidates</p></div>
        {onClose && <button className="review-icon-button" aria-label="Close queue" onClick={onClose}><X size={17}/></button>}
      </header>
      <div className="review-queue-controls">
        <div className="review-search"><Search size={16} aria-hidden="true"/><input aria-label="Search by selector or title" placeholder="Search defects..." value={params.get('q') ?? ''} onChange={e => setP('q', e.target.value)}/></div>
        <div className="review-queue-filters">
          {([['type', 'Type', ['overlap', 'clipping', 'overflow']], ['pred', 'Prediction', ['harmful', 'harmless', 'uncertain']], ['status', 'Review', ['unreviewed', 'harmful', 'harmless', 'uncertain']], ['w', 'Width', WIDTHS.map(String)]] as [string,string,string[]][]).map(([k,l,opts]) =>
            <select key={k} aria-label={`Filter by ${l.toLowerCase()}`} value={params.get(k) ?? ''} onChange={e => setP(k,e.target.value)}>
              <option value="">{l}: all</option>{opts.map(o => <option key={o} value={o}>{o === 'unreviewed' ? 'Pending' : k === 'w' ? o+' px' : o.charAt(0).toUpperCase()+o.slice(1)}</option>)}
            </select>)}
        </div>
        <label className="review-unstable"><input type="checkbox" checked={params.get('unstable')==='1'} onChange={e=>setP('unstable',e.target.checked?'1':'')}/> Unstable capture only</label>
        <div className="review-filter-summary"><span aria-live="polite">{list.length} of {all.length} shown</span>{params.toString() && <button onClick={clear}>Clear filters</button>}</div>
      </div>
      <ul className="review-candidates" aria-label="Candidates">
        {list.map(x => <li key={x.id}><Link to={`/scans/${x.scanId}/review/${x.id}${search}`} onClick={onChoose} aria-current={x.id===f.id?'true':undefined} className={`review-candidate ${x.id===f.id?'review-candidate-active':''}`}>
          <div className="review-candidate-top"><Thumb f={x} size={48}/><div><span className="review-candidate-id">{x.id} <span>/ {x.width} px</span></span><strong>{x.title}</strong></div><ChevronRight size={15}/></div>
          <div className="review-candidate-badges"><PredictionBadge p={x.prediction}/><ReviewBadge d={statusOf(x.id)}/></div>
        </Link></li>)}
        {!list.length && <li className="review-no-results"><Search size={24}/><strong>No matching candidates</strong><p>Try changing your search or filters.</p><button className="btn btn-sm" onClick={clear}>Clear filters</button></li>}
      </ul>
    </section>
  )
}
function Canvas({ f, others, selected, onSelect }: { f: Finding; others: Finding[]; selected: Sel; onSelect: (s: Sel) => void }) {
  const [mode, setMode] = useState<Mode>('obstruction')
  const [zoom, setZoom] = useState<number | 'fit'>('fit')
  const [full, setFull] = useState(f.category === 'overflow'); const [crop, setCrop] = useState(false); const [cmp, setCmp] = useState(false)
  const [align, setAlign] = useState<number | null>(null)
  const box = useRef<HTMLDivElement>(null); const [size, setSize] = useState({ w: 600, h: 600 })
  useEffect(() => { setFull(f.category === 'overflow'); setZoom('fit'); setCrop(false); setCmp(false) }, [f.id, f.category])
  useEffect(() => {
    const el = box.current; if (!el) return
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight })); ro.observe(el); setSize({ w: el.clientWidth, h: el.clientHeight }); return () => ro.disconnect()
  }, [])
  const dims = (g: Finding) => crop && g.id === f.id ? cropRect(f) : { w: full ? g.shot.width : g.width, h: g.shot.height }
  const d = dims(f); const otherForSize = others.find(o=>o.id!==f.id && o.width!==f.width)
  const fitS = Math.max(0.1, Math.min((size.w - 32) / (cmp && otherForSize ? d.w + (otherForSize.category === "overflow" ? otherForSize.shot.width : otherForSize.width) + 16 : d.w), (size.h - 58) / (cmp && otherForSize ? Math.max(d.h,otherForSize.shot.height) : d.h), 3))
  const z = zoom === 'fit' ? fitS : zoom
  const other = otherForSize
  const drag = useRef<{ x: number; y: number; l: number; t: number } | null>(null)
  const keyPan = (e: React.KeyboardEvent) => {
    const el = box.current!; const k = e.key
    if (k === 'ArrowLeft') el.scrollLeft -= 40; else if (k === 'ArrowRight') el.scrollLeft += 40; else if (k === 'ArrowUp') el.scrollTop -= 40; else if (k === 'ArrowDown') el.scrollTop += 40; else return
    e.preventDefault()
  }
  const tb = (on: boolean) => `review-tool ${on ? 'review-tool-active' : ''}`
  const step = (m: number) => setZoom(Math.min(4, Math.max(0.1, +(z * m).toFixed(3))))
  const regs = regionsOf(f)
  const onAlign = useCallback((x: number) => setAlign(x), [])
  return (
    <section className="review-evidence" aria-label="Evidence workspace">
      <header className="review-pane-head review-evidence-head"><span className="review-pane-icon"><Monitor size={18}/></span><div><h2>Visual evidence</h2><p>{f.id} / {f.width} x {f.height} CSS px</p></div><Illustrative/></header><div className="review-evidence-toolbar">
        <div role="radiogroup" aria-label="Overlay mode" className="review-mode-group">
          {MODES.map((m) => <button key={m.v} role="radio" aria-checked={mode === m.v} className={tb(mode === m.v)} onClick={() => setMode(m.v)}>{m.label}</button>)}
        </div>
        <span className="review-toolbar-divider" />
        <button className={tb(zoom === 'fit')} onClick={() => setZoom('fit')} aria-pressed={zoom === 'fit'}><Maximize size={14} aria-hidden />Fit</button>
        <button className={tb(zoom === 1)} onClick={() => setZoom(1)} aria-pressed={zoom === 1}>100%</button>
        <button className="review-tool review-tool-icon" aria-label="Zoom out" onClick={() => step(1 / 1.25)}><ZoomOut size={14} /></button>
        <span className="review-zoom" aria-live="polite">{Math.round(z * 100)}%</span>
        <button className="review-tool review-tool-icon" aria-label="Zoom in" onClick={() => step(1.25)}><ZoomIn size={14} /></button>
        <button className="review-tool" aria-label="Reset view" onClick={() => { setZoom('fit'); setCrop(false); if (box.current) { box.current.scrollLeft = 0; box.current.scrollTop = 0 } }}><RotateCcw size={14} aria-hidden /><span className="hidden xl:inline">Reset</span></button>
        <button className={tb(full)} aria-pressed={full} onClick={() => { setFull(!full); setCrop(false) }}><Fullscreen size={14} aria-hidden />Full page</button>
        <button className={tb(crop)} aria-pressed={crop} onClick={() => setCrop(!crop)}><Crop size={14} aria-hidden />Crop</button>
        <button className={tb(cmp)} aria-pressed={cmp} disabled={!other} onClick={() => setCmp(!cmp)}><Columns2 size={14} aria-hidden />Compare widths</button>
      </div>
      <div ref={box} tabIndex={0} role="region" aria-label="Evidence canvas, scrollable. Use arrow keys to pan." onKeyDown={keyPan}
        onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button')) return; const el = box.current!; drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop } }}
        onPointerMove={(e) => { if (!drag.current || !e.buttons) return; const el = box.current!; el.scrollLeft = drag.current.l - (e.clientX - drag.current.x); el.scrollTop = drag.current.t - (e.clientY - drag.current.y) }}
        onPointerUp={() => (drag.current = null)}
        className="review-stage">
        <div className="mx-auto flex w-fit gap-4" style={{ minHeight: '100%', alignItems: 'center' }}>
          <figure className="review-shot">
            <Stage f={f} scale={z} mode={mode} fullPage={full} crop={crop} selected={selected} onSelect={onSelect} onAlign={onAlign} />
            <figcaption className="review-shot-caption">{f.width} × {f.height} px <Illustrative /></figcaption>
          </figure>
          {cmp && other && (
            <figure className="review-shot">
              <Stage f={other} scale={z} mode={mode} fullPage={other.category === 'overflow'} crop={false} selected={null} onSelect={() => {}} />
              <figcaption className="review-shot-caption">{other.width} × {other.height} px · {other.id} <Illustrative /></figcaption>
            </figure>
          )}
        </div>
      </div>
      <div className="review-legend">
        <details>
          <summary className="review-legend-toggle"><ListFilter size={14} aria-hidden />Regions and legend
            <span className="review-alignment" role="status">Overlay alignment: {align === null ? 'checking' : align < 0.5 ? 'verified, offset 0 px' : `off by ${align.toFixed(1)} px`}</span></summary>
          <ul className="mt-1 grid gap-1 sm:grid-cols-2" aria-label="Regions">
            {regs.map((r) => (
              <li key={r.id}><button onClick={() => onSelect(selected === r.id ? null : r.id)} aria-pressed={selected === r.id} className={`review-region ${selected===r.id?'review-region-active':''}`}>
                <span className={`review-region-marker review-region-${r.id}`}>{r.n}</span>
                <span>{r.label} <span className="meta">· {r.desc}</span><span className="mono block text-muted">{r.rect.x}, {r.rect.y}, {r.rect.w} × {r.rect.h}</span></span></button></li>
            ))}
          </ul>
          <p className="meta mt-2 mono">Capture metadata: origin {f.shot.origin.x},{f.shot.origin.y} · scroll {f.shot.scroll.x},{f.shot.scroll.y} · device scale {f.shot.dpr}× · crop offset {crop ? `${cropRect(f).x},${cropRect(f).y}` : '0,0'} · units CSS px</p>
          <p className="meta">Hatching is an estimate of obscured pixels, not a verified pixel mask. Previews are illustrative renderings.</p>
        </details>
      </div>
    </section>
  )
}

export default function Review() {
  const { id, findingId } = useParams()
  const nav = useNavigate()
  const { openNav } = useNav()
  const { findings, scans, mode, statusOf, ws, historyOf, say } = useApp()
  const [sp, setSp] = useSearchParams()
  const phone = !useMedia('(min-width: 768px)')
  const wide = useMedia('(min-width: 1200px)')
  const [qW, setQW] = useState(252)
  const [iW, setIW] = useState(350)
  const [tab,setTab] = useState<'queue'|'evidence'|'decision'>('evidence')
  const [sel,setSel] = useState<Sel>(null)
  const [drafts,setDrafts] = useState<Record<string,Draft>>({})
  const f = findings.find(x=>x.id===findingId && x.scanId===id)
  const scan = scans.find(x=>x.id===id)
  const q=(sp.get('q')??'').toLowerCase()
  const list=useMemo(()=>findings.filter(x=>
    (!q||x.title.toLowerCase().includes(q)||x.target.selector.toLowerCase().includes(q)||(x.cover?.selector??'').toLowerCase().includes(q)) &&
    (!sp.get('type')||x.category===sp.get('type')) && (!sp.get('pred')||x.prediction===sp.get('pred')) &&
    (!sp.get('status')||statusOf(x.id)===sp.get('status')) && (!sp.get('w')||String(x.width)===sp.get('w')) &&
    (sp.get('unstable')!=='1'||x.unstable)),[findings,sp,q,statusOf,ws])
  const setP=(k:string,v:string)=>setSp(p=>{const n=new URLSearchParams(p);v?n.set(k,v):n.delete(k);return n},{replace:true})
  const clear=()=>setSp({}, {replace:true})
  const search=sp.toString()?`?${sp.toString()}`:''
  const idx=f?list.findIndex(x=>x.id===f.id):-1
  const go=useCallback((d:number)=>{
    if(!list.length)return
    const n=list[(Math.max(idx,0)+(idx<0?0:d)+list.length)%list.length]
    if(n)nav(`/scans/${n.scanId}/review/${n.id}${search}`)
  },[list,idx,nav,search])
  useEffect(()=>setSel(null),[findingId])
  const draft=(f&&drafts[f.id])||{decision:null,note:''}
  const setDraft=(d:Draft)=>f&&setDrafts(s=>({...s,[f.id]:d}))
  useEffect(()=>{
    const k=(e:KeyboardEvent)=>{
      const t=e.target as HTMLElement
      if(e.metaKey||e.ctrlKey||e.altKey||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)&&(t as HTMLInputElement).type!=='radio'&&(t as HTMLInputElement).type!=='checkbox'||t.isContentEditable)return
      if(e.key==='j')go(1)
      else if(e.key==='k')go(-1)
      else if(f&&'123'.includes(e.key)&&e.key.length===1)setDraft({...draft,decision:(['harmful','harmless','uncertain'] as const)[+e.key-1]})
    }
    addEventListener('keydown',k)
    return()=>removeEventListener('keydown',k)
  })
  if(mode==='real')return <Navigate to="/review" replace/>
  if(!f)return <Navigate to={`/scans/scan-024/review/Q-02${search}`} replace/>
  const pending=findings.filter(x=>statusOf(x.id)==='unreviewed').length
  const reviewed=findings.length-pending
  const harmful=findings.filter(x=>x.prediction==='harmful'&&statusOf(x.id)==='unreviewed').length
  const pct=findings.length?Math.round(100*reviewed/findings.length):0
  const last=idx>=list.length-1
  const after=()=>{if(!last)go(1)}
  const form=<DecisionForm f={f} draft={draft} setDraft={setDraft} onSaved={after} last={last}/>
  const pos=idx<0?`- of ${list.length}`:`${idx+1} of ${list.length}`
  const queue=<Queue list={list} all={findings} f={f} params={sp} setP={setP} search={search} clear={clear} onChoose={()=>setTab('evidence')}/>
  const insp=<Inspector f={f} selected={sel} history={historyOf(f.id)} say={say}/>
  const canvas=<Canvas f={f} others={findings} selected={sel} onSelect={setSel}/>
  const quickFilter=(status?:string,pred?:string)=>{
    const p=new URLSearchParams()
    if(status)p.set('status',status)
    if(pred)p.set('pred',pred)
    setSp(p,{replace:true})
    if(!wide)setTab('queue')
  }
  return (
    <div className="review-console">
      <header className="review-top">
        <div className="review-title-group">
          {phone&&<button className="review-icon-button" aria-label="Open navigation" onClick={openNav}><Menu size={20}/></button>}
          <span className="review-brand-icon"><Radar size={24}/></span>
          <div><h1>Review command center</h1><p>{scan?.run??id} / Human verification</p></div>
        </div>
        <div className="review-top-actions">
          <span className="review-demo"><span/> Demo evidence</span>
          <Link className="review-back" to={severityUrl({scanId:f.scanId,findingId:f.id})}><ShieldAlert size={15}/> Severity Analysis</Link>
          <Link className="review-back" to={`/scans/${id}/results`}><ArrowLeft size={15}/> Scan results</Link>
        </div>
      </header>
      <section className="review-overview" aria-label="Review progress">
        <div className="review-progress">
          <span className="review-progress-ring" style={{background:`conic-gradient(var(--qa-tone-83eaf4, #83eaf4) ${pct}%, var(--qa-tone-26485b, #26485b) 0)`}}><span>{pct}%</span></span>
          <div><span>Review completion</span><strong>{reviewed} of {findings.length} reviewed</strong><div className="review-progress-track" role="progressbar" aria-label="Reviewed candidates" aria-valuenow={reviewed} aria-valuemin={0} aria-valuemax={findings.length}><i style={{width:`${pct}%`}}/></div></div>
        </div>
        <button className="review-overview-card review-overview-pending" aria-pressed={sp.get('status')==='unreviewed'&&!sp.get('pred')} onClick={()=>quickFilter('unreviewed')}><span className="review-overview-icon"><CircleAlert size={20}/></span><span><span>Awaiting review</span><strong>{pending}</strong></span><ChevronRight size={15}/></button>
        <button className="review-overview-card review-overview-harm" aria-pressed={sp.get('status')==='unreviewed'&&sp.get('pred')==='harmful'} onClick={()=>quickFilter('unreviewed','harmful')}><span className="review-overview-icon"><ShieldAlert size={20}/></span><span><span>Likely harmful pending</span><strong>{harmful}</strong></span><ChevronRight size={15}/></button>
        <button className="review-overview-card review-overview-all" aria-pressed={!sp.toString()} onClick={()=>quickFilter()}><span className="review-overview-icon"><CheckCircle2 size={20}/></span><span><span>All candidates</span><strong>{findings.length}</strong></span><ChevronRight size={15}/></button>
      </section>
      <div className="review-context">
        <div className="review-context-title"><span className="review-context-id">{f.id}</span><div><h2>{f.title}</h2><p>{f.category} / {f.width} x {f.height} CSS px</p></div></div>
        <div className="review-context-actions">
          <div role="group" aria-label="Viewport switcher" className="review-widths"><Monitor size={15}/>{WIDTHS.map(w=>{const t=findings.find(x=>x.width===w);return <button key={w} disabled={!t} title={t?`${w} px`:`${w} px: no candidate`} aria-label={`${w} pixel viewport`} aria-pressed={w===f.width} onClick={()=>t&&nav(`/scans/${t.scanId}/review/${t.id}${search}`)}>{w}</button>})}</div>
          <div className="review-navigation"><button className="review-icon-button" aria-label="Previous finding (K)" disabled={!list.length} onClick={()=>go(-1)}><ChevronLeft size={18}/></button><span aria-live="polite">{pos}</span><button className="review-icon-button" aria-label="Next finding (J)" disabled={!list.length} onClick={()=>go(1)}><ChevronRight size={18}/></button></div>
        </div>
      </div>
      {wide?<div className="review-main">
        <div className="review-queue-slot" style={{width:qW}}>{queue}</div>
        <Resizer value={qW} onChange={setQW} min={220} max={340} label="Resize queue" dir={1}/>
        {canvas}
        <Resizer value={iW} onChange={setIW} min={310} max={420} label="Resize inspector" dir={-1}/>
        <aside className="review-inspector-slot" style={{width:iW}} aria-label="Evidence inspector and decision"><div key={f.id} className="review-inspector-scroll">{insp}</div>{form}</aside>
      </div>:<>
        <div role="tablist" aria-label="Review sections" className="review-tabs" onKeyDown={e=>{const tabs=(['queue','evidence','decision'] as const);const index=tabs.indexOf(tab);const next=e.key==='ArrowRight'?tabs[(index+1)%3]:e.key==='ArrowLeft'?tabs[(index+2)%3]:e.key==='Home'?tabs[0]:e.key==='End'?tabs[2]:null;if(next){e.preventDefault();setTab(next);document.getElementById(`review-tab-${next}`)?.focus()}}}>{(['queue','evidence','decision'] as const).map(t=><button key={t} id={`review-tab-${t}`} role="tab" aria-controls="review-tab-panel" aria-selected={tab===t} tabIndex={tab===t?0:-1} onClick={()=>setTab(t)}>{t==='queue'?<ListChecks size={16}/>:t==='evidence'?<Monitor size={16}/>:<CheckCircle2 size={16}/>} {t}</button>)}</div>
        <div className="review-tab-content" id="review-tab-panel" role="tabpanel" aria-labelledby={`review-tab-${tab}`}>
          {tab==='queue'&&queue}
          {tab==='evidence'&&canvas}
          {tab==='decision'&&<div className="review-mobile-decision" key={f.id}>{form}{insp}</div>}
        </div>
        <div className="review-bottom"><div><PredictionBadge p={f.prediction}/><ReviewBadge d={statusOf(f.id)}/></div><button className="btn btn-primary" onClick={()=>setTab(tab==='decision'?'evidence':'decision')}>{tab==='decision'?'Back to evidence':'Review decision'} <ChevronRight size={15}/></button></div>
      </>}
    </div>
  )
}
export function ReviewEmpty() {
  return <section className="review-console review-empty-console" aria-label="Review command center">
    <header className="review-top"><div className="review-title-group"><span className="review-brand-icon"><Radar size={24}/></span><div><h1>Review command center</h1><p>Human verification</p></div></div></header>
    <div className="review-empty-panel">
      <div className="review-assistant-orb review-empty-orb" aria-hidden="true"><span/><span/><i><Bot size={40} strokeWidth={1.5}/></i></div>
      <h2>No findings to review</h2>
      <p>Complete a scan or switch to the demo workspace to review example findings, inspect visual evidence and record your decisions.</p>
      <div className="review-empty-actions"><Link to="/scans" className="btn">All scans</Link><Link to="/scans/new" className="btn btn-primary">Configure new scan <ChevronRight size={15}/></Link></div>
    </div>
  </section>
}