import { describe, expect, it } from 'vitest'
import { readFileSync, existsSync } from 'node:fs'
import { fillEstimates, fitError, fitRecipe, medianPerKcal, mixNutrients, projectSimplex, type Part } from './estimate'
import type { Food } from '../src/nutrients'

const rice = { 1008: 130, 1003: 2.7, 1004: 0.3, 1005: 28, 1162: 0, 1089: 0.2 }
const chicken = { 1008: 239, 1003: 27, 1004: 14, 1005: 0, 1162: 0, 1089: 1.3, 1178: 0.3 }
const water = { 1008: 0, 1003: 0, 1004: 0, 1005: 0 }
const oil = { 1008: 884, 1003: 0, 1004: 100, 1005: 0 }

describe('projectSimplex', () => {
  it('returns non-negative fractions summing to 1', () => {
    const x = projectSimplex([0.7, 0.6, -0.2])
    expect(x.every((v) => v >= 0)).toBe(true)
    expect(x.reduce((a, b) => a + b, 0)).toBeCloseTo(1)
  })
})

describe('fitRecipe', () => {
  const parts: Part[] = [
    { per100g: rice, grams: 250 },
    { per100g: chicken, grams: 100 },
    { per100g: water, grams: 0, free: true },
    { per100g: oil, grams: 0, free: true },
  ]
  it('matches the target energy and macros', () => {
    const target = { 1008: 180, 1003: 8, 1004: 6, 1005: 21 }
    const fit = fitRecipe(parts, target)
    expect(fitError(parts, fit, target)).toBeLessThan(0.05)
    const m = mixNutrients(parts, fit)
    expect(m[1008]).toBeCloseTo(180, -1)
  })
  it('concentrates a dish that lost water in cooking (denser than its ingredients)', () => {
    const target = { 1008: 220, 1003: 4.5, 1004: 3, 1005: 42 } // fried-rice density: more carbs than cooked rice has
    const fit = fitRecipe(parts, target)
    expect(fit.k).toBeGreaterThan(1)
    expect(fitError(parts, fit, target)).toBeLessThan(0.1)
  })
  it('gives micronutrients from the fitted mix, null where no ingredient has them', () => {
    const fit = fitRecipe(parts, { 1008: 180, 1003: 8, 1004: 6, 1005: 21 })
    const m = mixNutrients(parts, fit)
    expect(m[1089]).toBeGreaterThan(0)
    expect(m[1106]).toBeNull()
  })
})

describe('medianPerKcal', () => {
  it('takes the median ratio over foods with at least 20 kcal', () => {
    const r = medianPerKcal([{ 1008: 100, 1087: 10 }, { 1008: 200, 1087: 60 }, { 1008: 100, 1087: 50 }, { 1008: 5, 1087: 100 }])
    expect(r[1087]).toBeCloseTo(0.3) // ratios 0.1, 0.3, 0.5; the 5 kcal food is ignored
  })
})

describe('fillEstimates', () => {
  it('never replaces a measured value, and fills only what is missing', () => {
    const measured = { 1008: 200, 1003: 8, 1087: 30, 1162: null, 1106: null, 1089: null }
    const recipe = { 1087: 999, 1162: 4, 1106: null, 1089: 1.2 }
    const est = fillEstimates(measured, recipe, { 1106: 0.1, 1087: 5 })
    expect(est[1087]).toBeUndefined() // measured calcium untouched
    expect(est[1003]).toBeUndefined()
    expect(est[1162]).toBe(4) // from the recipe
    expect(est[1089]).toBe(1.2)
    expect(est[1106]).toBe(20) // recipe has none: food-group median 0.1/kcal × 200 kcal
  })
})

describe('built SG FoodID data', () => {
  const path = 'public/data/sg.json'
  it.skipIf(!existsSync(path))('stores estimates apart from measured values, never overlapping', () => {
    const foods: Food[] = JSON.parse(readFileSync(path, 'utf8'))
    let overlaps = 0
    let estimated = 0
    for (const f of foods) for (const id of Object.keys(f.est100g ?? {})) (f.per100g[Number(id)] != null ? overlaps++ : estimated++)
    expect(overlaps).toBe(0)
    expect(estimated).toBeGreaterThan(1000)
  })
})
