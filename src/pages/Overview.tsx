import { ResearchWorkflow } from '../components/JourneyResearch'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Activity, ArrowRight, ArrowUpRight, AudioLines, CheckCircle2, ChevronRight, CircleAlert, Command, Crosshair, Database, FileText, FolderKanban, Layers3, ListChecks, Radio, ScanLine, Server, ShieldAlert, Sparkles, Volume2, VolumeX } from 'lucide-react'
import { useApp } from '../lib/store'
import { fmtDate } from '../components/ui'
import { CATS, WidthMatrix } from './common'
import './OverviewGreeting.css'

type CoreState = 'idle' | 'processing' | 'speaking' | 'warning'

function localGreeting(date = new Date()) {
  const hour = date.getHours()
  if(hour >= 5 && hour < 12) return 'Good morning'
  if(hour >= 12 && hour < 17) return 'Good afternoon'
  if(hour >= 17 && hour < 21) return 'Good evening'
  return 'Good night'
}

function CoreOrb({ state }: { state: CoreState }) {
  return (
    <div className={`core-visual core-${state}`} aria-hidden="true">
      <div className="core-grid" />
      <div className="core-crosshair core-crosshair-x" /><div className="core-crosshair core-crosshair-y" />
      <div className="core-halo" />
      <div className="core-orbit orbit-outer"><i /><b /></div>
      <div className="core-orbit orbit-middle"><i /><b /></div>
      <div className="core-orbit orbit-inner"><i /><b /></div>
      <div className="core-ticks" />
      <div className="core-energy" /><div className="core-energy energy-delay" />
      <div className="core-sphere">
        <div className="sphere-grid" /><div className="sphere-facet facet-one" /><div className="sphere-facet facet-two" />
        <div className="sphere-filament filament-one" /><div className="sphere-filament filament-two" /><div className="sphere-filament filament-three" />
        <div className="sphere-center"><Sparkles size={35} strokeWidth={1.25} /></div>
      </div>
      <span className="core-coordinate coordinate-top">+90°</span><span className="core-coordinate coordinate-bottom">−90°</span>
      <span className="core-coordinate coordinate-left">180°</span><span className="core-coordinate coordinate-right">0°</span>
    </div>
  )
}

