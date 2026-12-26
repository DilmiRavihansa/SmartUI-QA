import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Bot, CheckCircle2, ChevronRight, CircleAlert, Database, FlaskConical, Flame, Flower2, Gem, HardDrive, Hexagon, Leaf, LockKeyhole, Monitor, Moon, Palette, Radar, RotateCcw, Server, Settings2, ShieldCheck, Smartphone, Snowflake, Sparkles, Sun, Trash2, Workflow, Zap } from 'lucide-react'
import { PALETTES, isCustomTheme, themeColor, type ApplicationTheme } from '../lib/themes'
import { useApp } from '../lib/store'
import './Settings.css'

const NAV=[
  {id:'appearance',name:'Appearance',description:'Theme and visual preferences',icon:Palette},
  {id:'capture',name:'Capture & privacy',description:'Viewports, retention and masking',icon:ShieldCheck},
  {id:'workspace',name:'Workspace & worker',description:'Mode and capture connection',icon:Server},
  {id:'modules',name:'AI & optional modules',description:'Feature availability and research',icon:Bot},
  {id:'data',name:'Data management',description:'Reset or delete workspace data',icon:Database},
] as const
const THEMES=[
  {value:'system',name:'System',description:'Follow your device',icon:Monitor},
  {value:'light',name:'Light',description:'Bright application shell',icon:Sun},
  {value:'dark',name:'Dark',description:'Original cyan command console',icon:Moon},
  {value:'aurora',name:PALETTES.aurora.name,description:PALETTES.aurora.description,icon:Sparkles},
  {value:'emerald',name:PALETTES.emerald.name,description:PALETTES.emerald.description,icon:Leaf},
  {value:'ember',name:PALETTES.ember.name,description:PALETTES.ember.description,icon:Flame},
  {value:'glacier',name:PALETTES.glacier.name,description:PALETTES.glacier.description,icon:Snowflake},
  {value:'obsidian',name:PALETTES.obsidian.name,description:PALETTES.obsidian.description,icon:Gem},
  {value:'rose',name:PALETTES.rose.name,description:PALETTES.rose.description,icon:Flower2},
  {value:'lime',name:PALETTES.lime.name,description:PALETTES.lime.description,icon:Zap},
  {value:'titanium',name:PALETTES.titanium.name,description:PALETTES.titanium.description,icon:Hexagon},
] as const
function themePreview(value:ApplicationTheme):CSSProperties|undefined {
  if(!isCustomTheme(value))return undefined
  return {'--preview-bg':themeColor('#0c2034',value),'--preview-side':themeColor('#07131f',value),'--preview-panel':themeColor('#21495f',value),'--preview-accent':themeColor('#75e9f5',value),'--preview-line':themeColor('#446b83',value)} as CSSProperties
}
const MODULES=[
  {name:'axe-core accessibility checks',reason:'Optional module is not installed.',icon:ShieldCheck},
  {name:'Adaptive width sampling',reason:'Not implemented. Planned as a separate experiment.',icon:Smartphone},
  {name:'Learned classifier',reason:'Needs labeled data and a completed evaluation first.',icon:Workflow},
] as const
const PRESETS=[[360,800],[390,844],[768,1024],[1024,768],[1440,900]]

