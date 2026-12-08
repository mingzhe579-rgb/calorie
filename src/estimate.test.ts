import { describe, expect, it } from 'vitest'
import { buildFoodDb } from './foods'
import type { Groups } from './gapfill'
import { NUTRIENTS, type Food, type Per100g } from './nutrients'
import { claudeShares, estimateFood, estimatePrompt, ingredientTotals, isClaudeEstimate, parseEstimate, withGrams, type Ingredient } from './estimate'
import { scaleNutrients } from './nutrition'

// Made-up foods, medians and replies; no real data.
const blank = (): Per100g => Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
const food = (id: string, name: string, values: Per100g): Food => ({ id, name, source: id.split(':')[0] as Food['source'], per100g: { ...blank(), ...values }, servings: [] })
const db = buildFoodDb([
  food('usda:1', 'White rice, cooked', { 1008: 130, 1093: 1, 1087: 10, 1089: 0.2 }),
  food('usda:2', 'Chicken thigh, steamed', { 1008: 200, 1093: 80, 1089: 1 }),
])
const groups: Groups = { medians: { all: { 1093: 1, 1087: 0.1, 1089: 0.01, 1162: 0.02 } }, foods: {} }

const ing = (name: string, grams: number, kcal: number, rest: Partial<Ingredient> = {}): Ingredient => ({ name, grams, kcal, protein: 0, carbs: 0, fat: 0, fibre: 0, ...rest })
const reply = (ingredients: unknown) => JSON.stringify({ ingredients })

describe('parseEstimate', () => {
  it('reads the ingredients and drops malformed ones', () => {
    const out = parseEstimate(reply([{ name: 'White rice, cooked', grams: 250, kcal: 325, protein: 6, carbs: 70, fat: 0.5, fibre: 1 }, { name: '', grams: 10 }, { name: 'Air', grams: 0, kcal: 0 }, null]), 0)
    expect(out).toEqual([{ name: 'White rice, cooked', grams: 250, kcal: 325, protein: 6, carbs: 70, fat: 0.5, fibre: 1 }])
  })
  it('clamps negative or missing nutrients to 0, and tolerates a code fence', () => {
    const out = parseEstimate('```json\n' + reply([{ name: 'Chilli', grams: 5, kcal: -3, protein: 'x', carbs: 1, fat: 0, fibre: 0.2 }]) + '\n```', 0)
    expect(out[0]).toMatchObject({ kcal: 0, protein: 0, carbs: 1 })
  })
  it('rescales the grams, and the nutrients with them, to the portion’s weight', () => {
    const out = parseEstimate(reply([{ name: 'Rice', grams: 300, kcal: 390, protein: 6, carbs: 84, fat: 0, fibre: 1.5 }, { name: 'Chicken', grams: 100, kcal: 200, protein: 25, carbs: 0, fat: 10, fibre: 0 }]), 600)
    expect(ingredientTotals(out).grams).toBeCloseTo(600)
    expect(out[0].grams).toBeCloseTo(450)
    expect(out[0].kcal).toBeCloseTo(585) // same kcal per gram
    expect(out[1].protein).toBeCloseTo(37.5)
  })
  it('leaves grams alone when they already add up, or when the weight is unknown', () => {
    const list = [{ name: 'Rice', grams: 300, kcal: 390, protein: 6, carbs: 84, fat: 0, fibre: 1.5 }]
    expect(parseEstimate(reply(list), 300)[0].grams).toBe(300)
    expect(parseEstimate(reply(list), 0)[0].grams).toBe(300)
  })
  it('throws when nothing is usable', () => {
    expect(() => parseEstimate('nope', 100)).toThrow()
    expect(() => parseEstimate(reply([]), 100)).toThrow()
  })
})

describe('the prompt', () => {
  it('asks for grams adding up to the guessed weight, or for an estimate of it', () => {
    expect(estimatePrompt('Chicken rice', 450)).toContain('must add up to 450')
    expect(estimatePrompt('Chicken rice', 0)).toContain('Estimate the total weight')
  })
})

describe('editing grams', () => {
  it('keeps each ingredient’s nutrients per gram, so totals follow the grams', () => {
    const rice = ing('Rice', 200, 260, { carbs: 56, fibre: 1 })
    const t = ingredientTotals([withGrams(rice, 100), ing('Egg', 50, 70, { protein: 6, fat: 5 })])
    expect(t).toMatchObject({ grams: 150, kcal: 200, protein: 6, carbs: 28, fat: 5, fibre: 0.5 })
    expect(withGrams(rice, 0).kcal).toBe(0)
  })
})

describe('estimateFood', () => {
  const ingredients = [ing('White rice, cooked', 300, 390, { protein: 7.5, carbs: 84, fat: 0.9, fibre: 1.2 }), ing('Chicken thigh, steamed', 100, 200, { protein: 25, fat: 11 })]
  const f = estimateFood('Steamed chicken rice', ingredients, db, groups, 1)

  it('is a custom food tagged Claude estimate, one portion a serving', () => {
    expect(isClaudeEstimate(f.id)).toBe(true)
    expect(f.source).toBe('claude')
    expect(f.name).toBe('Steamed chicken rice')
    expect(f.servings).toEqual([{ label: '1 portion', grams: 400 }])
  })
  it('stores Claude’s five nutrients per 100 g as its own values, and nothing else', () => {
    expect(f.per100g[1008]).toBeCloseTo((590 * 100) / 400)
    expect(f.per100g[1003]).toBeCloseTo((32.5 * 100) / 400)
    expect(f.per100g[1005]).toBeCloseTo(21)
    expect(f.per100g[1079]).toBeCloseTo(0.3)
    expect(f.per100g[1093]).toBeNull()
    for (const id of [1008, 1003, 1004, 1005, 1079]) expect(f.est100g?.[id]).toBeUndefined()
  })
  it('gap-fills the other nutrients per ingredient, by its own name, scaled per kcal', () => {
    // sodium: rice 1 mg per 130 kcal × 390 kcal, chicken 80 per 200 kcal × 200 kcal
    const sodium = (1 / 130) * 390 + (80 / 200) * 200
    expect(f.est100g?.[1093]).toBeCloseTo((sodium * 100) / 400)
    // vitamin C: neither match has it, so each ingredient falls back to the median
    expect(f.est100g?.[1162]).toBeCloseTo((0.02 * 590 * 100) / 400)
  })
  it('logs like any food: measured snapshot plus estimates', () => {
    const logged = scaleNutrients(f.per100g, 400)
    expect(logged[1008]).toBeCloseTo(590)
  })
  it('skips ingredients set to 0 g', () => {
    const g = estimateFood('Rice', [ingredients[0], withGrams(ingredients[1], 0)], db, groups)
    expect(g.servings[0].grams).toBe(300)
    expect(g.per100g[1008]).toBeCloseTo(130)
  })
})

describe('claudeShares', () => {
  it('marks the nutrients a Claude-estimated entry adds a value to, and names it once', () => {
    const entries: Parameters<typeof claudeShares>[0] = [
      { foodId: 'claude:a', name: 'Chicken rice', nutrients: { 1008: 590, 1093: null }, estimated: { 1093: 80 } },
      { foodId: 'claude:a', name: 'Chicken rice', nutrients: { 1008: 590 } },
      { foodId: 'sg:1', name: 'Laksa', nutrients: { 1008: 500, 1162: 5 } },
    ]
    const s = claudeShares(entries)
    expect([...s.ids].sort()).toEqual([1008, 1093])
    expect(s.names).toEqual(['Chicken rice'])
    expect(claudeShares(entries.slice(2)).ids.size).toBe(0)
  })
})
