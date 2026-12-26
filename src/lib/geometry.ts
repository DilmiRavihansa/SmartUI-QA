export interface Rect { x: number; y: number; w: number; h: number }
export const area = (r: Rect) => Math.max(0, r.w) * Math.max(0, r.h)
export function intersection(a: Rect, b: Rect): Rect {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y)
  const r = Math.min(a.x + a.w, b.x + b.w), btm = Math.min(a.y + a.h, b.y + b.h)
  return { x, y, w: Math.max(0, r - x), h: Math.max(0, btm - y) }
}
/** Intersection area / union area. Returns null when union is zero. */
export function iou(a: Rect, b: Rect): number | null {
  const i = area(intersection(a, b)); const u = area(a) + area(b) - i
  return u <= 0 ? null : i / u
}
/** Intersection area / target area. Returns null when the target has zero area. */
export function targetCoverage(target: Rect, cover: Rect): number | null {
  const t = area(target)
  return t <= 0 ? null : area(intersection(target, cover)) / t
}
