import { type Rect, area, intersection, iou, targetCoverage } from './geometry'

export type Prediction = 'harmful' | 'harmless' | 'uncertain'
export type Decision = 'harmful' | 'harmless' | 'uncertain' | 'unreviewed'
export type Category = 'overlap' | 'clipping' | 'overflow'

export interface Observation { label: string; value: string | null; source: string; note?: string }
export interface MetricRow { key: 'iou' | 'coverage' | 'pixel'; name: string; value: number | null; denominator: string; source: string; na?: string }
export interface Shot {
  width: number; height: number
  origin: { x: number; y: number }; scroll: { x: number; y: number }; dpr: number; crop: { x: number; y: number }
}
export interface Finding {
  id: string; scanId: string; width: number; height: number; title: string; category: Category
  prediction: Prediction; summary: string; reasons: string[]; missing: string[]
  target: { selector: string; label: string; rect: Rect }
  cover?: { selector: string; label: string; rect: Rect }
  shot: Shot; metrics: MetricRow[]
  geometry: Observation[]; pixels: Observation[]; css: Observation[]
  cause?: string; repro: string[]; unstable: boolean
  seedReview?: { decision: Decision; note: string; at: string }
}

const SIM = 'Simulated fixture measurement'
const mk = (w: number, h: number, pageW = w, pageH = h): Shot => ({ width: pageW, height: pageH, origin: { x: 0, y: 0 }, scroll: { x: 0, y: 0 }, dpr: 2, crop: { x: 0, y: 0 } })
const r = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h })
const px = (r: Rect) => `${r.x}, ${r.y}, ${r.w} × ${r.h} px`

const q2t = r(24, 420, 342, 50), q2c = r(24, 459, 342, 52)
const q3t = r(48, 300, 320, 200), q3c = r(320, 288, 72, 28)
const q4t = r(600, 200, 262, 20), q4c = r(560, 180, 240, 120)

