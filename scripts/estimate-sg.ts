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
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import type { Food, Per100g } from '../src/nutrients'
import { readCsv } from './csv'
import { fillEstimates, fitError, fitRecipe, medianPerKcal, mixNutrients, type Part } from './estimate'

// USDA food categories (food_category.csv ids) that stand in for each SG FoodID group.
const MEALS = [22, 25] // Meals, Entrees, and Side Dishes; Restaurant Foods
const BY_L2: Record<string, number[]> = {
  'Beer and cider': [28], Wine: [28], 'Spirits and liquors': [28], 'Other alcoholic drinks': [28],
  'Dairy-based drinks': [1, 14], 'Cultured milks': [1], 'Malted and chocolate drinks': [1, 14], 'Cereal drinks': [14, 20],
  'Soy milk': [16, 14], '100% Juices': [9], 'Juice drinks': [9, 14], 'Fruit smoothies': [9, 1],
  'Dairy alternatives': [16, 1], 'Egg-based dishes': [1, ...MEALS], 'Dairy-based dishes': [1, ...MEALS],
  'Fish-based dishes': [15, ...MEALS], 'Seafood-based dishes': [15, ...MEALS], 'Processed fish and seafood': [15],
  'Breads and flatbreads': [18], 'Bread-based dishes': [18, 21], Flour: [20], 'Other grains': [20], Rice: [20], 'Noodles and pasta': [20],
  'Rice-based dishes': [20, ...MEALS], 'Noodle/Pasta-based dishes': [20, ...MEALS], 'Batter-based dishes': [20, 18, ...MEALS], 'Grain-based dishes': [8, 20],
  Beef: [13], 'Beef-based dishes': [13, ...MEALS], Mutton: [17], 'Mutton-based dishes': [17, ...MEALS], Pork: [10], 'Pork-based dishes': [10, ...MEALS],
  'Processed meats': [7], 'Other meats': [17], 'Alternative meats': [16], 'Alternative meat-based dishes': [16, ...MEALS],
  'Customisable mixed dishes': [21, ...MEALS], 'Set meals': [21],
  'Nuts and seeds': [12], Legumes: [16], 'Soy and soy products': [16], 'Legume-based dishes': [16, ...MEALS], 'Soy-based dishes': [16, ...MEALS],
  'Cooking oils': [4], Sauces: [6], Gravy: [6], Dressings: [4, 6], 'Seasonings and condiments': [2, 6], 'Bread spreads': [4, 19],
  'Chicken-based dishes': [5, ...MEALS], 'Duck-based dishes': [5, ...MEALS], 'Processed poultry': [7, 5],
  'Biscuits, cookies and crackers': [18], 'Local ethnic snacks': [18, 19, 23], 'Pancakes, waffles and dough-based snacks': [18], 'Pies and pastries': [18], 'Vegetable/Fruit snacks': [23, 9],
  'Mushroom/Fungi-based dishes': [11, ...MEALS], 'Vegetable-based dishes': [11, ...MEALS], 'Starchy vegetable-based dishes': [11, ...MEALS],
}
const BY_L1: Record<string, number[]> = {
  Beverages: [14], 'Dairy and eggs': [1], Desserts: [19, 18], 'Fish and seafood': [15], Fruit: [9], 'Grains and staples': [20],
  'Meat and alternatives': [10, 13, 17], Mixed: [21, ...MEALS], 'Nuts and legumes': [12, 16], 'Oils, seasonings and condiments': [4, 6],
  Poultry: [5], Snacks: [23, 18], 'Sugar and confectionery': [19], Vegetables: [11],
}

const latest = (pattern: RegExp) => {
  const dirs = readdirSync('data-raw').filter((d) => pattern.test(d) && !d.endsWith('.zip')).sort()
  if (!dirs.length) throw new Error(`No ${pattern} folder in data-raw/`)
  return join('data-raw', dirs.at(-1)!)
}

const usda: Food[] = JSON.parse(readFileSync('public/data/usda.json', 'utf8'))
const usdaById = new Map(usda.map((f) => [f.id, f]))
const categoryOf = new Map<string, number>()
for (const dir of [latest(/sr_legacy_food_csv/), latest(/foundation_food_csv/)])
  for (const r of readCsv(readFileSync(join(dir, 'food.csv')))) if (r.food_category_id) categoryOf.set(`usda:${r.fdc_id}`, Number(r.food_category_id))

const groupCache = new Map<string, ReturnType<typeof medianPerKcal>>()
function groupMedian(ids: number[]) {
  const key = ids.join(',')
  if (!groupCache.has(key)) groupCache.set(key, medianPerKcal(usda.filter((f) => ids.includes(categoryOf.get(f.id) ?? -1)).map((f) => f.per100g)))
  return groupCache.get(key)!
}

const sgRows = readCsv(readFileSync('data-raw/sgfoodid/sgfoodid_generic_foods.csv'))
const groupOf = new Map(sgRows.map((r) => [`sg:${r.crId}`, BY_L2[r.l2Category] ?? BY_L1[r.l1Category] ?? []]))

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
