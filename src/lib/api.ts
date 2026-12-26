import { isTheme, type ApplicationTheme } from './themes'
import { validEvidence, SEVERITIES, type JourneyEvidence, type SeverityLevel } from './severity'
import { DEMO_PROJECT, type Decision, type Prediction, type Project } from './fixtures'

export type Mode = 'demo' | 'real'
export interface HistoryEntry {
  at: string; action: 'save' | 'undo'; decision: Decision; note: string; reason?: string; originalPrediction: Prediction
}
export interface Annotation { id: string; captureId: string; reviewer: 'A' | 'B'; label: Exclude<Decision, 'unreviewed'>; note: string; at: string; element?: string; missed?: boolean; severityLabel?: SeverityLevel }
export interface ModeData {
  projects: Project[]; reviews: Record<string, HistoryEntry[]>; annotations: Annotation[]
  adjudications: Record<string, Exclude<Decision, 'unreviewed'>>; scanOps: Record<string, string>; journeyEvidence: Record<string, JourneyEvidence>
}
export interface Workspace {
  mode: Mode; theme: ApplicationTheme; maskScreenshots: boolean; retentionDays: number
  data: Record<Mode, ModeData>
}

/** Replaceable typed adapter. A FastAPI-backed implementation would satisfy the same interface. */
export interface SmartUIApi {
  readonly kind: 'demo-local' | 'live'
  load(): Promise<Workspace>
  save(ws: Workspace): Promise<void>
  liveAvailable(): Promise<boolean>
}

const KEY = 'smartui-qa-workspace-v1'
export const seedMode = (mode: Mode): ModeData => ({
  projects: mode === 'demo' ? [{ ...DEMO_PROJECT }] : [], reviews: {}, annotations: [], adjudications: {}, scanOps: {}, journeyEvidence: {},
})
export const seedWorkspace = (): Workspace => ({
  mode: 'demo', theme: 'dark', maskScreenshots: true, retentionDays: 30, data: { demo: seedMode('demo'), real: seedMode('real') },
})

/** Recover older or partially written workspaces without losing valid fields. */
export function restoreWorkspace(value: unknown): Workspace {
  const fallback = seedWorkspace()
  if (!value || typeof value !== 'object') return fallback
  const w = value as Partial<Workspace>
  const record = <T extends object>(v: T | undefined, initial: T): T => v && typeof v === 'object' && !Array.isArray(v) ? v : initial
  const restoreMode = (mode: Mode): ModeData => {
    const base = fallback.data[mode], d = w.data?.[mode]
    if (!d || typeof d !== 'object') return base
    const reviews = Object.fromEntries(Object.entries(record(d.reviews, base.reviews)).filter(([, entries]) => Array.isArray(entries)).map(([id, entries]) => [id, entries.filter((entry) => entry && typeof entry.at === 'string' && typeof entry.note === 'string' && ['harmful', 'harmless', 'uncertain', 'unreviewed'].includes(entry.decision))]))
    return {
      projects: Array.isArray(d.projects) ? d.projects.filter((p) => p && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.origin === 'string' && typeof p.viewports === 'string' && typeof p.archived === 'boolean') : base.projects,
      reviews,
      annotations: Array.isArray(d.annotations) ? d.annotations.filter((a) => a && typeof a.captureId === 'string' && (a.reviewer === 'A' || a.reviewer === 'B') && ['harmful', 'harmless', 'uncertain'].includes(a.label)).map(a=>({...a,severityLabel:a.severityLabel==='Unassessed'||SEVERITIES.some(s=>s===a.severityLabel)?a.severityLabel:undefined})) : base.annotations,
      adjudications: record(d.adjudications, base.adjudications),
      scanOps: record(d.scanOps, base.scanOps),
      journeyEvidence: Object.fromEntries(Object.entries(record(d.journeyEvidence, base.journeyEvidence)).filter(([,entry])=>validEvidence(entry))),
    }
  }
  return {
    mode: w.mode === 'real' ? 'real' : 'demo',
    theme: isTheme(w.theme) ? w.theme : 'system',
    maskScreenshots: true,
    retentionDays: [7, 30, 90].includes(w.retentionDays ?? 0) ? w.retentionDays! : fallback.retentionDays,
    data: { demo: restoreMode('demo'), real: restoreMode('real') },
  }
}

export const localDemoApi: SmartUIApi = {
  kind: 'demo-local',
  async load() {
    try {
      const raw = localStorage.getItem(KEY)
      if (raw) return restoreWorkspace(JSON.parse(raw))
    } catch { /* fall through to seed */ }
    return seedWorkspace()
  },
  async save(ws) {
    if ((window as unknown as { __failSave?: boolean }).__failSave) throw new Error('Simulated save failure')
    localStorage.setItem(KEY, JSON.stringify(ws))
  },
  // No FastAPI worker is bundled in this build; live mode stays disabled.
  async liveAvailable() { return false },
}
export const api: SmartUIApi = localDemoApi

