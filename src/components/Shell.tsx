import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Bot, ChevronRight, Command, Database, FileText, FlaskConical, FolderKanban, Gauge, ListChecks, Menu, Moon, PanelLeftClose, PanelLeftOpen, Plus, ScanLine, Search, Server, Settings, Sun, X } from 'lucide-react'
import { Logo, Segmented, Wordmark } from './ui'
import { useApp } from '../lib/store'
import './Navigation.css'

export function useMedia(q: string) {
  const [m, setM] = useState(() => matchMedia(q).matches)
  useEffect(() => { const l = matchMedia(q); const f = () => setM(l.matches); l.addEventListener('change', f); f(); return () => l.removeEventListener('change', f) }, [q])
  return m
}
export const NavCtx = createContext<{ openNav: () => void }>({ openNav: () => {} })
export const useNav = () => useContext(NavCtx)

type NavItem = {to:string;label:string;icon:typeof Gauge;keywords?:string}
const groups:{title:string;items:NavItem[]}[] = [
  {title:'Workspace',items:[
    {to:'/overview',label:'Command center',icon:Gauge,keywords:'home dashboard overview'},
    {to:'/projects',label:'Projects',icon:FolderKanban,keywords:'application workspace'},
    {to:'/scans',label:'Scans',icon:ScanLine,keywords:'capture history detection'},
    {to:'/review',label:'Review',icon:ListChecks,keywords:'findings issues verification'},
    {to:'/reports',label:'Reports',icon:FileText,keywords:'export evidence report'},
  ]},
  {title:'Research',items:[
    {to:'/dataset',label:'Dataset',icon:Database,keywords:'annotation labels reviewer'},
    {to:'/experiments',label:'Experiments',icon:FlaskConical,keywords:'methods evaluation metrics'},
  ]},
]
const settingsItem:NavItem={to:'/settings',label:'Settings',icon:Settings,keywords:'theme privacy preferences configuration'}
const EXPANDED_WIDTH=218
const COMPACT_WIDTH=64
const isReviewRoute=(path:string)=>path==='/review'||/\/review\//.test(path)
function itemIsActive(path:string,to:string) {
  if(to==='/review')return isReviewRoute(path)
  if(to==='/scans'&&isReviewRoute(path))return false
  return path===to||path.startsWith(to+'/')
}

