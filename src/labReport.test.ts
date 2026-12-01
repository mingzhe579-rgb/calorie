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
  const full = (value: number) => ({ value, withData: 3, entries: 3 })
  it('is blank when nothing is logged and ND when any food lacked data', () => {
    expect(analyte({ value: null, withData: 0, entries: 0 }, { min: 8 }, 1)).toEqual({ kind: 'none' })
    expect(analyte({ value: 4.1, withData: 2, entries: 3 }, { min: 8 }, 1)).toEqual({ kind: 'nd', missing: 1, entries: 3 })
    expect(analyte({ value: null, withData: 0, entries: 3 }, { min: 8 }, 1)).toEqual({ kind: 'nd', missing: 3, entries: 3 })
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
  })
  it('gives % of the target, or of the limit when there is only a limit', () => {
    expect(percentText((analyte(full(44), { min: 100 }, 0) as { percent: number }).percent)).toBe('44 %')
    expect(percentText((analyte(full(1500), { max: 2000 }, 0) as { percent: number }).percent)).toBe('75 %')
  })
})
