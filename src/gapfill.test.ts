import { describe, expect, it } from 'vitest'
import { buildFoodDb } from './foods'
import { gapFill, type Groups } from './gapfill'
import { NUTRIENTS, type Food, type Per100g } from './nutrients'
import { dayTotals, scaleNutrients } from './nutrition'
import { analyte, breakdown } from './labReport'
import { makeSupplement } from './supplements'
import { entryEstimates } from './backfill'
import type { DiaryEntry } from './db'

// Made-up foods and medians; no real data.
const blank = (): Per100g => Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
const food = (id: string, name: string, values: Per100g, extra: Partial<Food> = {}): Food => ({
  id,
  name,
  source: id.split(':')[0] as Food['source'],
  per100g: { ...blank(), ...values },
  servings: [],
  ...extra,
})

const bundled = [
  food('usda:1', 'Chocolate malt drink powder', { 1008: 400, 1162: 40, 1093: 200, 1087: 800 }),
  food('usda:2', 'Chicken curry', { 1008: 150, 1162: 3, 1093: 400 }),
  food('usda:3', 'Banana, raw', { 1008: 89, 1162: 8.7, 1093: 1, 1087: 5 }),
  food('sg:1', 'Fish ball noodle soup', { 1008: 60, 1093: 300 }, { est100g: { 1162: 1.2 } }),
]
const db = buildFoodDb(bundled)
const groups: Groups = {
  medians: { all: { 1162: 0.01, 1087: 0.2, 1089: 0.005 }, '14': { 1162: 0.05, 1087: 1, 1089: 0.02 } },
  foods: { 'usda:1': '14', 'usda:2': '22', 'usda:3': '9' },
}

describe('gapFill', () => {
  it('estimates a missing nutrient from the closest match, scaled per kcal', () => {
    const off = food('off:9556001', 'Chocolate malt drink', { 1008: 80, 1093: 50 })
    const est = gapFill(off, db, groups)
    expect(est[1162]).toBeCloseTo((40 / 400) * 80) // vitamin C from the malt powder, per kcal
    expect(est[1087]).toBeCloseTo((800 / 400) * 80)
  })
  it('never overwrites a measured value, and never estimates energy', () => {
    const off = food('off:1', 'Chocolate malt drink', { 1008: 80, 1093: 50, 1162: 0 })
    const est = gapFill(off, db, groups)
    expect(est[1093]).toBeUndefined()
    expect(est[1162]).toBeUndefined() // measured 0 stays 0
    expect(est[1008]).toBeUndefined()
  })
  it('keeps a custom food’s explicit 0 and fills only its blanks', () => {
    const custom = food('custom:a', 'Chicken curry', { 1008: 150, 1093: 0 })
    const est = gapFill(custom, db, groups)
    expect(est[1093]).toBeUndefined()
    expect(est[1162]).toBeCloseTo(3)
  })
  it('uses the nearest food’s group median when no food matches every word', () => {
    const custom = food('custom:b', 'Grandma malt special', { 1008: 100 })
    const est = gapFill(custom, db, groups)
    expect(est[1089]).toBeCloseTo(0.02 * 100) // group 14 (the malt powder's), not "all"
  })
  it('falls back to the overall median when nothing is near', () => {
    const est = gapFill(food('custom:c', 'Zqxv', { 1008: 100 }), db, groups)
    expect(est[1089]).toBeCloseTo(0.005 * 100)
  })
  it('keeps a food’s build-time estimates', () => {
    expect(gapFill(bundled[3], db, groups)[1162]).toBe(1.2)
  })
  it('adds nothing without energy to scale by', () => {
    expect(gapFill(food('custom:d', 'Chicken curry', {}), db, groups)).toEqual({})
  })
  it('gives supplements no estimates: an unlisted nutrient is 0', () => {
    const vitD = makeSupplement({ name: 'Vitamin D3 1000 IU', unit: 'softgel', perUnit: { 1114: 25 } })
    expect(gapFill(vitD, db, groups)).toEqual({})
    expect(vitD.per100g[1093]).toBe(0)
  })
})

describe('the report with gap-filling', () => {
  const log = (f: Food, grams: number) => {
    const est = gapFill(f, db, groups)
    return { id: Math.random(), nutrients: scaleNutrients(f.per100g, grams), estimated: Object.keys(est).length ? scaleNutrients(est, grams) : undefined }
  }

  it('shows "~" values, not ND, for a day with an OFF product and a USDA food', () => {
    const off = food('off:9556001', 'Chocolate malt drink', { 1008: 80, 1093: 50 })
    const usdaFood = food('usda:9', 'Plain rice cake', { 1008: 380, 1093: 30 }) // no vitamin C, calcium or iron
    const day = [log(off, 250), log(usdaFood, 20)]
    const t = dayTotals(day, [1162, 1087, 1089, 1093])
    for (const id of [1162, 1087, 1089]) expect(analyte(t[id], { min: 1 }, 1)).toMatchObject({ kind: 'value', estimated: true })
    expect(analyte(t[1093], { max: 2000 }, 0)).toMatchObject({ kind: 'value', estimated: false }) // all measured
  })
  it('counts a supplement’s unlisted nutrients as 0, not missing', () => {
    const vitD = makeSupplement({ name: 'Vitamin D3', unit: 'softgel', perUnit: { 1114: 25 } })
    const banana = bundled[2]
    const t = dayTotals([log(vitD, 1), log(banana, 120)], [1093, 1162])
    expect(t[1093]).toMatchObject({ value: 1.2, withData: 2, entries: 2 })
    expect(analyte(t[1093], { max: 2000 }, 0)).toMatchObject({ kind: 'value', estimated: false })
  })
  it('breaks down to the same total', () => {
    const day = [log(food('off:2', 'Chocolate malt drink', { 1008: 80 }), 250), log(bundled[2], 120), log(food('custom:e', 'Mystery', {}), 50)]
    const t = dayTotals(day, [1162])[1162]
    expect(breakdown(day, 1162).total).toBe(t.value)
  })
})

describe('backfill', () => {
  const entry = (e: Partial<DiaryEntry>): DiaryEntry => ({
    id: 1,
    date: '2026-12-01',
    meal: 'lunch',
    foodId: 'custom:a',
    name: 'Chicken curry',
    quantity: 1,
    serving: { label: '1 plate', grams: 300 },
    grams: 300,
    nutrients: scaleNutrients({ ...blank(), 1008: 150, 1093: 400 }, 300),
    loggedAt: 0,
    ...e,
  })
  it('estimates an old entry’s gaps from its own snapshot, leaving measured values alone', () => {
    const est = entryEstimates(entry({}), db, groups)!
    expect(est[1162]).toBeCloseTo(9) // 3 per 100 g × 300 g
    expect(est[1093]).toBeUndefined()
  })
  it('leaves entries that already have estimates, and supplements', () => {
    expect(entryEstimates(entry({ estimated: { 1162: 2 } }), db, groups)).toBeUndefined()
    expect(entryEstimates(entry({ foodId: 'supp:x', name: 'Vitamin D3' }), db, groups)).toBeUndefined()
  })
})