function AssistantStatus({compact,onNavigate}:{compact:boolean;onNavigate?:()=>void}) {
  const { liveAvailable,mode }=useApp()
  const status=liveAvailable?'Capture worker reachable':'Capture worker disconnected'
  return <Link to="/settings" onClick={onNavigate} className={`nav-assistant ${compact?'nav-assistant-compact':''}`} title={compact?`System status: ${status}, ${mode} workspace`:undefined} aria-label={`System status. ${status}. ${mode} workspace. Open settings.`}>
    <span className="nav-assistant-orb" aria-hidden="true"><i/><i/><span><Bot size={compact?20:27} strokeWidth={1.65}/></span><b className={`nav-assistant-dot ${liveAvailable?'nav-dot-online':''}`}/></span>
    {!compact&&<div className="nav-assistant-info"><div><strong>QA assistant</strong><span className="nav-assistant-label">Status monitor</span></div><div className="nav-assistant-system"><span className={`nav-worker-dot ${liveAvailable?'nav-dot-online':''}`}/><span>{liveAvailable?'Worker reachable':'Worker disconnected'}</span></div><div className="nav-assistant-mode"><span>{mode==='demo'?'Demo workspace':'Real workspace'}</span><ChevronRight size={12}/></div></div>}
  </Link>
}
function Rail({ compact,onNavigate,onToggle,canToggle,onSearch,onClose }: { compact:boolean;onNavigate?:()=>void;onToggle?:()=>void;canToggle:boolean;onSearch:()=>void;onClose?:()=>void }) {
  const { pathname }=useLocation()
  const { counts,mode }=useApp()
  const link=(it:NavItem)=>{
    const active=itemIsActive(pathname,it.to)
    const pending=it.to==='/review'?counts.pending:0
    return <Link key={it.to} to={it.to} onClick={onNavigate} title={compact?`${it.label}${pending? ` (${pending} pending)`:''}`:undefined} aria-label={pending?`${it.label}, ${pending} pending findings`:it.label} aria-current={active?'page':undefined} className={`nav-rail-link ${active?'nav-rail-link-active':''}`}>
      <span className="nav-link-icon"><it.icon size={18} strokeWidth={1.8} aria-hidden="true"/>{compact&&pending>0&&<i className="nav-link-dot"/>}</span>
      {!compact&&<><span className="nav-link-name">{it.label}</span>{pending>0?<span className="nav-count">{pending}</span>:active?<span className="nav-active-mark" aria-hidden="true"/>:null}</>}
    </Link>
  }
  return <div className={`nav-command-rail ${compact?'nav-rail-compact':''}`}>
    <div className="nav-brand-row"><Link className="nav-brand" to="/overview" onClick={onNavigate} aria-label="SmartUI QA home" title={compact?'SmartUI QA':undefined}><Logo size={compact?31:34}/>{!compact&&<span className="nav-brand-text"><Wordmark/><small>QUALITY COMMAND</small></span>}</Link>{onClose&&<button type="button" className="nav-drawer-close" aria-label="Close navigation" onClick={onClose}><X size={19}/></button>}</div>
    <div className="nav-rail-scroll">
      <div className="nav-quick-actions">
        <Link className="nav-new-scan" to="/scans/new" onClick={onNavigate} aria-label="New scan" title={compact?'New scan':undefined}><Plus size={19}/>{!compact&&<span>New scan</span>}</Link>
        <button type="button" className="nav-search-launch" onClick={onSearch} aria-label="Search navigation" title={compact?'Search navigation (Ctrl+K)':undefined}><Search size={17}/>{!compact&&<><span>Find a page</span><kbd>Ctrl K</kbd></>}</button>
      </div>
      <nav className="nav-primary" aria-label="Primary">
        {groups.map(g=><div className="nav-link-group" key={g.title}>{compact?<div className="nav-group-divider" aria-hidden="true"/>:<h2>{g.title}</h2>}{g.items.map(link)}</div>)}
      </nav>
      <div className="nav-status-section"><AssistantStatus compact={compact} onNavigate={onNavigate}/></div>
    </div>
    <div className="nav-rail-footer">
      {link(settingsItem)}
      {canToggle&&<button type="button" className="nav-collapse-button" onClick={onToggle} aria-label={compact?'Expand navigation':'Collapse navigation'} aria-expanded={!compact} title={compact?'Expand navigation':undefined}>{compact?<PanelLeftOpen size={18}/>:<><PanelLeftClose size={18}/><span>Collapse navigation</span></>}</button>}
      {!compact&&<span className="nav-footer-mode"><span className="nav-mode-dot"/>{mode==='demo'?'Demo mode':'Real mode'}</span>}
    </div>
  </div>
}

