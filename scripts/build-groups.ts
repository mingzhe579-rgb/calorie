// Data for runtime gap-filling (src/gapfill.ts): M9's food-group medians of nutrient per kcal,
// and each bundled food's group, so a food with no close match can borrow the median of its
// nearest bundled food's group. Run after data:usda and data:sg (npm run data:groups).
//
// Writes public/data/groups.json: { medians: { [group]: { [nutrientId]: perKcal } }, foods: { [foodId]: group } }.
// A group is a USDA category id, or a comma list for SG FoodID groups; "all" is every USDA food.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import type { Food } from '../src/nutrients'
import { medianPerKcal } from './estimate'
import { sgGroups, usdaCategories } from './food-groups'

const usda: Food[] = JSON.parse(readFileSync('public/data/usda.json', 'utf8'))
const sg: Food[] = JSON.parse(readFileSync('public/data/sg.json', 'utf8'))
const categoryOf = usdaCategories()
const sgOf = sgGroups()

const foods: Record<string, string> = {}
for (const f of usda) if (categoryOf.has(f.id)) foods[f.id] = String(categoryOf.get(f.id))
for (const f of sg) if (sgOf.get(f.id)?.length) foods[f.id] = sgOf.get(f.id)!.join(',')

const sig = (n: number) => Number(n.toPrecision(4))
const medians: Record<string, Record<number, number>> = {}
const compact = (m: ReturnType<typeof medianPerKcal>) => Object.fromEntries(Object.entries(m).filter(([, v]) => v != null).map(([k, v]) => [k, sig(v!)]))
medians.all = compact(medianPerKcal(usda.map((f) => f.per100g)))
for (const key of new Set(Object.values(foods))) {
  const ids = key.split(',').map(Number)
  medians[key] = compact(medianPerKcal(usda.filter((f) => ids.includes(categoryOf.get(f.id) ?? -1)).map((f) => f.per100g)))
}

const json = JSON.stringify({ medians, foods })
writeFileSync('public/data/groups.json', json)
console.log(`${Object.keys(medians).length} groups, ${Object.keys(foods).length} foods grouped`)
console.log(`public/data/groups.json: ${(json.length / 1024).toFixed(0)} KB raw, ${(gzipSync(json).length / 1024).toFixed(0)} KB gzipped`)
