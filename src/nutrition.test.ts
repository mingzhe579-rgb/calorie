import { describe, expect, it } from 'vitest'
import { scaleNutrients, sumNutrient } from './nutrition'
import { addDays, printedStamp, toISODate } from './date'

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
  it('prints report timestamps as DD/MM/YY HH:MM', () => {
    expect(printedStamp(new Date(2026, 11, 2, 9, 5).getTime())).toBe('02/12/26 09:05')
  })
})

import { dayTotals } from './nutrition'

describe('dayTotals', () => {
  it('adds estimates only where a measured value is missing, and says so', () => {
    const t = dayTotals([{ nutrients: { 1106: 50 }, estimated: { 1106: 999 } }, { nutrients: { 1106: null }, estimated: { 1106: 20 } }], [1106])
    expect(t[1106]).toEqual({ value: 70, withData: 2, entries: 2, estimated: true }) // 999 ignored: 50 was measured
  })
  it('reports totals with coverage', () => {
    const t = dayTotals([{ nutrients: { 1114: 2, 1008: 100 } }, { nutrients: { 1114: null, 1008: 50 } }], [1114, 1008])
    expect(t[1114]).toEqual({ value: 2, withData: 1, entries: 2, estimated: false })
    expect(t[1008]).toEqual({ value: 150, withData: 2, entries: 2, estimated: false })
  })
})

import { labNumber } from './date'

describe('labNumber', () => {
  it('is the date as YY-MMDD', () => {
    expect(labNumber('2026-12-02')).toBe('26-1202')
    expect(labNumber('2027-01-09')).toBe('27-0109')
  })
})
