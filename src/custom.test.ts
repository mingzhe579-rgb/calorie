import { describe, expect, it } from 'vitest'
import { fromPer100g, recipeToFood, recipeTotals, toPer100g } from './custom'
import type { Food } from './nutrients'

const food = (id: string, per100g: Food['per100g']): Food => ({ id, name: id, source: 'usda', per100g, servings: [] })
const rice = food('rice', { 1008: 130, 1003: 2.7, 1162: null })
const chicken = food('chicken', { 1008: 165, 1003: 31, 1162: null })
const lime = food('lime', { 1008: 30, 1162: 29 })
const lookup = (id: string) => ({ rice, chicken, lime })[id]

describe('custom food conversion', () => {
  it('converts a per-serving label to per 100 g, keeping missing as null', () => {
    const p = toPer100g({ 1008: 120, 1003: 3, 1093: null }, 30)
    expect(p[1008]).toBe(400)
    expect(p[1003]).toBe(10)
    expect(p[1093]).toBeNull()
    expect(p[1162]).toBeNull() // never entered
  })
  it('round-trips back to per serving', () => {
    expect(fromPer100g(toPer100g({ 1008: 120 }, 30), 30)[1008]).toBe(120)
  })
})

describe('recipes', () => {
  const recipe = {
    id: 'r1',
    name: 'Chicken rice at home',
    ingredients: [
      { foodId: 'rice', grams: 300 },
      { foodId: 'chicken', grams: 200 },
      { foodId: 'lime', grams: 10 },
    ],
    servings: 2,
  }

  it('sums ingredients, with null only where no ingredient has data', () => {
    const t = recipeTotals(recipe, lookup)
    expect(t.rawGrams).toBe(510)
    expect(t.total[1008]).toBe(390 + 330 + 3) // 723 kcal in the pot
    expect(t.total[1162]).toBe(2.9) // only the lime had vitamin C
    expect(t.total[1093]).toBeNull()
  })

  it('logs by servings: one serving is half the pot', () => {
    const f = recipeToFood(recipe, lookup)
    expect(f.id).toBe('recipe:r1')
    expect(f.servings).toEqual([{ label: '1 serving', grams: 255 }])
    // energy in one serving = per100g × serving grams / 100 = 723 / 2
    expect(Math.round((f.per100g[1008]! * f.servings[0].grams) / 100 * 10) / 10).toBe(361.5)
  })

  it('divides by cooked weight when given', () => {
    const f = recipeToFood({ ...recipe, totalCookedGrams: 600 }, lookup)
    expect(f.per100g[1008]).toBe(120.5) // 723 kcal over 600 g
    expect(f.servings[0].grams).toBe(300)
  })

  it('counts ingredients whose food is gone', () => {
    expect(recipeTotals({ ingredients: [{ foodId: 'gone', grams: 50 }] }, lookup).missing).toBe(1)
  })
})
