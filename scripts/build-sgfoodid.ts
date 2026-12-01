// Builds public/data/sg.json from the SG FoodID generic foods CSV in data-raw/sgfoodid/.
//
// Export the generic foods list as CSV from the SG FoodID search tool
// (https://www.hpb.gov.sg/healthy-living/food-and-beverage/sgfoodid/) and save it as
// data-raw/sgfoodid/sgfoodid_generic_foods.csv. Its terms of use require a visible
// source credit and link in the app (About screen, M8).
//
// Run: npm run data:sg
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { readCsv } from './csv'
import { buildSgFoods } from './sgfoodid'

const IN = 'data-raw/sgfoodid/sgfoodid_generic_foods.csv'
const OUT = 'public/data/sg.json'

const foods = buildSgFoods(readCsv(readFileSync(IN)))
const json = JSON.stringify(foods)
mkdirSync('public/data', { recursive: true })
writeFileSync(OUT, json)

const mb = (n: number) => `${(n / 1024 / 1024).toFixed(2)} MB`
console.log(`${foods.length} foods from ${IN}`)
console.log(`${OUT}: ${mb(json.length)} raw, ${mb(gzipSync(json).length)} gzipped`)