function CommandLauncher({open,onClose}:{open:boolean;onClose:()=>void}) {
  const {data}=useApp()
  const nav=useNavigate()
  const dialog=useRef<HTMLDialogElement>(null)
  const queryInput=useRef<HTMLInputElement>(null)
  const [query,setQuery]=useState('')
  const [active,setActive]=useState(0)
  const items:{to:string;label:string;icon:typeof Gauge;group:string;keywords?:string}[]=[
    ...groups.flatMap(g=>g.items.map(i=>({...i,group:g.title}))),
    {...settingsItem,group:'System'},
    {to:'/scans/new',label:'New scan',icon:Plus,group:'Quick actions',keywords:'create capture'},
    {to:'/projects?new=1',label:'New project',icon:FolderKanban,group:'Quick actions',keywords:'create project'},
    ...data.projects.filter(p=>!p.archived).map(p=>({to:`/projects/${p.id}`,label:p.name,icon:FolderKanban,group:'Projects',keywords:p.origin}))
  ]
  const list=items.filter(i=>[i.label,i.group,i.keywords??''].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const current=Math.max(0,Math.min(active,list.length-1))
  useEffect(()=>{
    const el=dialog.current
    if(!el)return
    if(open){
      setQuery('');setActive(0)
      if(!el.open)el.showModal()
      queryInput.current?.focus()
    }else if(el.open)el.close()
  },[open])
  useEffect(()=>{if(open&&list.length)document.getElementById(`nav-command-option-${current}`)?.scrollIntoView({block:'nearest'})},[current,query,open,list.length])
  function choose(to:string){onClose();nav(to)}
  return <dialog className="nav-launcher-dialog" ref={dialog} aria-labelledby="nav-launcher-title" onCancel={e=>{e.preventDefault();onClose()}} onClose={onClose} onClick={e=>{if(e.target===e.currentTarget)onClose()}}>
    <div className="nav-launcher">
      <header className="nav-launcher-header"><span className="nav-launcher-icon"><Command size={20}/></span><div><h2 id="nav-launcher-title">Navigate SmartUI QA</h2><p>Search pages, projects and quick actions</p></div><button type="button" onClick={onClose} aria-label="Close navigation search" className="nav-launcher-close"><X size={19}/></button></header>
      <div className="nav-launcher-search"><Search size={19}/><input ref={queryInput} aria-label="Search navigation and projects" role="combobox" aria-autocomplete="list" aria-expanded={true} aria-controls="nav-command-results" aria-activedescendant={list.length?`nav-command-option-${current}`:undefined} placeholder="Type a page, project or action..." value={query} onChange={e=>{setQuery(e.target.value);setActive(0)}} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();if(list.length)setActive((current+1)%list.length)}else if(e.key==='ArrowUp'){e.preventDefault();if(list.length)setActive((current+list.length-1)%list.length)}else if(e.key==='Enter'){e.preventDefault();if(list[current])choose(list[current].to)}}}/><kbd>Esc</kbd></div>
      <div id="nav-command-results" role="listbox" aria-label="Navigation results" className="nav-launcher-results">
        {list.map((item,i)=><div key={item.to} role="option" id={`nav-command-option-${i}`} aria-selected={i===current} className={`nav-launcher-result ${i===current?'nav-launcher-result-active':''}`} onPointerMove={()=>{if(i!==current)setActive(i)}} onClick={()=>choose(item.to)}><span className="nav-launcher-result-icon"><item.icon size={18}/></span><span><strong>{item.label}</strong><small>{item.group}</small></span><ArrowRight size={15}/></div>)}
        {!list.length&&<div className="nav-launcher-empty"><Search size={27}/><strong>No matching pages</strong><p>Try a different page or project name.</p></div>}
      </div>
      <footer className="nav-launcher-footer"><span><kbd>Up</kbd> <kbd>Down</kbd> Move</span><span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span></footer>
    </div>
  </dialog>
}

