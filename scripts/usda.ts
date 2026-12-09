// Pure parsing for USDA FoodData Central CSVs (SR Legacy + Foundation).
// build-usda.ts does the file I/O; this module is what the tests exercise.
import { EPA_DHA, NUTRIENTS, OMEGA_3, type Food, type Per100g, type Serving } from '../src/nutrients'
import type { Row } from './csv'

export type UsdaTables = {
  /** sr_legacy_food.csv or foundation_food.csv: the dataset's current food list. */
  listing: Row[]
  food: Row[]
  foodNutrient: Row[]
  foodPortion: Row[]
  measureUnit: Row[]
}

/** Nutrient amounts for one food, keyed by FDC nutrient ID. */
type Amounts = Map<number, number>

const first = (a: Amounts, ...ids: number[]) => {
  for (const id of ids) if (a.has(id)) return a.get(id)!
  return null
}

// Where the tracked ID is missing, fall back to an equivalent FDC nutrient.
// Foundation foods often report energy as Atwater factors, carbs by summation,
// sugars as 1063 and folate only as a total.
const fallbacks: Record<number, (a: Amounts) => number | null> = {
  1008: (a) => first(a, 1008, 2047, 2048),
  1005: (a) => first(a, 1005, 1050),
  2000: (a) => first(a, 2000, 1063),
  1190: (a) => first(a, 1190, 1177),
  1114: (a) => (a.has(1114) ? a.get(1114)! : a.has(1110) ? a.get(1110)! / 40 : null), // IU → µg
  [OMEGA_3]: (a) => {
    // ALA (or undifferentiated 18:3 in older SR Legacy rows) + EPA + DPA + DHA
    const parts = [first(a, 1404, 1270), first(a, 1278), first(a, 1280), first(a, 1272)]
    return parts.every((p) => p === null) ? null : parts.reduce<number>((s, p) => s + (p ?? 0), 0)
  },
  // M17
  1098: (a) => (a.has(1098) ? a.get(1098)! * 1000 : null), // copper: mg → µg
  1269: (a) => first(a, 1269, 1316), // omega-6: 18:2, or Foundation's 18:2 n-6 c,c
  [EPA_DHA]: (a) => {
    const parts = [first(a, 1278), first(a, 1272)] // EPA, DHA in g
    return parts.every((p) => p === null) ? null : parts.reduce<number>((s, p) => s + (p ?? 0), 0) * 1000
  },
}

const round = (n: number) => Math.round(n * 1000) / 1000

export function pickNutrients(a: Amounts): Per100g {
  const out: Per100g = {}
  for (const { id } of NUTRIENTS) {
    const v = fallbacks[id] ? fallbacks[id](a) : first(a, id)
    out[id] = v === null ? null : round(v)
  }
  return out
}

const fmtAmount = (s: string) => String(Number(s))

/** '1 cup, sliced' (SR Legacy keeps the unit in `modifier`) or '2 tablespoon' (Foundation). */
export function portionLabel(p: Row, unitName: string | undefined): string {
  const unit = unitName && unitName !== 'undetermined' ? unitName : ''
  const parts = [p.amount ? fmtAmount(p.amount) : '', unit, p.portion_description, p.modifier]
  return parts.map((s) => s?.trim()).filter(Boolean).join(' ').replace(/ ,/g, ',')
}

export function buildUsdaFoods(t: UsdaTables): Food[] {
  // food.csv also holds samples and superseded versions; the listing names the current foods.
  const listed = new Set(t.listing.map((r) => r.fdc_id))
  const foods = t.food.filter((f) => listed.has(f.fdc_id))
  const ids = new Set(foods.map((f) => f.fdc_id))

  const amounts = new Map<string, Amounts>()
  for (const r of t.foodNutrient) {
    if (!ids.has(r.fdc_id) || r.amount === '') continue
    const a = amounts.get(r.fdc_id) ?? new Map()
    a.set(Number(r.nutrient_id), Number(r.amount))
    amounts.set(r.fdc_id, a)
  }

  const units = new Map(t.measureUnit.map((u) => [u.id, u.name]))
  const servings = new Map<string, Serving[]>()
  for (const p of t.foodPortion) {
    const grams = Number(p.gram_weight)
    if (!ids.has(p.fdc_id) || !(grams > 0)) continue
    const list = servings.get(p.fdc_id) ?? []
    list.push({ label: portionLabel(p, units.get(p.measure_unit_id)), grams: round(grams) })
    servings.set(p.fdc_id, list)
  }

  return foods.map((f) => ({
    id: `usda:${f.fdc_id}`,
    name: f.description,
    source: 'usda',
    per100g: pickNutrients(amounts.get(f.fdc_id) ?? new Map()),
    servings: servings.get(f.fdc_id) ?? [],
  }))
}
