/** Research prototype: task impact and recovery effort are separate from visual defect classification. */
export const JOURNEY = ['unknown','unaffected','delayed','degraded','blocked'] as const
export const RECOVERY = ['unknown','not-needed','workaround','no-workaround'] as const
export const SEVERITIES = ['Low','Medium','High','Critical'] as const
export type JourneyOutcome = typeof JOURNEY[number]
export type RecoveryStatus = typeof RECOVERY[number]
export type SeverityLevel = typeof SEVERITIES[number] | 'Unassessed'
export interface JourneyEvidence {
  task: string; step: string; outcome: JourneyOutcome; recovery: RecoveryStatus;
  extraClicks: number | null; retries: number | null; extraScrolls: number | null; extraSeconds: number | null;
  note: string; source: 'illustrative' | 'reviewer-entered';
}
export const EMPTY_EVIDENCE: JourneyEvidence = {task:'',step:'',outcome:'unknown',recovery:'unknown',extraClicks:null,retries:null,extraScrolls:null,extraSeconds:null,note:'',source:'reviewer-entered'}
export const OUTCOME_LABEL: Record<JourneyOutcome,string> = {unknown:'Not assessed',unaffected:'Task unaffected',delayed:'Task delayed',degraded:'Task impaired',blocked:'Task blocked'}
export const RECOVERY_LABEL: Record<RecoveryStatus,string> = {unknown:'Not assessed','not-needed':'No recovery needed',workaround:'Workaround available','no-workaround':'No workable recovery'}
export const EFFORT_FIELDS = [{key:'extraClicks',label:'Extra clicks / taps',cap:10},{key:'retries',label:'Retries',cap:5},{key:'extraScrolls',label:'Extra scroll actions',cap:10},{key:'extraSeconds',label:'Extra seconds',cap:120}] as const
export const SEVERITY_METHOD = 'journey-recovery-rubric/v1-preview'
export interface SeverityEstimate { level:SeverityLevel; score:number|null; impact:number|null; effort:number|null; reason:string; method:typeof SEVERITY_METHOD }
const impactScores = {unaffected:0,delayed:30,degraded:65,blocked:100}
export function validEvidence(value:unknown): value is JourneyEvidence {
  if(!value || typeof value !== 'object') return false
  const v=value as JourneyEvidence
  return typeof v.task==='string' && typeof v.step==='string' && typeof v.note==='string' && JOURNEY.includes(v.outcome) && RECOVERY.includes(v.recovery) && (v.source==='illustrative'||v.source==='reviewer-entered') && EFFORT_FIELDS.every(({key})=>v[key]===null||(typeof v[key]==='number'&&Number.isFinite(v[key])&&v[key]! >=0&&v[key]! <=100000&&Number.isInteger(v[key])))
}
export function estimateSeverity(e:JourneyEvidence):SeverityEstimate {
  const impact=e.outcome==='unknown'?null:impactScores[e.outcome]
  const effort=e.recovery==='not-needed'?0:e.recovery==='no-workaround'?100:e.recovery==='workaround'&&EFFORT_FIELDS.every(({key})=>e[key]!==null&&Number.isFinite(e[key])&&e[key]!>=0)?Math.round(25*EFFORT_FIELDS.reduce((sum,{key,cap})=>sum+Math.min(e[key]!/cap,1),0)):null
  const unknown=(reason:string):SeverityEstimate=>({level:'Unassessed',score:null,impact,effort,reason,method:SEVERITY_METHOD})
  if(!e.task.trim()||!e.step.trim()||impact===null||effort===null)return unknown('Record a task, affected step, outcome and recovery evidence before estimating severity.')
  if((e.outcome==='unaffected'&&e.recovery!=='not-needed')||(e.outcome!=='unaffected'&&e.recovery==='not-needed')||(e.recovery==='no-workaround'&&e.outcome!=='blocked'))return unknown('Task outcome and recovery status are inconsistent; verify the scenario.')
  const score=e.outcome==='blocked'&&e.recovery==='no-workaround'?100:Math.round(.6*impact+.4*effort)
  const level=score>=80?'Critical':score>=55?'High':score>=25?'Medium':'Low'
  return {level,score,impact,effort,reason:e.recovery==='no-workaround'?'The task is blocked with no workable recovery.':'60% journey impact + 40% recovery effort; not a model probability.',method:SEVERITY_METHOD}
}
const scenario = (v:Partial<JourneyEvidence>):JourneyEvidence=>({...EMPTY_EVIDENCE,...v,source:'illustrative'})
const DEMO:Record<string,JourneyEvidence>={
  'Q-01':scenario({task:'Open pricing or sign in',step:'Select the navigation link',outcome:'blocked',recovery:'no-workaround',note:'Illustrative scenario: the link is outside the visible mobile area. An alternative route has not been included in this example.'}),
  'Q-02':scenario({task:'Create an account',step:'Enter password',outcome:'degraded',recovery:'workaround',extraClicks:3,retries:2,extraScrolls:2,extraSeconds:45,note:'Illustrative scenario: retrying the field and adjusting the viewport. Values are sample inputs, not observed user behavior.'}),
  'Q-03':scenario({task:'Open the promotion',step:'Activate the card',outcome:'unaffected',recovery:'not-needed',extraClicks:0,retries:0,extraScrolls:0,extraSeconds:0,note:'Illustrative scenario: decorative badge does not impede the task.'}),
  'Q-04':scenario({task:'Find the contact address',step:'Read the address panel',note:'The screenshot cannot establish whether the full address is available elsewhere.'}),
}
export const evidenceFor=(record:Record<string,JourneyEvidence>,id:string,demo:boolean):JourneyEvidence=>record[id]??(demo?DEMO[id]:undefined)??EMPTY_EVIDENCE
export const serializeSeverity=(e:JourneyEvidence)=>({evidence:e,estimate:estimateSeverity(e)})
