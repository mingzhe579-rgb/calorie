import { describe, expect, it } from 'vitest'
import { scaleNutrients, sumNutrient } from './nutrition'
import { addDays, reportNumber, toISODate } from './date'

describe('scaleNutrients', () => {
  it('scales per-100 g values to the logged grams and keeps null as null', () => {
    expect(scaleNutrients({ 1008: 89, 1162: 8.7, 1114: null, 1093: 0 }, 118)).toEqual({ 1008: 105.02, 1162: 10.266, 1114: null, 1093: 0 })
  })
})

describe('sumNutrient', () => {
  it('sums values and skips entries without data', () => {
    expect(sumNutrient([{ nutrients: { 1008: 100 } }, { nutrients: { 1008: null } }, { nutrients: { 1008: 50.5 } }], 1008)).toBe(150.5)
  })
  it('returns null when no entry has data, and 0 when data says 0', () => {
    expect(sumNutrient([{ nutrients: { 1114: null } }], 1114)).toBeNull()
    expect(sumNutrient([{ nutrients: { 1114: 0 } }], 1114)).toBe(0)
  })
})

describe('dates', () => {
  it('uses the local calendar day', () => {
    expect(toISODate(new Date(2026, 11, 1, 0, 30))).toBe('2026-12-01')
  })
  it('steps across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
  it('numbers reports by year and day of year', () => {
    expect(reportNumber('2026-01-01')).toBe('2026-001')
    expect(reportNumber('2026-12-01')).toBe('2026-335')
  })
})

import { dayTotals } from './nutrition'

describe('dayTotals', () => {
  it('reports totals with coverage', () => {
    const t = dayTotals([{ nutrients: { 1114: 2, 1008: 100 } }, { nutrients: { 1114: null, 1008: 50 } }], [1114, 1008])
    expect(t[1114]).toEqual({ value: 2, withData: 1, entries: 2 })
    expect(t[1008]).toEqual({ value: 150, withData: 2, entries: 2 })
  })
})
