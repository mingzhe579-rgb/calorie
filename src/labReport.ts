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
  | { kind: 'nd' } // some food logged had no value for this nutrient
  | { kind: 'value'; value: number; flagged: boolean; percent: number | null }

/**
 * A row's result. ND whenever any logged food lacked the nutrient (a partial sum
 * would read as complete). Out of range is judged on the value as displayed, all
 * day: a printed report marks what it measures.
 */
export function analyte(total: Total, range: Range | undefined, decimals: number): Result {
  if (total.entries === 0) return { kind: 'none' }
  if (total.value === null || total.withData < total.entries) return { kind: 'nd' }
  const shown = Number(total.value.toFixed(decimals))
  const ref = range?.min ?? range?.max
  return { kind: 'value', value: total.value, flagged: flagFor(shown, range) !== null, percent: ref ? (total.value / ref) * 100 : null }
}

export const percentText = (p: number | null) => (p === null ? '' : `${Math.round(p)} %`)
