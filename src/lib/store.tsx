import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, seedMode, seedWorkspace, type Annotation, type HistoryEntry, type Mode, type ModeData, type Workspace } from './api'
import { FINDINGS, SCANS, type Decision, type Finding, type Project, type Scan } from './fixtures'

export interface Ctx {
  ws: Workspace; mode: Mode; data: ModeData; findings: Finding[]; scans: Scan[]
  setMode: (m: Mode) => void; patch: (p: Partial<Workspace>) => void
  statusOf: (id: string) => Decision; historyOf: (id: string) => HistoryEntry[]
  saveReview: (f: Finding, e: Omit<HistoryEntry, 'at' | 'originalPrediction' | 'action'>) => Promise<void>
  undoReview: (f: Finding) => Promise<void>
  counts: { candidates: number; harmful: number; pending: number; unstable: number }
  update: (fn: (d: ModeData) => ModeData) => Promise<void>
  resetDemo: () => void; deleteData: () => void
  announce: string; say: (s: string) => void
  projectCreate: (p: Omit<Project, 'id' | 'archived'>) => void
  liveAvailable: boolean; ready: boolean
}
const C = createContext<Ctx>(null as unknown as Ctx)
export const useApp = () => useContext(C)

export function Provider({ children }: { children: ReactNode }) {
  const [ws, setWs] = useState<Workspace>(seedWorkspace)
  const [ready, setReady] = useState(false)
  const [announce, setAnnounce] = useState('')
  const [liveAvailable, setLive] = useState(false)
  const ref = useRef(ws)
  const pending = useRef<Promise<void>>(Promise.resolve())
  const [saveError, setSaveError] = useState('')

  useEffect(() => { api.load().then((w) => { ref.current = w; setWs(w); setReady(true) }); api.liveAvailable().then(setLive).catch(() => setLive(false)) }, [])
  useEffect(() => {
    const media = matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => document.documentElement.classList.toggle('dark', ws.theme === 'dark' || (ws.theme === 'system' && media.matches))
    applyTheme()
    media.addEventListener('change', applyTheme)
    return () => media.removeEventListener('change', applyTheme)
  }, [ws.theme])

  const commit = useCallback((mutate: (current: Workspace) => Workspace) => {
    const task = pending.current.then(async () => {
      const next = mutate(ref.current)
      try {
        await api.save(next)
        ref.current = next
        setWs(next)
        setSaveError('')
      } catch (err) {
        setSaveError('Workspace changes could not be saved. Check browser storage and retry.')
        throw err
      }
    })
    pending.current = task.catch(() => {})
    return task
  }, [])
  const mode = ws.mode, data = ws.data[mode]
  const findings = mode === 'demo' ? FINDINGS : []
  const scans = mode === 'demo' ? SCANS : []

  const update = useCallback((fn: (d: ModeData) => ModeData) => {
    const target = ref.current.mode
    return commit((cur) => ({ ...cur, data: { ...cur.data, [target]: fn(cur.data[target]) } }))
  }, [commit])

  const historyOf = useCallback((id: string) => {
    const f = FINDINGS.find((x) => x.id === id)
    const seed: HistoryEntry[] = mode === 'demo' && f?.seedReview
      ? [{ at: f.seedReview.at, action: 'save', decision: f.seedReview.decision, note: f.seedReview.note, originalPrediction: f.prediction }] : []
    return [...seed, ...(data.reviews[id] ?? [])]
  }, [data, mode])
  const statusOf = useCallback((id: string): Decision => {
    const h = historyOf(id)
    return h.length ? h[h.length - 1].decision : 'unreviewed'
  }, [historyOf])

  const saveReview: Ctx['saveReview'] = async (f, e) => {
    const entry: HistoryEntry = { ...e, action: 'save', at: new Date().toISOString(), originalPrediction: f.prediction }
    await update((d) => ({ ...d, reviews: { ...d.reviews, [f.id]: [...(d.reviews[f.id] ?? []), entry] } }))
    setAnnounce(`${f.id} saved as ${e.decision}`)
  }
  const undoReview: Ctx['undoReview'] = async (f) => {
    const entry: HistoryEntry = { at: new Date().toISOString(), action: 'undo', decision: 'unreviewed', note: 'Undo of previous decision', originalPrediction: f.prediction }
    await update((d) => ({ ...d, reviews: { ...d.reviews, [f.id]: [...(d.reviews[f.id] ?? []), entry] } }))
    setAnnounce(`${f.id} decision undone`)
  }
  const counts = useMemo(() => ({
    candidates: findings.length,
    harmful: findings.filter((f) => f.prediction === 'harmful').length,
    pending: findings.filter((f) => statusOf(f.id) === 'unreviewed').length,
    unstable: findings.filter((f) => f.unstable).length,
  }), [findings, statusOf])

  const value: Ctx = {
    ws, mode, data, findings, scans, update, statusOf, historyOf, saveReview, undoReview, counts, announce, ready, liveAvailable,
    say: setAnnounce,
    setMode: (m) => void commit((cur) => ({ ...cur, mode: m })).catch(() => {}),
    patch: (p) => void commit((cur) => ({ ...cur, ...p })).catch(() => {}),
    resetDemo: () => { void commit((cur) => ({ ...cur, data: { ...cur.data, demo: seedMode('demo') } })).then(() => setAnnounce('Demo data reset')).catch(() => {}) },
    deleteData: () => { void commit((cur) => ({ ...cur, data: { ...cur.data, [cur.mode]: seedMode(cur.mode) } })).then(() => setAnnounce('Workspace data deleted')).catch(() => {}) },
    projectCreate: (p) => void update((d) => ({ ...d, projects: [...d.projects, { ...p, id: 'prj-' + Math.random().toString(36).slice(2, 8), archived: false }] })).catch(() => {}),
  }
  return (
    <C.Provider value={value}>
      {children}
      {saveError && <div role="alert" className="fixed bottom-4 right-4 z-50 max-w-sm rounded-lg border border-harm bg-surface p-3 text-harm shadow-lg">{saveError}<button className="ml-2 underline" onClick={() => setSaveError('')}>Dismiss</button></div>}
      <div role="status" aria-live="polite" className="sr-only">{announce}</div>
    </C.Provider>
  )
}
export type { Annotation }
