export interface Counts { tp: number; fp: number; fn: number }
export type Metric = number | null // null renders as N/A
export const precision = ({ tp, fp }: Counts): Metric => (tp + fp === 0 ? null : tp / (tp + fp))
export const recall = ({ tp, fn }: Counts): Metric => (tp + fn === 0 ? null : tp / (tp + fn))
export const f1 = ({ tp, fp, fn }: Counts): Metric => (2 * tp + fp + fn === 0 ? null : (2 * tp) / (2 * tp + fp + fn))
export const fpPer100 = ({ fp }: Counts, candidates: number): Metric => (candidates === 0 ? null : (fp / candidates) * 100)
export const fmt = (m: Metric, digits = 2) => (m === null ? 'N/A' : m.toFixed(digits))
export const pct = (m: number | null, digits = 1) => (m === null ? 'N/A' : `${(m * 100).toFixed(digits)}%`)
