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
  | { kind: 'nd'; missing: number; entries: number } // some food logged had neither a measured nor an estimated value
  | { kind: 'value'; value: number; flag: 'L' | 'H' | null; percent: number | null; estimated: boolean }

/**
 * A row's result. ND whenever a logged food has neither a measured nor an estimated
 * value (a partial sum would read as complete). A total that includes an estimate is
 * `estimated` (printed with "~"). Out of range is judged on the value as displayed, all
 * day, estimates included: a printed report marks what it reports.
 */
export function analyte(total: Total, range: Range | undefined, decimals: number): Result {
  if (total.entries === 0) return { kind: 'none' }
  if (total.value === null || total.withData < total.entries) return { kind: 'nd', missing: total.entries - total.withData, entries: total.entries }
  const shown = Number(total.value.toFixed(decimals))
  const ref = range?.min ?? range?.max
  const flag = flagFor(shown, range)
  // % agrees with the flag: a low result never rounds up to 100 %, a high one never down to 100 %.
  let percent = ref ? (shown / ref) * 100 : null
  if (percent !== null && flag === 'L') percent = Math.min(percent, 99)
  if (percent !== null && flag === 'H') percent = Math.max(percent, 101)
  return { kind: 'value', value: total.value, flag, percent, estimated: total.estimated }
}

// Four digits (common with supplements) drop the space so they fit the column.
export const percentText = (p: number | null) => (p === null ? '' : `${Math.round(p)}${Math.round(p) >= 1000 ? '' : ' '}%`)

/** 'ND (1/2)': no data for 1 of the 2 foods logged. */
export const ndText = (r: { missing: number; entries: number }) => `ND (${r.missing}/${r.entries})`
