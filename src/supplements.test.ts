import { describe, expect, it } from 'vitest'
import { dayTotals, scaleNutrients } from './nutrition'
import { analyte } from './labReport'
import { isSupplement, makeSupplement, perUnit, supplementShares, unitOf } from './supplements'

const d3 = makeSupplement({ id: 'supp:d3', name: ' Vitamin D3 1000 IU ', unit: 'softgel', perUnit: { 1114: 25 } })
const multi = makeSupplement({ id: 'supp:multi', name: 'Multivitamin', unit: 'tablet', perUnit: { 1114: 10, 1162: 80, 1090: 100, 1167: 20 } })
const log = (food: typeof d3, units: number) => ({ foodId: food.id, nutrients: scaleNutrients(food.per100g, units) })
const laksa = { foodId: 'sg:1', nutrients: { 1114: 3.1, 1162: 2, 1090: 60, 1167: 4, 1008: 417 } as Record<number, number | null> }

describe('supplements', () => {
  it('store values per unit and give them back', () => {
    expect(d3.name).toBe('Vitamin D3 1000 IU')
    expect(d3.servings).toEqual([{ label: '1 softgel', grams: 1 }])
    expect(unitOf(d3)).toBe('softgel')
    expect(perUnit(d3)[1114]).toBe(25)
    expect(isSupplement(d3)).toBe(true)
    expect(isSupplement('supp:d3')).toBe(true)
    expect(isSupplement('sg:1')).toBe(false)
  })
  it('scale by the number of units taken', () => {
    expect(log(d3, 2).nutrients[1114]).toBe(50)
  })
  it('count unlisted nutrients as 0, so a day with a supplement is never ND because of it', () => {
    const totals = dayTotals([laksa, log(d3, 1)], [1114, 1162])
    expect(totals[1114].value).toBeCloseTo(28.1)
    expect(analyte(totals[1162], { min: 90 }, 0)).toMatchObject({ kind: 'value', value: 2 }) // vitamin C: laksa only
  })
  it('split each nutrient into food and supplements, only where supplements contribute', () => {
    const shares = supplementShares([laksa, log(d3, 1), log(multi, 1)])
    expect(shares.map((s) => s.id).sort()).toEqual([1090, 1114, 1162, 1167])
    expect(shares.find((s) => s.id === 1114)).toEqual({ id: 1114, food: 3.1, supplements: 35, overLimit: null })
    expect(supplementShares([laksa])).toEqual([])
  })
  it('flags supplement-only upper limits on the supplement share, not food', () => {
    // 2 multivitamins: 200 mg magnesium (limit 350), 40 mg niacin (limit 35).
    const shares = supplementShares([laksa, log(multi, 2)])
    expect(shares.find((s) => s.id === 1167)?.overLimit).toBe(35)
    expect(shares.find((s) => s.id === 1090)?.overLimit).toBeNull()
  })
  it('averages over days for the weekly report', () => {
    const shares = supplementShares([laksa, log(d3, 1), log(d3, 1)], 7)
    expect(shares[0]).toMatchObject({ id: 1114, supplements: 50 / 7 })
  })
})