export const FINDINGS: Finding[] = [
  {
    id: 'Q-01', scanId: 'scan-024', width: 360, height: 800, category: 'overflow', prediction: 'harmful',
    title: 'Navigation exceeds viewport',
    summary: 'The navigation list is 108 px wider than the 360 px viewport, and the last two links cannot be reached without a horizontal scroll that the page does not offer.',
    reasons: ['Document scroll width (468 px) exceeds viewport width (360 px) on the right edge.', 'Links "Pricing" and "Sign in" lie fully outside the visible area.', 'No ancestor is an intentional scroll container (overflow-x is visible).'],
    missing: [],
    target: { selector: 'header nav > ul', label: 'Navigation list', rect: r(16, 12, 452, 44) },
    shot: mk(360, 800, 468, 800), unstable: false,
    metrics: [
      { key: 'iou', name: 'Intersection over union', value: null, denominator: 'Not defined for viewport overflow', source: SIM, na: 'No covering element' },
      { key: 'coverage', name: 'Fraction of target outside viewport', value: 108 / 452, denominator: '108 px beyond edge ÷ 452 px target width', source: SIM },
      { key: 'pixel', name: 'Estimated pixel occlusion', value: null, denominator: 'No isolated recapture needed for overflow', source: SIM, na: 'Not applicable' },
    ],
    geometry: [
      { label: 'Target', value: 'header nav > ul', source: 'DOM snapshot (simulated)' },
      { label: 'Target rect', value: px(r(16, 12, 452, 44)), source: 'DOM snapshot (simulated)' },
      { label: 'Offending edge', value: 'Right, 108 px beyond viewport', source: 'document.scrollingElement (simulated)' },
    ],
    pixels: [
      { label: 'Visible crop', value: 'Right 108 px of nav are outside the capture', source: 'Screenshot (illustrative)' },
      { label: 'Mask', value: null, source: 'Isolated recapture', note: 'Unavailable: not run for overflow candidates.' },
    ],
    css: [
      { label: 'overflow-x (html, body)', value: 'visible', source: 'getComputedStyle (simulated)' },
      { label: 'display / flex-wrap', value: 'flex / nowrap', source: 'getComputedStyle (simulated)' },
      { label: 'Hit test at x = 340', value: 'Resolves to "Docs" link; "Pricing" unreachable', source: 'elementFromPoint (simulated)' },
      { label: 'Stacking context', value: null, source: 'Computed ancestry', note: 'Unavailable for overflow.' },
    ],
    cause: 'The list uses flex-wrap: nowrap with fixed-width items, which may force it wider than the viewport. This is a hypothesis from computed style, not a verified source cause.',
    repro: ['Open the page at 360 × 800 CSS px.', 'Scroll horizontally or inspect document.scrollingElement.scrollWidth (468).', 'Try to activate "Pricing" in the header.'],
    seedReview: { decision: 'harmful', note: 'Links unreachable on a phone.', at: '2025-01-14T09:12:00Z' },
  },
  {
    id: 'Q-02', scanId: 'scan-024', width: 390, height: 844, category: 'overlap', prediction: 'harmful',
    title: 'Register button covers password field',
    summary: 'The button overlaps 22% of the password field’s area. It appears above the field and receives clicks in the covered region.',
    reasons: ['Rectangles intersect (342 × 11 px).', 'Covered part of the field contains the input text area and show/hide toggle (simulated mask).', 'Hit test at 5 of 5 sampled points in the overlap returns the button.', 'Target is an interactive, focusable input.'],
    missing: [],
    target: { selector: 'form #password', label: 'Password field', rect: q2t },
    cover: { selector: 'form button.register-btn', label: 'Register button', rect: q2c },
    shot: mk(390, 844), unstable: false,
    metrics: [
      { key: 'iou', name: 'Intersection over union', value: iou(q2t, q2c), denominator: 'overlap area ÷ union area of both rectangles (31,122 px²)', source: SIM },
      { key: 'coverage', name: 'Fraction of target covered', value: targetCoverage(q2t, q2c), denominator: 'overlap area (3,762 px²) ÷ password field area (17,100 px²)', source: SIM },
      { key: 'pixel', name: 'Estimated pixel occlusion', value: 0.214, denominator: 'hidden meaningful target pixels ÷ meaningful target pixels', source: SIM },
    ],
    geometry: [
      { label: 'Target', value: 'form #password', source: 'DOM snapshot (simulated)' },
      { label: 'Target rect', value: px(q2t), source: 'DOM snapshot (simulated)' },
      { label: 'Covering', value: 'form button.register-btn', source: 'DOM snapshot (simulated)' },
      { label: 'Covering rect', value: px(q2c), source: 'DOM snapshot (simulated)' },
      { label: 'Overlap', value: '342 × 11 px at 24, 459', source: 'Computed from rectangles' },
    ],
    pixels: [
      { label: 'Crop', value: 'Aligned crop with and without covering element', source: 'Isolated duplicate capture (illustrative)' },
      { label: 'Measured ratio', value: '21.4% of meaningful target pixels', source: SIM },
      { label: 'Limitations', value: 'Anti-aliased borders are excluded from the mask. Geometry was unchanged between captures.', source: 'Method v0.1 (demo)' },
    ],
    css: [
      { label: 'Covering position / z-index', value: 'relative / auto', source: 'getComputedStyle (simulated)' },
      { label: 'Covering margin-top', value: '-11px', source: 'getComputedStyle (simulated)' },
      { label: 'Stacking context', value: 'Both in root context; later in DOM order paints above', source: 'Ancestry walk (simulated)' },
      { label: 'Target role / focusable', value: 'textbox / yes (tabindex not set, native input)', source: 'Accessibility tree (simulated)' },
      { label: 'Hit test, 5 points in overlap', value: '5 of 5 resolve to button.register-btn', source: 'elementFromPoint (simulated)' },
      { label: 'pointer-events', value: 'auto', source: 'getComputedStyle (simulated)' },
    ],
    cause: 'The button’s computed margin-top is -11px, which may pull it into the field’s box. This is a hypothesis from computed style only; no source file has been inspected.',
    repro: ['Open the page at 390 × 844 CSS px.', 'Scroll to the registration form.', 'Click the lower edge of the password field; the button receives the click.'],
  },
  {
    id: 'Q-03', scanId: 'scan-024', width: 768, height: 1024, category: 'overlap', prediction: 'harmless',
    title: 'NEW badge overlaps empty card corner',
    summary: 'The badge overlaps 1.2% of the card’s area, and the overlapped region has no text or controls.',
    reasons: ['Badge is a decorative, non-focusable span with aria-hidden.', 'Overlapped card region contains no meaningful pixels (simulated mask).', 'Card link remains reachable at all sampled points.'],
    missing: ['No second capture to confirm the badge is not animated.'],
    target: { selector: '.card.promo', label: 'Promo card', rect: q3t },
    cover: { selector: '.card.promo .badge-new', label: 'NEW badge', rect: q3c },
    shot: mk(768, 1024), unstable: false,
    metrics: [
      { key: 'iou', name: 'Intersection over union', value: iou(q3t, q3c), denominator: 'overlap area ÷ union area', source: SIM },
      { key: 'coverage', name: 'Fraction of target covered', value: targetCoverage(q3t, q3c), denominator: 'overlap area (768 px²) ÷ card area (64,000 px²)', source: SIM },
      { key: 'pixel', name: 'Estimated pixel occlusion', value: 0, denominator: 'hidden meaningful pixels ÷ meaningful pixels', source: SIM },
    ],
    geometry: [
      { label: 'Target rect', value: px(q3t), source: 'DOM snapshot (simulated)' },
      { label: 'Covering rect', value: px(q3c), source: 'DOM snapshot (simulated)' },
      { label: 'Overlap', value: '48 × 16 px', source: 'Computed from rectangles' },
    ],
    pixels: [
      { label: 'Measured ratio', value: '0% of meaningful target pixels', source: SIM },
      { label: 'Limitations', value: 'Meaningful pixels are estimated from edge and text density.', source: 'Method v0.1 (demo)' },
    ],
    css: [
      { label: 'Covering position / z-index', value: 'absolute / 2', source: 'getComputedStyle (simulated)' },
      { label: 'Role / focusable', value: 'none / no', source: 'Accessibility tree (simulated)' },
      { label: 'Hit test in overlap', value: '3 of 3 resolve to the card link (pointer-events: none on badge)', source: 'elementFromPoint (simulated)' },
    ],
    repro: ['Open the page at 768 × 1024 CSS px.', 'Locate the promo card.', 'Click the top-right corner; the card link activates.'],
  },
  {
    id: 'Q-04', scanId: 'scan-024', width: 1024, height: 768, category: 'clipping', prediction: 'uncertain',
    title: 'Address label clipped inside panel',
    summary: 'The address text is 262 px wide in a panel that shows 200 px of it. Whether the full address is available elsewhere could not be determined.',
    reasons: ['Text range extends 62 px beyond the ancestor clip (overflow: hidden).', 'Clipped text contains meaningful characters.'],
    missing: ['Pixel check unavailable: the clipped region is outside the captured crop.', 'No evidence whether the full address is exposed through a tooltip or another element.'],
    target: { selector: '.contact-panel .address', label: 'Address label', rect: q4t },
    cover: { selector: '.contact-panel', label: 'Panel clip bounds', rect: r(560, 180, 240, 120) },
    shot: mk(1024, 768), unstable: false,
    metrics: [
      { key: 'iou', name: 'Intersection over union', value: null, denominator: 'Not defined for clipping', source: SIM, na: 'Clip bounds are not a covering element' },
      { key: 'coverage', name: 'Fraction of target clipped', value: 1 - area(intersection(q4t, r(560, 180, 240, 120))) / area(q4t), denominator: 'clipped text width (62 px) ÷ text width (262 px), shown as area', source: SIM },
      { key: 'pixel', name: 'Estimated pixel occlusion', value: null, denominator: 'n/a', source: SIM, na: 'Unavailable: clipped pixels are not rendered' },
    ],
    geometry: [
      { label: 'Text range rect', value: px(q4t), source: 'Range.getClientRects (simulated)' },
      { label: 'Ancestor clip', value: px(r(560, 180, 240, 120)), source: 'Ancestor walk (simulated)' },
      { label: 'Clipped by', value: '62 px on the right edge', source: 'Computed from rectangles' },
    ],
    pixels: [
      { label: 'Mask', value: null, source: 'Isolated recapture', note: 'Unavailable: clipped pixels are never painted.' },
      { label: 'Limitations', value: 'Visible crop shows the text ending mid-word.', source: 'Method v0.1 (demo)' },
    ],
    css: [
      { label: 'Ancestor overflow', value: 'hidden', source: 'getComputedStyle (simulated)' },
      { label: 'text-overflow / white-space', value: 'clip / nowrap', source: 'getComputedStyle (simulated)' },
      { label: 'title attribute', value: null, source: 'DOM attributes', note: 'Not present or not checked.' },
    ],
    cause: 'white-space: nowrap inside an overflow: hidden ancestor may clip long text. This is a hypothesis from computed style only.',
    repro: ['Open the page at 1024 × 768 CSS px.', 'Find the contact panel.', 'Read the address; its end is cut off.'],
  },
]

