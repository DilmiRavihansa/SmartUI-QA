import { describe, expect, it } from 'vitest'
import { restoreWorkspace, seedWorkspace } from './api'
import { parseViewports, validateTarget } from './validate'

describe('workspace recovery', () => {
  it('keeps seeded defaults when storage is incomplete', () => {
    const w = restoreWorkspace({ mode: 'real', theme: 'dark', data: { real: { projects: [] } } })
    expect(w.mode).toBe('real')
    expect(w.theme).toBe('dark')
    expect(w.data.demo.projects).toHaveLength(1)
    expect(w.data.real.reviews).toEqual({})
  })
  it('recovers invalid modes, malformed collections and unsupported settings', () => {
    const w = restoreWorkspace({ mode: 'unknown', theme: 'invalid', retentionDays: -1, data: { demo: { reviews: { bad: null }, annotations: [null] } } })
    expect(w.mode).toBe('demo')
    expect(w.theme).toBe('system')
    expect(w.retentionDays).toBe(30)
    expect(w.data.demo.reviews).toEqual({})
    expect(w.data.demo.annotations).toEqual([])
  })
  it('round trips a valid workspace', () => {
    const w = seedWorkspace()
    expect(restoreWorkspace(JSON.parse(JSON.stringify(w)))).toEqual(w)
  })
})

describe('project viewport settings', () => {
  it('parses custom valid CSS pixel sizes', () => {
    expect(parseViewports('390x844, 1440 × 900')).toEqual([{ w: 390, h: 844, on: true }, { w: 1440, h: 900, on: true }])
  })
  it('rejects missing, fractional, out-of-range, or duplicate sizes', () => {
    for (const value of ['', '390.5x844', '199x800', '1440x4001', '390x844,390x844', '390x844,']) expect(parseViewports(value)).toBeNull()
  })
})

describe('IPv6 target validation', () => {
  it('rejects non-public and IPv4-mapped literals', () => {
    for (const value of ['http://[::]', 'http://[::1]', 'http://[::ffff:127.0.0.1]', 'http://[fe90::1]', 'http://[fc00::1]', 'http://[ff02::1]']) expect(validateTarget(value)).not.toBeNull()
    expect(validateTarget('https://[2606:4700:4700::1111]')).toBeNull()
  })
})
