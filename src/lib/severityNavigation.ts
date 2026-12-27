export const SEVERITY_PANELS=['impact','recovery','prediction'] as const
export type SeverityPanel=typeof SEVERITY_PANELS[number]
export function isSeverityPanel(value:unknown):value is SeverityPanel{return SEVERITY_PANELS.some(panel=>panel===value)}
export function severityUrl({scanId,findingId,panel}:{scanId?:string;findingId?:string;panel?:SeverityPanel}={}):string {
  const query=new URLSearchParams()
  if(scanId)query.set('scan',scanId)
  if(findingId)query.set('finding',findingId)
  if(panel)query.set('panel',panel)
  return '/severity'+(query.size?`?${query}`:'')
}
