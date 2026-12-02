// Custom foods and recipes: the pure maths. Every food ends up as nutrients per 100 g.
import { NUTRIENTS, type Food, type Per100g } from './nutrients'
import type { Recipe } from './db'

const round = (n: number) => Math.round(n * 1000) / 1000

/** Label values given per serving → per 100 g. Missing stays null. */
export function toPer100g(values: Per100g, servingGrams: number): Per100g {
  const out: Per100g = {}
  for (const { id } of NUTRIENTS) {
    const v = values[id]
    out[id] = v == null ? null : round((v * 100) / servingGrams)
  }
  return out
}

/** Per-100 g values → per serving, for showing a saved food in its serving form. */
export function fromPer100g(per100g: Per100g, servingGrams: number): Per100g {
  const out: Per100g = {}
  for (const { id } of NUTRIENTS) {
    const v = per100g[id]
    out[id] = v == null ? null : round((v * servingGrams) / 100)
  }
  return out
}

export const recipeFoodId = (r: Pick<Recipe, 'id'>) => `recipe:${r.id}`

export type RecipeTotals = {
  rawGrams: number // sum of ingredient weights
  yieldGrams: number // cooked weight if given, else the raw sum
  total: Per100g // nutrients in the whole pot (measured, plus estimates where an ingredient had none)
  estimated: Set<number> // nutrients whose total used at least one ingredient estimate
  missing: number // ingredients whose food is no longer available
}

/**
 * Sums the ingredients. A nutrient with no data in any ingredient stays null;
 * where only some ingredients have it, the known values are summed. An ingredient's
 * estimate stands in for a missing measured value, and marks that nutrient estimated.
 */
export function recipeTotals(recipe: Pick<Recipe, 'ingredients' | 'totalCookedGrams'>, lookup: (id: string) => Food | undefined): RecipeTotals {
  const total: Per100g = Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
  let rawGrams = 0
  let missing = 0
  const estimated = new Set<number>()
  for (const ing of recipe.ingredients) {
    rawGrams += ing.grams
    const food = lookup(ing.foodId)
    if (!food) {
      missing++
      continue
    }
    for (const { id } of NUTRIENTS) {
      const measured = food.per100g[id]
      const v = measured ?? food.est100g?.[id] ?? null
      if (v == null) continue
      if (measured == null) estimated.add(id)
      total[id] = round((total[id] ?? 0) + (v * ing.grams) / 100)
    }
  }
  const yieldGrams = recipe.totalCookedGrams && recipe.totalCookedGrams > 0 ? recipe.totalCookedGrams : rawGrams
  return { rawGrams, yieldGrams, total, estimated, missing }
}

/** A recipe as a loggable food: per 100 g of the cooked dish, with one serving = yield ÷ servings. */
export function recipeToFood(recipe: Recipe, lookup: (id: string) => Food | undefined): Food {
  const { yieldGrams, total, estimated } = recipeTotals(recipe, lookup)
  const per100g: Per100g = {}
  const est100g: Per100g = {}
  for (const { id } of NUTRIENTS) {
    const v = total[id]
    const value = v == null || yieldGrams <= 0 ? null : round((v * 100) / yieldGrams)
    // A total that leaned on any estimate is an estimate; per100g stays measured-only.
    if (estimated.has(id) && value !== null) {
      est100g[id] = value
      per100g[id] = null
    } else per100g[id] = value
  }
  const servings = Math.max(1, recipe.servings)
  return {
    id: recipeFoodId(recipe),
    name: recipe.name,
    source: 'recipe',
    per100g,
    ...(Object.keys(est100g).length ? { est100g } : {}),
    servings: yieldGrams > 0 ? [{ label: '1 serving', grams: round(yieldGrams / servings) }] : [],
  }
}
