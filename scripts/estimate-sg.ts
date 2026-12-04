// Fills the micronutrients SG FoodID leaves blank with flagged estimates (Food.est100g).
// Runs after build-sgfoodid.ts (npm run data:sg). Measured values (per100g) are never changed.
//
// 1. ~165 common hawker dishes are recipes of USDA ingredients (scripts/sg-recipes.json).
//    Each recipe's proportions (plus up to 1.6x concentration for water lost in cooking)
//    are fitted so energy, protein, fat and carbohydrate match SG FoodID; the missing
//    micronutrients come from the fitted mix.
// 2. Every other dish (and any nutrient a recipe can't supply) uses the median
//    nutrient-per-kcal of USDA foods in the matching food group, times the dish's energy.
//
// Needs public/data/usda.json, public/data/sg.json, and the raw SG FoodID CSV and USDA
// CSVs in data-raw/ (for food groups).
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Food, Per100g } from '../src/nutrients'
import { sgGroups, usdaCategories } from './food-groups'
import { fillEstimates, fitError, fitRecipe, medianPerKcal, mixNutrients, type Part } from './estimate'

const usda: Food[] = JSON.parse(readFileSync('public/data/usda.json', 'utf8'))
const usdaById = new Map(usda.map((f) => [f.id, f]))
const categoryOf = usdaCategories()

const groupCache = new Map<string, ReturnType<typeof medianPerKcal>>()
function groupMedian(ids: number[]) {
  const key = ids.join(',')
  if (!groupCache.has(key)) groupCache.set(key, medianPerKcal(usda.filter((f) => ids.includes(categoryOf.get(f.id) ?? -1)).map((f) => f.per100g)))
  return groupCache.get(key)!
}

const groupOf = sgGroups()

type Recipes = { ingredients: Record<string, string>; dishes: { name: string; comment: string; grams: Record<string, number> }[] }
const recipes: Recipes = JSON.parse(readFileSync('scripts/sg-recipes.json', 'utf8'))
const water = usdaById.get(recipes.ingredients.water)!
const oil = usdaById.get(recipes.ingredients.oil)!
const recipeByName = new Map(recipes.dishes.map((d) => [d.name, d]))

const sg: Food[] = JSON.parse(readFileSync('public/data/sg.json', 'utf8'))
let fitted = 0
let rejected = 0
let filledValues = 0
const errors: number[] = []
for (const food of sg) {
  delete food.est100g // rebuild from measured values only
  const recipe = recipeByName.get(food.name)
  let fromRecipe: Per100g | null = null
  if (recipe) {
    const parts: Part[] = Object.entries(recipe.grams).map(([alias, grams]) => {
      const f = usdaById.get(recipes.ingredients[alias])
      if (!f) throw new Error(`${food.name}: unknown ingredient ${alias}`)
      return { per100g: f.per100g, grams }
    })
    // Water and oil may be added freely so the fit can move energy density and fat.
    if (!recipe.grams.water) parts.push({ per100g: water.per100g, grams: 0, free: true })
    if (!recipe.grams.oil) parts.push({ per100g: oil.per100g, grams: 0, free: true })
    const fit = fitRecipe(parts, food.per100g)
    const err = fitError(parts, fit, food.per100g)
    errors.push(err)
    // A recipe that can't reproduce the dish's macros isn't a fair stand-in for it.
    if (err <= 0.15) {
      fromRecipe = mixNutrients(parts, fit)
      fitted++
    } else {
      rejected++
      console.warn(`recipe for "${food.name}" fits poorly (${(err * 100).toFixed(0)}% off); using its food group instead`)
    }
  }
  const est = fillEstimates(food.per100g, fromRecipe, groupMedian(groupOf.get(food.id) ?? []))
  if (Object.keys(est).length) {
    food.est100g = est
    filledValues += Object.keys(est).length
  }
}

const unmatched = recipes.dishes.filter((d) => !sg.some((f) => f.name === d.name)).map((d) => d.name)
if (unmatched.length) throw new Error(`Recipes with no SG FoodID dish: ${unmatched.join(', ')}`)

const json = JSON.stringify(sg)
writeFileSync('public/data/sg.json', json)
errors.sort((a, b) => a - b)
console.log(`${fitted} recipes fitted, ${rejected} rejected; median macro error ${(errors[Math.floor(errors.length / 2)] * 100).toFixed(1)}%`)
console.log(`${filledValues} missing values estimated across ${sg.filter((f) => f.est100g).length} of ${sg.length} foods`)
console.log(`public/data/sg.json: ${(json.length / 1048576).toFixed(2)} MB raw, ${(gzipSync(json).length / 1048576).toFixed(2)} MB gzipped`)
