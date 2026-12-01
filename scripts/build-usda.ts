// Builds public/data/usda.json from the FoodData Central CSVs in data-raw/.
//
// Download from https://fdc.nal.usda.gov/download-datasets and unzip into data-raw/:
//   - SR Legacy (CSV):   FoodData_Central_sr_legacy_food_csv_2018-04
//   - Foundation (CSV):  FoodData_Central_foundation_food_csv_<date>
// The newest folder of each is used. It must contain food.csv, food_nutrient.csv,
// food_portion.csv, measure_unit.csv and sr_legacy_food.csv / foundation_food.csv
// (the 2026-10-29 Foundation release lacks the first three; use 2026-04-30).
//
// Run: npm run data:usda
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { readCsv } from './csv'
import { buildUsdaFoods, type UsdaTables } from './usda'

const RAW = 'data-raw'
const OUT = 'public/data/usda.json'
const MAX_GZIP_BYTES = 3 * 1024 * 1024

function latest(pattern: RegExp): string {
  const dirs = readdirSync(RAW, { withFileTypes: true })
    .filter((d) => d.isDirectory() && pattern.test(d.name))
    .map((d) => d.name)
    .sort()
  if (!dirs.length) throw new Error(`No folder matching ${pattern} in ${RAW}/. See the header of this script.`)
  return join(RAW, dirs.at(-1)!)
}

function load(dir: string, listing: string): UsdaTables {
  const read = (f: string) => readCsv(readFileSync(join(dir, f)))
  return {
    listing: read(listing),
    food: read('food.csv'),
    foodNutrient: read('food_nutrient.csv'),
    foodPortion: read('food_portion.csv'),
    measureUnit: read('measure_unit.csv'),
  }
}

const srDir = latest(/sr_legacy_food_csv/)
const fdDir = latest(/foundation_food_csv/)
const foods = [...buildUsdaFoods(load(srDir, 'sr_legacy_food.csv')), ...buildUsdaFoods(load(fdDir, 'foundation_food.csv'))]

const json = JSON.stringify(foods)
const gz = gzipSync(json).length
mkdirSync('public/data', { recursive: true })
writeFileSync(OUT, json)

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`
console.log(`${foods.length} foods from ${srDir} + ${fdDir}`)
console.log(`${OUT}: ${mb(json.length)} raw, ${mb(gz)} gzipped`)
if (gz > MAX_GZIP_BYTES) {
  console.error(`Gzipped size is over the ${mb(MAX_GZIP_BYTES)} budget.`)
  process.exit(1)
}
