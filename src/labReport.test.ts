import { describe, expect, it } from 'vitest'
import { analyte, ndText, percentText, refRange } from './labReport'

describe('refRange', () => {
  it('brackets ranges the way a printed lab report does', () => {
    expect(refRange({ min: 1000, max: 2500 })).toBe('(1,000–2,500)')
    expect(refRange({ min: 56 })).toBe('(≥ 56)')
    expect(refRange({ max: 2000 })).toBe('(< 2,000)')
    expect(refRange({ min: 1.6 })).toBe('(≥ 1.6)')
    expect(refRange(undefined)).toBe('')
  })
})

describe('analyte', () => {
  const full = (value: number) => ({ value, withData: 3, entries: 3, estimated: false })
  it('is blank when nothing is logged and ND when any food lacked data', () => {
    expect(analyte({ value: null, withData: 0, entries: 0, estimated: false }, { min: 8 }, 1)).toEqual({ kind: 'none' })
    expect(analyte({ value: 4.1, withData: 2, entries: 3, estimated: false }, { min: 8 }, 1)).toEqual({ kind: 'nd', missing: 1, entries: 3 })
    expect(analyte({ value: null, withData: 0, entries: 3, estimated: false }, { min: 8 }, 1)).toEqual({ kind: 'nd', missing: 3, entries: 3 })
    expect(ndText({ missing: 1, entries: 2 })).toBe('ND (1/2)')
  })
  it('flags anything outside the range, all day', () => {
    expect(analyte(full(4.1), { min: 8, max: 45 }, 1)).toMatchObject({ flag: 'L' })
    expect(analyte(full(2600), { max: 2000 }, 0)).toMatchObject({ flag: 'H' })
    expect(analyte(full(20), { min: 8, max: 45 }, 1)).toMatchObject({ flag: null })
  })
  it('judges the value as displayed', () => {
    expect(analyte(full(55.96), { min: 56 }, 1)).toMatchObject({ flag: null })
  })
  it('keeps the % consistent with the flag', () => {
    expect(percentText((analyte(full(37.8), { min: 38, max: 67 }, 1) as { percent: number }).percent)).toBe('99 %') // not "100 %" beside a low flag
    expect(percentText((analyte(full(2001), { max: 2000 }, 0) as { percent: number }).percent)).toBe('101 %')
    expect(percentText(1354.2)).toBe('1354%')
  })
  it('gives % of the target, or of the limit when there is only a limit', () => {
    expect(percentText((analyte(full(44), { min: 100 }, 0) as { percent: number }).percent)).toBe('44 %')
    expect(percentText((analyte(full(1500), { max: 2000 }, 0) as { percent: number }).percent)).toBe('75 %')
  })
})

import { dayTotals } from './nutrition'

describe('estimates in the report', () => {
  // A hawker dish whose source lacks vitamin C (estimated), and a USDA food that measures it.
  const laksa = { nutrients: { 1008: 417, 1162: null, 1087: 120 }, estimated: { 1162: 5.4 } }
  const banana = { nutrients: { 1008: 105, 1162: 10.3, 1087: 6 } }

  it('shows a "~" value, not ND, for a day with one SG dish and one USDA food', () => {
    const t = dayTotals([laksa, banana], [1162, 1087])
    const r = analyte(t[1162], { min: 75, max: 2000 }, 0)
    expect(r).toMatchObject({ kind: 'value', estimated: true, flag: 'L' })
    expect((r as { value: number }).value).toBeCloseTo(15.7)
  })
  it('keeps measured-only totals unmarked', () => {
    const t = dayTotals([laksa, banana], [1162, 1087])
    expect(analyte(t[1087], { min: 1000, max: 2500 }, 0)).toMatchObject({ kind: 'value', estimated: false })
  })
  it('is ND only when a food has neither a measured nor an estimated value', () => {
    const t = dayTotals([{ nutrients: { 1162: null } }, banana], [1162])
    expect(analyte(t[1162], { min: 75 }, 0)).toEqual({ kind: 'nd', missing: 1, entries: 2 })
  })
})
