import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Provider } from '../lib/store'
import { ResearchWorkflow } from '../components/JourneyResearch'
import { FINDINGS } from '../lib/fixtures'
import SeverityAnalysis from './SeverityAnalysis'
import { isSeverityPanel, severityUrl } from '../lib/severityNavigation'

describe('severity analysis navigation',()=>{
  it('creates direct links for all three modules and preserves scan/finding context',()=>{
    expect(severityUrl()).toBe('/severity')
    expect(severityUrl({scanId:'scan-024',findingId:'Q-02',panel:'recovery'})).toBe('/severity?scan=scan-024&finding=Q-02&panel=recovery')
    expect(isSeverityPanel('impact')).toBe(true)
    expect(isSeverityPanel('prediction')).toBe(true)
    expect(isSeverityPanel('unknown')).toBe(false)
    const html=renderToString(<MemoryRouter><Provider><ResearchWorkflow findings={FINDINGS} scanId="scan-024"/></Provider></MemoryRouter>)
    for(const panel of ['impact','recovery','prediction'])expect(html).toContain(`panel=${panel}`)
    expect(html).toContain('Open Severity Analysis')
  })
  it('renders all three visible panels and the requested finding at a direct link',()=>{
    const html=renderToString(<MemoryRouter initialEntries={['/severity?scan=scan-024&finding=Q-02&panel=recovery']}><Provider><SeverityAnalysis/></Provider></MemoryRouter>)
    expect(html).toContain('id="severity-impact"')
    expect(html).toContain('id="severity-recovery"')
    expect(html).toContain('id="severity-prediction"')
    expect(html).toContain('severity-module-focused')
    expect(html).toContain('Register button covers password field')
    expect(html).toContain('Extra clicks / taps')
    expect(html).toContain('Save assessment')
    expect(html).toContain('Rule-based draft estimate')
  })
})
