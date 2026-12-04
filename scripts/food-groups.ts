// Food groups shared by the M9 estimates (estimate-sg.ts) and the runtime gap-filling data
// (build-groups.ts): each USDA food's category, and the USDA categories that stand in for each
// SG FoodID group. Reads the raw CSVs in data-raw/.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readCsv } from './csv'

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

/** USDA food id ('usda:…') → food_category_id. */
export function usdaCategories(): Map<string, number> {
  const categoryOf = new Map<string, number>()
  for (const dir of [latest(/sr_legacy_food_csv/), latest(/foundation_food_csv/)])
    for (const r of readCsv(readFileSync(join(dir, 'food.csv')))) if (r.food_category_id) categoryOf.set(`usda:${r.fdc_id}`, Number(r.food_category_id))
  return categoryOf
}

/** SG FoodID id ('sg:…') → the USDA categories its group stands in for. */
export function sgGroups(): Map<string, number[]> {
  const sgRows = readCsv(readFileSync('data-raw/sgfoodid/sgfoodid_generic_foods.csv'))
  return new Map(sgRows.map((r) => [`sg:${r.crId}`, BY_L2[r.l2Category] ?? BY_L1[r.l1Category] ?? []]))
}