export default function Settings() {
  const { ws,patch,resetDemo,deleteData,liveAvailable,mode,setMode,data,findings }=useApp()
  const [active,setActive]=useState<(typeof NAV)[number]['id']>('appearance')
  const [typed,setTyped]=useState('')
  const [confirm,setConfirm]=useState<'reset'|'delete'|null>(null)
  useEffect(()=>{setConfirm(null);setTyped('')},[mode,active])
  const section=NAV.find(n=>n.id===active)!
  const counts={projects:data.projects.length,annotations:data.annotations.length,reviewEntries:Object.values(data.reviews).reduce((n,h)=>n+h.length,0)}
  const labeled=findings.filter(f=>data.annotations.some(a=>a.captureId===f.id&&!a.missed)).length
  const currentTheme=THEMES.find(t=>t.value===ws.theme)!
  const statusCards=[
    {title:'Appearance',value:currentTheme.name,note:'Current theme',icon:currentTheme.icon,tone:'cyan'},
    {title:'Retention',value:`${ws.retentionDays} days`,note:'Capture retention preference',icon:HardDrive,tone:'violet'},
    {title:'Privacy',value:ws.maskScreenshots?'Masking on':'Masking off',note:'Screenshot protection',icon:ShieldCheck,tone:'green'},
    {title:'Capture worker',value:liveAvailable?'Reachable':'Disconnected',note:liveAvailable?'Connection available':'Live capture unavailable',icon:Server,tone:'amber'}
  ]
  return <div className="settings-page">
    <header className="settings-page-heading"><div><span className="settings-kicker"><Settings2 size={15}/> System configuration</span><h1>Settings</h1><p>Manage appearance, capture privacy, workspace preferences and research modules.</p></div><span className="settings-page-mode"><span className="settings-dot"/> {mode==='demo'?'Demo workspace':'Real workspace'}</span></header>
    <section className="settings-console" aria-label="System settings command center">
      <header className="settings-console-head"><div><span className="settings-head-icon"><Radar size={24}/></span><div><h2>System control center</h2><p>Current configuration and module availability</p></div></div><span className="settings-status"><span className="settings-dot"/> Workspace-backed preferences</span></header>
      <div className="settings-kpis">{statusCards.map(s=><div className={`settings-kpi settings-tone-${s.tone}`} key={s.title}><span className="settings-kpi-icon"><s.icon size={21}/></span><div><span>{s.title}</span><strong>{s.value}</strong><small>{s.note}</small></div></div>)}</div>
      <div className="settings-workspace-grid">
        <nav className="settings-panel settings-navigation" aria-label="Settings sections"><header className="settings-panel-head"><span className="settings-panel-icon"><Settings2 size={18}/></span><div><h3>Configuration</h3><p>Choose a category</p></div></header><div className="settings-nav-list">{NAV.map(n=><button type="button" key={n.id} aria-pressed={active===n.id} onClick={()=>setActive(n.id)} className={`settings-nav-item ${active===n.id?'settings-nav-active':''}`}><span className="settings-nav-icon"><n.icon size={18}/></span><span><strong>{n.name}</strong><small>{n.description}</small></span><ChevronRight size={14}/></button>)}</div></nav>
        <section className="settings-panel settings-content" aria-label={section.name}>
          <header className="settings-panel-head"><span className="settings-panel-icon"><section.icon size={19}/></span><div><h3>{section.name}</h3><p>{section.description}</p></div></header>
          {active==='appearance'&&<div className="settings-content-body">
            <div className="settings-subheading"><h4>Application theme</h4><p>Choose a theme to personalize the command center, navigation and workspace panels. Your selection is saved automatically.</p></div>
            <div className="settings-theme-collection">
            {([{title:'Standard themes',themes:THEMES.slice(0,3)},{title:'Command center collection',themes:THEMES.slice(3)}]).map(group=><section key={group.title} className="settings-theme-group"><h5>{group.title}</h5><div className="settings-theme-grid" role="group" aria-label={group.title}>
              {group.themes.map(t=><button type="button" key={t.value} aria-pressed={ws.theme===t.value} onClick={()=>patch({theme:t.value})} className={`settings-theme-card ${ws.theme===t.value?'settings-theme-selected':''}`}><span className={`settings-theme-preview settings-theme-${t.value}`} style={themePreview(t.value)} aria-hidden="true"><i/><span><i/><i/><i/><i/></span></span><span className="settings-theme-card-title"><t.icon size={16}/><strong>{t.name}</strong>{ws.theme===t.value&&<CheckCircle2 size={15}/>}</span><small>{t.description}</small></button>)}
            </div></section>)}
            </div>
            <div className="settings-info-row"><Palette size={18}/><div><strong>Current theme: {currentTheme.name}</strong><p>{isCustomTheme(ws.theme)?'Your custom palette is saved in this browser and applied across the command center.':'Standard themes preserve the original command-center appearance.'} Captured screenshots, evidence overlays, status colors and printable report content retain their original colors.</p></div></div>
          </div>}
          {active==='capture'&&<div className="settings-content-body">
            <div className="settings-subheading"><h4>Viewport presets</h4><p>Default responsive capture dimensions. Edit per scan or project.</p></div>
            <div className="settings-viewport-grid">{PRESETS.map(([w,h])=><div key={w}>{w<600?<Smartphone size={21}/>:<Monitor size={21}/>}<strong>{w} x {h}</strong><small>{w<600?'Mobile':w<900?'Tablet':'Desktop'}</small></div>)}</div>
            <div className="settings-link-row"><Link to="/scans/new" className="settings-secondary">New scan <ArrowRight size={14}/></Link><Link to="/projects" className="settings-secondary">Projects <ArrowRight size={14}/></Link></div>
            <div className="settings-divider"/>
            <div className="settings-subheading"><h4>Capture retention</h4><p>Choose how long captures should be retained.</p></div>
            <fieldset className="settings-retention-options"><legend className="sr-only">Capture retention days</legend>{[7,30,90].map(d=><label key={d} className={`settings-retention-card ${ws.retentionDays===d?'settings-retention-selected':''}`}><input type="radio" name="retention" checked={ws.retentionDays===d} onChange={()=>patch({retentionDays:d})}/><span><strong>{d}</strong><small>days</small></span></label>)}</fieldset><p className="settings-help">Stored as a preference in this browser. Server-side retention will be enforced once the worker exists.</p>
            <div className="settings-divider"/>
            <div className="settings-protection"><span className="settings-module-icon"><ShieldCheck size={22}/></span><div><h4>Mask sensitive screenshot fields</h4><p>Always on. Disabled because turning it off could expose credentials.</p></div><label className="settings-fixed-toggle"><input type="checkbox" checked disabled aria-label="Mask sensitive screenshot fields (always on)"/><span>Always on</span></label></div>
          </div>}
          {active==='workspace'&&<div className="settings-content-body">
            <div className="settings-subheading"><h4>Workspace mode</h4><p>Choose demo examples or an independent real workspace.</p></div>
            <div className="settings-mode-grid" role="group" aria-label="Workspace mode">{(['demo','real'] as const).map(m=><button key={m} type="button" aria-pressed={mode===m} onClick={()=>setMode(m)} className={`settings-mode-card ${mode===m?'settings-mode-selected':''}`}><span className="settings-module-icon">{m==='demo'?<FlaskConical size={21}/>:<Database size={21}/>}</span><span><strong>{m==='demo'?'Demo workspace':'Real workspace'}</strong><small>{m==='demo'?'Seeded illustrative scan data':'Separate real workspace data'}</small></span>{mode===m&&<CheckCircle2 size={17}/>}</button>)}</div>
            <div className="settings-divider"/>
            <div className="settings-worker-card"><span className="settings-module-icon"><Server size={23}/></span><div><h4>Capture worker</h4><p>{liveAvailable?'Reachable':'Not reachable'}</p><small>{liveAvailable?'Capture connection is available.':'Live capture is disabled until the FastAPI service and Playwright worker are running.'}</small></div><span className={`settings-worker-badge ${liveAvailable?'settings-online':''}`}><span/>{liveAvailable?'Online':'Offline'}</span></div>
            <div className="settings-info-row"><CircleAlert size={18}/><div><strong>Connection status only</strong><p>The settings interface does not start or install the capture worker.</p></div></div><Link to="/scans" className="settings-secondary">View scan workspace <ArrowRight size={14}/></Link>
          </div>}
          {active==='modules'&&<div className="settings-content-body">
            <div className="settings-subheading"><h4>AI and optional modules</h4><p>Feature availability reflects the existing implementation.</p></div>
            <div className="settings-module-list">{MODULES.map(m=><div className="settings-module-card" key={m.name}><span className="settings-module-icon"><m.icon size={21}/></span><div><h4>{m.name}</h4><p>{m.reason}</p></div><label className="settings-fixed-toggle"><input type="checkbox" disabled aria-label={`${m.name} (unavailable)`}/><span>Unavailable</span></label></div>)}</div>
            <div className="settings-info-row"><Bot size={20}/><div><strong>Current assistant: rule-based demo</strong><p>No live model inference is connected. The assistant displays existing configuration and documented demo analysis.</p></div></div>
            <div className="settings-link-row"><Link to="/dataset" className="settings-secondary">Labeled dataset ({labeled}) <ArrowRight size={14}/></Link><Link to="/experiments" className="settings-secondary">Evaluation readiness <ArrowRight size={14}/></Link></div>
          </div>}
          {active==='data'&&<div className="settings-content-body">
            <div className="settings-subheading"><h4>Current workspace data</h4><p>Counts include records stored in {mode} mode.</p></div>
            <div className="settings-data-stats"><div><span>Projects</span><strong>{counts.projects}</strong></div><div><span>Annotations</span><strong>{counts.annotations}</strong></div><div><span>Review entries</span><strong>{counts.reviewEntries}</strong></div></div>
            <div className="settings-danger"><header><span className="settings-module-icon">{mode==='demo'?<RotateCcw size={21}/>:<Trash2 size={21}/>}</span><div><h4>{mode==='demo'?'Reset demo workspace':'Delete real workspace data'}</h4><p>{mode==='demo'?'Restore the demo workspace to its original seeded state.':'Remove reviews, projects and annotations in this workspace.'}</p></div></header>
              {confirm===null?<button type="button" className="settings-danger-button" onClick={()=>{setTyped('');setConfirm(mode==='demo'?'reset':'delete')}}>{mode==='demo'?<RotateCcw size={16}/>:<Trash2 size={16}/>} {mode==='demo'?'Reset demo':'Delete workspace data'}</button>:<form className="settings-confirm" role="alertdialog" aria-label={confirm==='reset'?'Confirm demo reset':'Confirm data deletion'} onSubmit={e=>{e.preventDefault();if(confirm==='reset'){resetDemo();setConfirm(null)}else if(typed==='DELETE'){deleteData();setConfirm(null);setTyped('')}}}><strong>{confirm==='reset'?'Reset demo changes?':'Permanently delete real workspace data?'}</strong><p>{confirm==='reset'?'Existing demo annotations, reviews and project changes will be replaced by seeded demo data.':'This cannot be undone. Type DELETE below to confirm.'}</p>{confirm==='delete'&&<input aria-label="Type DELETE to confirm" placeholder="DELETE" value={typed} onChange={e=>setTyped(e.target.value)}/>}<div><button className="settings-danger-button" type="submit" disabled={confirm==='delete'&&typed!=='DELETE'}>{confirm==='reset'?'Confirm reset':'Confirm deletion'}</button><button type="button" className="settings-secondary" onClick={()=>{setConfirm(null);setTyped('')}}>Cancel</button></div></form>}
            </div>
          </div>}
        </section>
        <aside className="settings-panel settings-assistant" aria-label="System assistant">
          <header className="settings-panel-head"><span className="settings-panel-icon"><Bot size={19}/></span><div><h3>System assistant</h3><p>Current settings monitor</p></div></header>
          <div className="settings-orb-stage" aria-hidden="true"><span className="settings-orbit-grid"/><span className="settings-orbit settings-orbit-outer"/><span className="settings-orbit settings-orbit-middle"/><span className="settings-orbit settings-orbit-inner"/><span className="settings-orbit-ticks"/><div className="settings-orb-core"><Bot size={39} strokeWidth={1.5}/></div></div>
          <div className="settings-assistant-state"><span><span className={`settings-worker-dot ${liveAvailable?'settings-worker-online':''}`}/>{liveAvailable?'Worker reachable':'Worker offline'}</span><p>{mode==='demo'?'Demo workspace is active.':'Real workspace is active.'} Settings remain accessible even when live capture is unavailable.</p></div>
          <div className="settings-system-list"><div><Palette size={16}/><span>Theme</span><strong>{currentTheme.name}</strong></div><div><HardDrive size={16}/><span>Retention</span><strong>{ws.retentionDays} days</strong></div><div><LockKeyhole size={16}/><span>Screenshot masking</span><strong className="settings-good">{ws.maskScreenshots?'Enabled':'Disabled'}</strong></div><div><Database size={16}/><span>Workspace</span><strong>{mode==='demo'?'Demo':'Real'}</strong></div><div><Workflow size={16}/><span>Learned classifier</span><strong>Unavailable</strong></div></div>
          <div className="settings-assistant-note"><ShieldCheck size={16}/><span>Settings are read from the existing workspace. The assistant is a visual status monitor, not a live AI model.</span></div>
        </aside>
      </div>
    </section>
  </div>
}
