import { describe, expect, it } from 'vitest'
import { iou, targetCoverage } from './geometry'
import { f1, precision, recall, fpPer100 } from './metrics'
import { FINDINGS } from './fixtures'

describe('geometry', () => {
  it('computes IoU and target coverage separately', () => {
    const t = { x: 0, y: 0, w: 10, h: 10 }, c = { x: 0, y: 5, w: 10, h: 10 }
    expect(targetCoverage(t, c)).toBeCloseTo(0.5)
    expect(iou(t, c)).toBeCloseTo(50 / 150)
  })
  it('guards zero areas', () => {
    const z = { x: 0, y: 0, w: 0, h: 0 }
    expect(iou(z, z)).toBeNull()
    expect(targetCoverage(z, { x: 0, y: 0, w: 5, h: 5 })).toBeNull()
  })
  it('Q-02 fixture covers 22.0% of the password field', () => {
    const f = FINDINGS.find((x) => x.id === 'Q-02')!
    expect(targetCoverage(f.target.rect, f.cover!.rect)).toBeCloseTo(0.22, 3)
  })
})
describe('metrics', () => {
  it('returns N/A for undefined metrics', () => {
    expect(precision({ tp: 0, fp: 0, fn: 0 })).toBeNull()
    expect(recall({ tp: 0, fp: 0, fn: 0 })).toBeNull()
    expect(f1({ tp: 0, fp: 0, fn: 0 })).toBeNull()
    expect(fpPer100({ tp: 0, fp: 0, fn: 0 }, 0)).toBeNull()
  })
  it('matches documented formulas', () => {
    const c = { tp: 6, fp: 2, fn: 4 }
    expect(precision(c)).toBeCloseTo(0.75)
    expect(recall(c)).toBeCloseTo(0.6)
    expect(f1(c)).toBeCloseTo(12 / 18)
  })
})
import { sanitizeUrl, validateTarget } from './validate'
describe('target validation', () => {
  it('blocks private and metadata destinations', () => {
    for (const u of ['http://127.0.0.1/', 'http://169.254.169.254/latest', 'http://10.0.0.5', 'http://localhost:3000', 'ftp://example.com', 'https://a:b@example.com']) expect(validateTarget(u)).not.toBeNull()
    expect(validateTarget('https://example.com/page')).toBeNull()
  })
  it('removes sensitive params', () => {
    const r = sanitizeUrl('https://example.com/a?token=1&page=2#frag')
    expect(r.url).toBe('https://example.com/a?page=2'); expect(r.removed).toEqual(['token'])
  })
})