export const WIDTHS = [360, 390, 768, 1024, 1440]
export const SIZES: Record<number, number> = { 360: 800, 390: 844, 768: 1024, 1024: 768, 1440: 900 }

export const DEMO_PROJECT = {
  id: 'prj-registration', name: 'Registration', origin: 'https://app.example.com', env: 'Staging',
  viewports: '360×800, 390×844, 768×1024, 1024×768, 1440×900', build: 'demo-build-024', archived: false,
}
export type Project = typeof DEMO_PROJECT

export type WidthState = 'ok' | 'failed' | 'unstable' | 'untested' | 'queued'
export interface ScanWidth { width: number; height: number; state: WidthState; note: string; candidates: number }
export interface Scan {
  id: string; run: string; projectId: string; url: string; date: string; status: 'complete' | 'partial' | 'running'
  browser: string; widths: ScanWidth[]; stages: { name: string; done: boolean }[]; elapsed: string; fixtureNote: string
}
const stagesDone = [true, true, true, true, true, true]
export const SCANS: Scan[] = [
  {
    id: 'scan-024', run: 'Run 024', projectId: 'prj-registration', url: 'https://app.example.com/register', date: '2025-01-14T09:02:00Z',
    status: 'complete', browser: 'Chromium 131 (demo value)', elapsed: '1 m 48 s (demo value)',
    fixtureNote: 'Seeded demo run. Measurements are simulated; previews are illustrative.',
    stages: ['Queued', 'Capturing', 'Detecting', 'Verifying', 'Evaluating context', 'Generating report'].map((name, i) => ({ name, done: stagesDone[i] })),
    widths: [
      { width: 360, height: 800, state: 'ok', note: 'Captured', candidates: 1 },
      { width: 390, height: 844, state: 'ok', note: 'Captured', candidates: 1 },
      { width: 768, height: 1024, state: 'ok', note: 'Captured', candidates: 1 },
      { width: 1024, height: 768, state: 'ok', note: 'Captured', candidates: 1 },
      { width: 1440, height: 900, state: 'ok', note: 'Captured, zero candidates', candidates: 0 },
    ],
  },
  {
    id: 'scan-023', run: 'Run 023', projectId: 'prj-registration', url: 'https://app.example.com/pricing', date: '2025-01-13T15:30:00Z',
    status: 'partial', browser: 'Chromium 131 (demo value)', elapsed: '2 m 31 s (demo value)',
    fixtureNote: 'Test-state fixture for partial failure, unstable capture, unavailable pixels and an intentional scroller.',
    stages: ['Queued', 'Capturing', 'Detecting', 'Verifying', 'Evaluating context', 'Generating report'].map((name, i) => ({ name, done: i < 3 })),
    widths: [
      { width: 360, height: 800, state: 'failed', note: 'Timed out after the page did not reach a stable layout within the time limit.', candidates: 0 },
      { width: 390, height: 844, state: 'ok', note: 'Pixels unavailable: isolated recapture changed geometry, so no occlusion was estimated.', candidates: 0 },
      { width: 768, height: 1024, state: 'unstable', note: 'Dynamic layout shift: heights changed between two captures (a carousel was moving).', candidates: 0 },
      { width: 1024, height: 768, state: 'ok', note: 'Intentional horizontal scroller (.table-wrap, overflow-x: auto) excluded from overflow candidates.', candidates: 0 },
      { width: 1440, height: 900, state: 'ok', note: 'Captured, zero candidates', candidates: 0 },
    ],
  },
]
