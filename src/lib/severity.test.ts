import { describe, expect, it } from 'vitest'
import { EMPTY_EVIDENCE, estimateSeverity, evidenceFor, validEvidence, type JourneyEvidence } from './severity'
import { restoreWorkspace, seedWorkspace } from './api'
const task:JourneyEvidence={...EMPTY_EVIDENCE,task:'Sign in',step:'Submit credentials',outcome:'degraded',recovery:'workaround',extraClicks:0,retries:0,extraScrolls:0,extraSeconds:0}
describe('journey and recovery severity rubric',()=>{
  it('does not convert unknown evidence to zero effort or low severity',()=>{
    expect(estimateSeverity(EMPTY_EVIDENCE)).toMatchObject({level:'Unassessed',score:null,impact:null,effort:null})
    expect(estimateSeverity({...task,extraSeconds:null}).score).toBeNull()
  })
  it('changes severity when recovery effort changes and caps extreme measurements',()=>{
    expect(estimateSeverity(task)).toMatchObject({level:'Medium',score:39,impact:65,effort:0})
    expect(estimateSeverity({...task,extraClicks:10,retries:5,extraScrolls:10,extraSeconds:120})).toMatchObject({level:'High',score:79,effort:100})
    expect(estimateSeverity({...task,extraClicks:1000,retries:1000,extraScrolls:1000,extraSeconds:1000}).effort).toBe(100)
  })
  it('respects journey impact separately from recovery',()=>{
    expect(estimateSeverity({...task,outcome:'blocked'})).toMatchObject({level:'High',score:60})
    expect(estimateSeverity({...task,outcome:'blocked',recovery:'no-workaround'})).toMatchObject({level:'Critical',score:100})
    expect(estimateSeverity({...task,outcome:'unaffected',recovery:'not-needed'})).toMatchObject({level:'Low',score:0})
  })
  it('leaves inconsistent outcomes unassessed',()=>{
    expect(estimateSeverity({...task,outcome:'unaffected',recovery:'no-workaround'}).score).toBeNull()
    expect(estimateSeverity({...task,outcome:'blocked',recovery:'not-needed'}).score).toBeNull()
  })
  it('keeps demo scenarios separate and accepts saved evidence first',()=>{
    expect(evidenceFor({},'Q-01',true).source).toBe('illustrative')
    expect(evidenceFor({},'Q-01',false)).toEqual(EMPTY_EVIDENCE)
    expect(evidenceFor({'Q-01':task},'Q-01',true)).toEqual(task)
  })
  it('rejects invalid effort measurements and restores valid browser records',()=>{
    expect(validEvidence({...task,retries:-1})).toBe(false)
    expect(validEvidence({...task,extraClicks:0.5})).toBe(false)
    const w=seedWorkspace();w.data.demo.journeyEvidence={Q:task}
    expect(restoreWorkspace(JSON.parse(JSON.stringify(w))).data.demo.journeyEvidence).toEqual({Q:task})
    expect(restoreWorkspace({data:{demo:{journeyEvidence:{Q:task,bad:{...task,retries:-1}}}}}).data.demo.journeyEvidence).toEqual({Q:task})
  })
})
