// The printed lab report's rules for one analyte row (DESIGN.md: Lab report).
import { flagFor, type Range } from './targets'
import type { Total } from './nutrition'

const num = (n: number, decimals = 0) => n.toLocaleString('en-SG', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
const clean = (n: number) => num(n, n % 1 ? 1 : 0)

/** Reference range in brackets: '(1,000–2,500)', '(≥ 56)', '(< 2,000)'. */
export function refRange(r: Range | undefined): string {
  if (!r || (r.min === undefined && r.max === undefined)) return ''
  if (r.min !== undefined && r.max !== undefined) return `(${clean(r.min)}–${clean(r.max)})`
  if (r.min !== undefined) return `(≥ ${clean(r.min)})`
  return `(< ${clean(r.max!)})`
}

export type Result =
  | { kind: 'none' } // nothing logged that day
  | { kind: 'nd' } // no food logged has a value for it, measured or estimated
  | { kind: 'value'; value: number; flag: 'L' | 'H' | null; percent: number | null; estimated: boolean }

/**
 * A row's result. The sum of measured and estimated values is always printed; it is
 * `estimated` (printed with "~") when it includes an estimate or a food with no value at
 * all. ND only when no food has any value. Out of range is judged on the value as
 * displayed, all day, estimates included: a printed report marks what it reports.
 */
export function analyte(total: Total, range: Range | undefined, decimals: number): Result {
  if (total.entries === 0) return { kind: 'none' }
  if (total.value === null || total.withData === 0) return { kind: 'nd' }
  const shown = Number(total.value.toFixed(decimals))
  const ref = range?.min ?? range?.max
  const flag = flagFor(shown, range)
  // % agrees with the flag: a low result never rounds up to 100 %, a high one never down to 100 %.
  let percent = ref ? (shown / ref) * 100 : null
  if (percent !== null && flag === 'L') percent = Math.min(percent, 99)
  if (percent !== null && flag === 'H') percent = Math.max(percent, 101)
  return { kind: 'value', value: total.value, flag, percent, estimated: total.estimated || total.withData < total.entries }
}

// Four digits (common with supplements) drop the space so they fit the column.
export const percentText = (p: number | null) => (p === null ? '' : `${Math.round(p)}${Math.round(p) >= 1000 ? '' : ' '}%`)

export type Contribution<E> = { entry: E; value: number | null; status: 'measured' | 'estimated' | 'none' }

/**
 * One nutrient's day, food by food (the row's breakdown sheet): largest first, foods with no
 * data last. `total` is the same sum the report prints.
 */
export function breakdown<E extends { nutrients: Record<number, number | null>; estimated?: Record<number, number | null> }>(entries: E[], id: number) {
  const rows: Contribution<E>[] = entries.map((entry) => {
    const measured = entry.nutrients[id]
    if (measured != null) return { entry, value: measured, status: 'measured' }
    const est = entry.estimated?.[id]
    return est != null ? { entry, value: est, status: 'estimated' } : { entry, value: null, status: 'none' }
  })
  rows.sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
  const total = rows.reduce<number | null>((s, r) => (r.value === null ? s : (s ?? 0) + r.value), null)
  return { rows, total: total === null ? null : Math.round(total * 1000) / 1000 }
}