const crumbs:Record<string,[string,{label:string;to:string}|null]>={
  overview:['Command center',{label:'New scan',to:'/scans/new'}],projects:['Projects',null],scans:['Scans',{label:'New scan',to:'/scans/new'}],
  review:['Review',null],reports:['Reports',null],dataset:['Dataset',null],experiments:['Experiments',null],settings:['Settings',null],
}
export default function Shell({children}:{children:ReactNode}) {
  const loc=useLocation(),nav=useNavigate()
  const {mode,setMode,data,patch,ws,ready}=useApp()
  const wide=useMedia('(min-width:1080px)'),desktop=useMedia('(min-width:768px)')
  const [collapsed,setCollapsed]=useState(false)
  const [drawer,setDrawer]=useState(false)
  const [launcher,setLauncher]=useState(false)
  const drawerRef=useRef<HTMLDialogElement>(null)
  const reviewRoute=/\/review\//.test(loc.pathname)
  const compact=reviewRoute||!wide||collapsed
  const railWidth=compact?COMPACT_WIDTH:EXPANDED_WIDTH
  useEffect(()=>{setDrawer(false);setLauncher(false)},[loc.pathname])
  useEffect(()=>{if(desktop)setDrawer(false);const el=drawerRef.current;if(!el)return;if(drawer&&!desktop){if(!el.open)el.showModal()}else if(el.open)el.close()},[drawer,desktop])
  useEffect(()=>{const k=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setDrawer(false);setLauncher(v=>!v)}};addEventListener('keydown',k);return()=>removeEventListener('keydown',k)},[])
  const openSearch=()=>{setDrawer(false);setLauncher(true)}
  const seg=loc.pathname.split('/')[1]||'overview'
  const [title,action]=crumbs[seg]??['SmartUI QA',null]
  const overview=seg==='overview'
  const [clock,setClock]=useState(()=>new Date())
  useEffect(()=>{if(!overview)return;const t=window.setInterval(()=>setClock(new Date()),1000);return()=>window.clearInterval(t)},[overview])
  const systemDark=useMedia('(prefers-color-scheme: dark)')
  const dark=ws.theme==='dark'||(ws.theme==='system'&&systemDark)
  const projects=data.projects.filter(p=>!p.archived)
  const act=seg==='projects'?{label:'New project',to:'/projects?new=1'}:seg==='reports'||seg==='dataset'||seg==='experiments'||seg==='settings'?null:action
  const sub=loc.pathname.split('/').slice(2).join(' / ')
  return <NavCtx.Provider value={{openNav:()=>setDrawer(true)}}>
    <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
    {desktop&&<aside className="nav-desktop-rail print:hidden" style={{width:railWidth}}><Rail compact={compact} canToggle={wide&&!reviewRoute} onToggle={()=>setCollapsed(c=>!c)} onSearch={openSearch}/></aside>}
    {!desktop&&<dialog className="nav-mobile-dialog print:hidden" ref={drawerRef} aria-label="Navigation" onCancel={e=>{e.preventDefault();setDrawer(false)}} onClose={()=>setDrawer(false)} onClick={e=>{if(e.target===e.currentTarget)setDrawer(false)}}><div className="nav-mobile-panel"><Rail compact={false} canToggle={false} onNavigate={()=>setDrawer(false)} onClose={()=>setDrawer(false)} onSearch={openSearch}/></div></dialog>}
    <CommandLauncher open={launcher} onClose={()=>setLauncher(false)}/>
    <div style={{marginLeft:desktop?railWidth:0}} className="qa-main min-h-screen min-w-0 print:!ml-0">
      {!reviewRoute&&<header className={`nav-global-header print:hidden ${overview?'nav-overview-header':''}`}>
        <div className="nav-header-context">
          {!desktop&&<button type="button" className="nav-header-icon-button" aria-label="Open navigation" aria-expanded={drawer} onClick={()=>setDrawer(true)}><Menu size={20}/></button>}
          <nav aria-label="Breadcrumb" className="nav-breadcrumb">
            <Link to="/overview" className="nav-breadcrumb-home">SmartUI QA</Link><ChevronRight size={13} aria-hidden="true"/><div><strong>{title}</strong>{sub&&<small title={sub}>{sub}</small>}</div>
          </nav>
        </div>
        {overview&&<div className="nav-header-clock"><span>{clock.toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric',year:'numeric'})}</span><strong>{clock.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit',second:'2-digit'})}</strong></div>}
        <div className="nav-header-actions">
          <button type="button" className="nav-header-icon-button" aria-label="Search navigation" aria-keyshortcuts="Control+K Meta+K" title="Search navigation (Ctrl+K)" onClick={openSearch}><Search size={18}/></button>
          {overview&&<label className="nav-header-mode"><span className="sr-only">Workspace</span><select value={mode} onChange={e=>setMode(e.target.value==='real'?'real':'demo')} aria-label="Workspace mode"><option value="demo">Demo workspace</option><option value="real">Real workspace</option></select></label>}
          <label className="sr-only" htmlFor="header-project">Open project</label>
          <select id="header-project" className="nav-header-project" disabled={!projects.length} value={seg==='projects'&&projects.some(p=>p.id===loc.pathname.split('/')[2])?loc.pathname.split('/')[2]:''} onChange={e=>e.target.value&&nav(`/projects/${e.target.value}`)}><option value="">{projects.length?'Open project':'No projects'}</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select>
          <button type="button" className="nav-header-icon-button" aria-label={dark?'Switch to light theme':'Switch to dark theme'} title={dark?'Switch to light theme':'Switch to dark theme'} onClick={()=>patch({theme:dark?'light':'dark'})}>{dark?<Sun size={18}/>:<Moon size={18}/>}</button>
          {act&&!overview&&<button type="button" className="nav-header-action" aria-label={act.label} title={act.label} onClick={()=>nav(act.to)}><Plus size={17}/><span>{act.label}</span></button>}
        </div>
      </header>}
      {!reviewRoute&&!overview&&<div className="nav-workspace-bar print:hidden"><Segmented label="Workspace" value={mode} onChange={setMode} options={[{v:'demo',label:'Demo workspace'},{v:'real',label:'Real workspace'}]}/><span className="nav-workspace-caption"><span className="nav-mode-dot"/>{mode==='demo'?'Seeded examples with simulated measurements.':'Live scanning requires a reachable worker.'}</span></div>}
      <main id="main" className={reviewRoute?'':overview?'mission-main mx-auto max-w-[1800px] px-3 py-3 md:px-4':'mx-auto max-w-[1600px] px-4 py-6 md:px-7'}>{ready?children:<p className="p-4 text-muted" role="status">Loading workspace.</p>}</main>
    </div>
  </NavCtx.Provider>
}