export default function Overview() {
  const { mode, setMode, scans, findings, statusOf, liveAvailable, data } = useApp()
  const navigate = useNavigate()
  const run = scans[0]
  const current = run ? findings.filter((f) => f.scanId === run.id) : []
  const captured = run?.widths.filter((w) => w.state === 'ok').length ?? 0
  const total = run?.widths.length ?? 0
  const harmful = current.filter((f) => f.prediction === 'harmful').length
  const pending = current.filter((f) => statusOf(f.id) === 'unreviewed').length
  const unstable = run?.widths.filter((w) => w.state === 'unstable').length ?? 0
  const next = current.find((f) => statusOf(f.id) === 'unreviewed')
  const coverage = total ? Math.round(captured / total * 100) : 0
  const reviewLink = next && run ? `/scans/${run.id}/review/${next.id}` : run ? `/scans/${run.id}/results` : '/scans'
  const results = run ? `/scans/${run.id}/results` : '/scans'
  const [greeting,setGreeting] = useState(()=>localGreeting())
  useEffect(()=>{const refresh=()=>setGreeting(localGreeting());const t=window.setInterval(refresh,15000);window.addEventListener('focus',refresh);return()=>{clearInterval(t);window.removeEventListener('focus',refresh)}},[])
  const [coreState, setCoreState] = useState<CoreState>('idle')
  const [command, setCommand] = useState('')
  const [feedback, setFeedback] = useState('')
  const [sound, setSound] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const audioCtx = useRef<AudioContext | null>(null)
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null)
  const speechAvailable = typeof window !== 'undefined' && 'speechSynthesis' in window
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current)
    if (speechRef.current && speechAvailable) window.speechSynthesis.cancel()
    if (audioCtx.current) void audioCtx.current.close().catch(() => {})
  }, [speechAvailable])
  useEffect(() => {
    if (timer.current) clearTimeout(timer.current)
    if (speechRef.current && speechAvailable) window.speechSynthesis.cancel()
    setCoreState('idle'); setFeedback('')
  }, [mode, speechAvailable])

  const statusText = run ? `${mode === 'demo' ? 'Demo snapshot. ' : ''}${captured} of ${total} viewports captured, ${harmful} likely harmful candidates, ${pending} pending review. Capture worker ${liveAvailable ? 'reachable' : 'unavailable'}.` : `No scans in this workspace. Capture worker ${liveAvailable ? 'reachable' : 'unavailable'}.`

  function playSignal(warning = false) {
    if (!sound || typeof AudioContext === 'undefined') return
    try {
      const ctx = audioCtx.current ?? (audioCtx.current = new AudioContext())
      void ctx.resume().then(() => {
        if (ctx.state !== 'running') return
        const start = ctx.currentTime
        const oscillator = ctx.createOscillator(); const gain = ctx.createGain()
        oscillator.type = warning ? 'triangle' : 'sine'
        oscillator.frequency.setValueAtTime(warning ? 150 : 640, start)
        oscillator.frequency.exponentialRampToValueAtTime(warning ? 90 : 960, start + .16)
        gain.gain.setValueAtTime(.001, start); gain.gain.exponentialRampToValueAtTime(.035, start + .035); gain.gain.exponentialRampToValueAtTime(.001, start + .25)
        oscillator.connect(gain); gain.connect(ctx.destination)
        oscillator.start(start); oscillator.stop(start + .27)
      }).catch(() => {})
    } catch { /* Optional browser audio is not required for interaction. */ }
  }

  function readStatus() {
    if (timer.current) clearTimeout(timer.current)
    setFeedback(statusText)
    if (!speechAvailable) { setCoreState('idle'); return }
    window.speechSynthesis.cancel()
    const msg = new SpeechSynthesisUtterance(statusText)
    msg.lang = 'en-GB'; msg.rate = .93
    const british = window.speechSynthesis.getVoices().find((v) => v.lang === 'en-GB')
    if (british) msg.voice = british
    speechRef.current = msg
    msg.onstart = () => setCoreState('speaking')
    msg.onend = msg.onerror = () => { if (speechRef.current === msg) { speechRef.current = null; setCoreState('idle') } }
    setCoreState('speaking')
    window.speechSynthesis.speak(msg)
  }

  function runCommand(e: FormEvent) {
    e.preventDefault()
    const value = command.trim().toLowerCase()
    if (!value) return
    if (timer.current) clearTimeout(timer.current)
    if (speechRef.current && speechAvailable) window.speechSynthesis.cancel()
    const destinations: Record<string, string> = { 'new scan': '/scans/new', scan: '/scans/new', review: reviewLink, results, severity:'/severity', 'severity analysis':'/severity', projects: '/projects', reports: '/reports', settings: '/settings' }
    if (destinations[value]) { playSignal(); navigate(destinations[value]); return }
    setCommand('')
    if (!['status', 'help', 'diagnostics'].includes(value)) {
      setCoreState('warning'); setFeedback('Unknown command. Try status, new scan, review, results, or help.'); playSignal(true)
      timer.current = setTimeout(() => setCoreState('idle'), 2200); return
    }
    setCoreState('processing'); setFeedback('Reading the current workspace snapshot…'); playSignal()
    timer.current = setTimeout(() => {
      setCoreState('idle')
      setFeedback(value === 'help' ? 'Commands: status · diagnostics · new scan · review · results · projects · reports · settings' : statusText)
    }, 650)
  }

  const cards = [
    { title: 'Detected candidates', value: current.length, sub: 'Latest scan', icon: Crosshair, to: results, color: 'cyan' },
    { title: 'Likely harmful', value: harmful, sub: 'Predicted user impact', icon: ShieldAlert, to: run ? `${results}?pred=harmful` : results, color: 'red' },
    { title: 'Pending review', value: pending, sub: 'Human verification', icon: Layers3, to: run ? `${results}?status=unreviewed` : results, color: 'violet' },
    { title: 'Unstable widths', value: unstable, sub: 'Capture reliability', icon: Activity, to: run ? `/scans/${run.id}` : '/scans', color: 'amber' },
  ]

  const quick = [
    { label: 'New scan', to: '/scans/new', icon: ScanLine },
    { label: 'Review findings', to: reviewLink, icon: ListChecks },
    { label: 'Severity Analysis', to: '/severity', icon: ShieldAlert },
    { label: 'Open projects', to: '/projects', icon: FolderKanban },
    { label: 'View reports', to: '/reports', icon: FileText },
  ]
  const reviewed = current.length - pending
  const percent = (n: number, d: number) => d ? Math.round(n / d * 100) : 0
  const gauges = [
    { label: 'Captured', value: coverage, available: total > 0, detail: `${captured}/${total} widths`, color: 'var(--qa-tone-54e5f8, #54e5f8)' },
    { label: 'Reviewed', value: percent(reviewed, current.length), available: current.length > 0, detail: `${reviewed}/${current.length} candidates`, color: '#9c9bff' },
    { label: 'Harmful', value: percent(harmful, current.length), available: current.length > 0, detail: `${harmful}/${current.length} predicted`, color: '#f69ca7' },
  ]

  return (
    <div className="command-overview mission-overview">
      <div className="mission-heading">
        <div className="mission-greeting" aria-live="polite"><h1>{greeting}</h1></div>
        <div className="mission-heading-actions">
          <span className="mission-mode"><span className={liveAvailable ? 'status-dot online' : 'status-dot'} /> {liveAvailable ? 'Worker reachable' : 'Worker disconnected'}</span>
          <Link className="btn btn-primary btn-sm" to="/scans/new"><ScanLine size={15} /> New scan</Link>
        </div>
      </div>

      <ResearchWorkflow findings={current} scanId={run?.id}/>
      <div className="mission-grid">
        <section className="mission-panel mission-pipeline">
          <header className="mission-panel-heading"><h2><Radio size={14} /> QA pipeline</h2>{run && <span className="mission-tiny">{run.stages.filter(s => s.done).length}/{run.stages.length}</span>}</header>
          <div className="mission-pipeline-list">
            {run ? run.stages.map((stage, i) => <div className="mission-stage" key={stage.name}>
              <div className={`stage-icon stage-${i % 4}`}>{stage.done ? <CheckCircle2 size={15} /> : <Radio size={15} />}</div>
              <div className="min-w-0"><strong>{stage.name}</strong><span className={stage.done ? 'stage-done' : 'stage-waiting'}>{stage.done ? 'Complete' : 'Not reached'}</span></div>
              <span className={`stage-indicator ${stage.done ? 'is-done' : ''}`} />
            </div>) : <div className="mission-empty">No recorded pipeline activity.</div>}
          </div>
          <Link className="mission-panel-link" to={run ? `/scans/${run.id}` : '/scans'}>Scan activity <ChevronRight size={13} /></Link>
        </section>

        <section className="mission-panel mission-core" aria-label="SmartUI intelligence core">
          <div className="core-wing core-wing-left" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="core-wing core-wing-right" aria-hidden="true"><i /><i /><i /><i /></div>
          <div className="core-corner core-corner-tl" /><div className="core-corner core-corner-br" />
          <div className="mission-core-title"><span /><span>SMARTUI / QA</span><span /></div>
          <CoreOrb state={coreState} />
          <div className={`core-state-label state-${coreState}`} aria-live="polite">
            <span className="status-dot online" /> {coreState === 'processing' ? 'Reading snapshot' : coreState === 'speaking' ? 'Voice readout' : coreState === 'warning' ? 'Command not recognized' : 'Core on standby'}
          </div>
          <div className="core-wave" aria-hidden="true">{[8, 14, 9, 20, 13, 25, 35, 19, 28, 15, 23, 11, 17, 8, 13, 6, 12].map((h, i) => <i key={i} className={coreState === 'speaking' || coreState === 'processing' ? 'wave-active' : ''} style={{ height: h, animationDelay: `${i * .07}s` }} />)}</div>
          <div className="mission-core-caption"><span>INTELLIGENCE CORE</span><span>{mode === 'demo' ? 'DEMO MODE' : 'REAL WORKSPACE'}</span></div>
        </section>

        <section className="mission-panel mission-feed">
          <header className="mission-panel-heading"><h2><ShieldAlert size={14} /> Defect intelligence</h2><span className="mission-tiny">{current.length} found</span></header>
          <div className="mission-feed-list">
            {current.length ? current.slice().sort((a,b) => Number(b.prediction === 'harmful') - Number(a.prediction === 'harmful')).slice(0,5).map(f => <Link key={f.id} to={`/scans/${f.scanId}/review/${f.id}`} className="feed-item">
              <span className={`feed-icon feed-${f.prediction}`}>{f.prediction === 'harmful' ? <ShieldAlert size={15}/> : f.prediction === 'harmless' ? <CheckCircle2 size={15}/> : <CircleAlert size={15}/>}</span>
              <span className="min-w-0 flex-1"><strong title={f.title}>{f.title}</strong><span className={`feed-text feed-text-${f.prediction}`}>{f.prediction === 'harmful' ? 'Likely harmful' : f.prediction === 'harmless' ? 'Likely harmless' : 'Uncertain'} / {f.width}px</span></span>
              <ChevronRight size={12} className="feed-arrow"/>
            </Link>) : <div className="mission-empty">No findings recorded.</div>}
          </div>
          <Link className="mission-panel-link" to={results}>View all candidates <ArrowRight size={13}/></Link>
        </section>

        <section className="mission-panel mission-metrics">
          <header className="mission-panel-heading"><h2><Crosshair size={14}/> Detection summary</h2><Link className="mission-tiny mission-title-link" to={results}>Details <ArrowUpRight size={11}/></Link></header>
          <div className="mission-metric-grid">
            {cards.map(card => <Link key={card.title} to={card.to} className={`mission-metric metric-${card.color}`}>
              <span className="mission-metric-icon"><card.icon size={19}/></span>
              <span className="min-w-0"><span className="mission-metric-title">{card.title}</span><span className="mission-metric-value">{card.value.toString().padStart(2,'0')} <span>{card.sub}</span></span></span>
              <ArrowUpRight size={12} className="mission-metric-arrow"/>
            </Link>)}
          </div>
        </section>

        <section className="mission-panel mission-history">
          <header className="mission-panel-heading"><h2><Activity size={14}/> Scan timeline</h2><Link className="mission-title-link mission-tiny" to="/scans">All</Link></header>
          <div className="mission-history-list">
            {scans.length ? scans.slice(0,3).map(s => <Link key={s.id} to={`/scans/${s.id}`} className="mission-history-item">
              <span className={`timeline-dot ${s.status === 'partial' ? 'timeline-warn' : ''}`} />
              <span className="min-w-0 flex-1"><strong>{s.run}</strong><span className="timeline-url" title={s.url}>{s.url.replace(/^https?:\/\//, '')}</span><span className="timeline-date">{fmtDate(s.date)}</span></span>
              <span className={`timeline-status ${s.status === 'partial' ? 'timeline-warn-text' : ''}`}>{s.status}</span>
            </Link>) : <div className="mission-empty">No scan history.</div>}
          </div>
        </section>

        <section className="mission-panel mission-quick">
          <header className="mission-panel-heading"><h2><Command size={14}/> Quick commands</h2></header>
          <div className="mission-quick-list">
            {quick.map(q => <Link key={q.label} to={q.to}><q.icon size={15}/><span>{q.label}</span><ChevronRight size={12}/></Link>)}
          </div>
        </section>

        <section className="mission-panel mission-monitor">
          <header className="mission-panel-heading"><h2><Activity size={14}/> Quality monitor</h2><span className="mission-tiny">Latest scan</span></header>
          <div className="mission-gauges">
            {gauges.map(g => <div key={g.label} className="mission-gauge">
              <div className="gauge-ring" style={{background: `conic-gradient(${g.color} ${g.available ? g.value : 0}%, var(--qa-tone-233e50, #233e50) 0)`}}>
                <div className="gauge-inner"><strong style={{color:g.color}}>{g.available ? g.value + '%' : '—'}</strong></div>
              </div>
              <strong>{g.label}</strong><span>{g.detail}</span>
            </div>)}
          </div>
        </section>

        <section className="mission-panel mission-distribution">
          <header className="mission-panel-heading"><h2><Layers3 size={14}/> Defect distribution</h2><span className="mission-tiny">{current.length} total</span></header>
          <div className="mission-chart">
            {CATS.map(c => {
              const n = current.filter(f => f.category === c.v).length
              return <Link to={run ? `${results}?type=${c.v}` : results} className="mission-chart-row" key={c.v}><div><span>{c.label}</span><strong>{n}</strong></div><div className="distribution-track"><span className={`distribution-${c.v}`} style={{width:`${percent(n,current.length)}%`}}/></div></Link>
            })}
          </div>
        </section>

        <section className="mission-panel mission-services">
          <header className="mission-panel-heading"><h2><Server size={14}/> Workspace status</h2><Link to="/settings" className="mission-title-link mission-tiny">Settings <ArrowUpRight size={11}/></Link></header>
          <div className="mission-services-grid">
            <div className="mission-service"><Server size={16}/><span><strong>Capture worker</strong><span className={liveAvailable ? 'stage-done' : 'stage-waiting'}>{liveAvailable ? 'Reachable' : 'Disconnected'}</span></span></div>
            <Link to="/projects" className="mission-service"><FolderKanban size={16}/><span><strong>Projects</strong><span>{data.projects.filter(p => !p.archived).length} active</span></span></Link>
            <Link to="/scans" className="mission-service"><ScanLine size={16}/><span><strong>Scans</strong><span>{scans.length} records</span></span></Link>
            <div className="mission-service"><Database size={16}/><span><strong>Data source</strong><span>{mode === 'demo' ? 'Demo fixtures' : 'Real workspace'}</span></span></div>
          </div>
          {mode === 'real' && !run && <button className="mission-panel-link" onClick={() => setMode('demo')}>Explore demo <ArrowRight size={13}/></button>}
        </section>
      </div>

      <section className="mission-console" aria-label="Command console">
        <div className="console-label"><span className="console-label-icon"><AudioLines size={21}/></span><div><strong>Command console</strong><span>Local workspace actions</span></div></div>
        <div className="mission-console-main">
          <div className="command-console">
            <form className="command-input-wrap" onSubmit={runCommand}>
              <Command size={17} aria-hidden="true" />
              <input aria-label="Workspace command" value={command} onChange={e => setCommand(e.target.value)} placeholder="Enter a command: status, review, new scan…" />
              <button type="submit" className="command-send" aria-label="Run command" disabled={!command.trim()}><ArrowRight size={18}/></button>
            </form>
            <button className="console-button" type="button" onClick={readStatus} disabled={!speechAvailable} title={speechAvailable ? 'Read workspace status aloud' : 'Browser speech unavailable'} aria-label="Read workspace status aloud"><AudioLines size={18}/><span>Voice</span></button>
            <button className="console-button sound-toggle" type="button" onClick={() => setSound(s => !s)} aria-pressed={sound} title={sound ? 'Disable sound effects' : 'Enable sound effects'} aria-label={sound ? 'Disable sound effects' : 'Enable sound effects'}>{sound ? <Volume2 size={18}/> : <VolumeX size={18}/>}</button>
          </div>
          {feedback && <div className="command-feedback" role="status">{feedback}</div>}
        </div>
        <button className="mission-briefing" onClick={readStatus} disabled={!speechAvailable}><AudioLines size={14}/> Status briefing</button>
      </section>

      {run && <details className="mission-evidence panel"><summary><span><Crosshair size={15}/> Width-by-defect evidence</span><ChevronRight size={15}/></summary><div className="mission-evidence-content"><WidthMatrix scan={run} findings={current}/><p className="meta mt-2">Zero means the width was captured without flagged defects. A dash indicates incomplete or unstable evidence.</p></div></details>}
    </div>
  )
}
