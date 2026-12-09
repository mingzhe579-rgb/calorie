// Pure parsing for the SG FoodID (HPB) generic foods CSV export.
import { EPA_DHA, NUTRIENTS, OMEGA_3, type Food, type NutrientId, type Per100g, type Serving } from '../src/nutrients'
import type { Row } from './csv'

// SG FoodID column (without the _per100g suffix) → tracked ID, with a factor to our unit.
// Checked against known foods: vitamin D is in IU (canned salmon 580 ≈ 14.5 µg),
// omega-3 is EPA + DHA in mg (canned salmon 1077), vitamin A is µg RAE
// (boiled spinach 524 = 6288 µg β-carotene / 12), folicAcid is total folate in µg.
// Magnesium and niacin are not in SG FoodID, so they stay null.
// M17: selenium is in µg (raw Brazil nut 1917); trans, mono, poly fat and water in g.
const COLUMNS: Record<string, [NutrientId, number][]> = {
  energy: [[1008, 1]],
  protein: [[1003, 1]],
  fat: [[1004, 1]],
  saturatedFat: [[1258, 1]],
  carbohydrate: [[1005, 1]],
  sugar: [[2000, 1]],
  dietaryFibre: [[1079, 1]],
  cholesterol: [[1253, 1]],
  sodium: [[1093, 1]],
  potassium: [[1092, 1]],
  calcium: [[1087, 1]],
  iron: [[1089, 1]],
  zinc: [[1095, 1]],
  phosphorus: [[1091, 1]],
  vitA: [[1106, 1]],
  vitC: [[1162, 1]],
  vitD: [[1114, 1 / 40]], // IU → µg
  vitE: [[1109, 1]],
  vitK: [[1185, 1]],
  thiamine: [[1165, 1]],
  riboflavin: [[1166, 1]],
  vitB6: [[1175, 1]],
  vitB12: [[1178, 1]],
  folicAcid: [[1190, 1]],
  omega3EPADHA: [[OMEGA_3, 1 / 1000], [EPA_DHA, 1]], // omega-3: mg → g, EPA + DHA only (no ALA); EPA + DHA in mg
  transFat: [[1257, 1]],
  monounsaturatedFat: [[1292, 1]],
  polyunsaturatedFat: [[1293, 1]],
  selenium: [[1103, 1]],
  water: [[1051, 1]],
}

const round = (n: number) => Math.round(n * 1000) / 1000

/** Empty cells and the export's -1 code both mean no data. */
function value(cell: string | undefined): number | null {
  if (cell === undefined || cell.trim() === '') return null
  const n = Number(cell)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function sgNutrients(row: Row): Per100g {
  const out: Per100g = Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
  for (const [column, targets] of Object.entries(COLUMNS)) {
    const v = value(row[`${column}_per100g`])
    for (const [id, factor] of targets) out[id] = v === null ? null : round(v * factor)
  }
  return out
}

/**
 * Parses '1 plate(s) = 363g' or '1 teaspoon(s) = 5g, 1 cup(s) = 218g' into servings.
 * Weights are as served; nutrients are per 100 g of the edible part, so grams are
 * scaled by the edible portion (an apple: 130 g × 92% = 119.6 g eaten).
 * Drinks are given in ml and treated as 1 ml = 1 g.
 */
export function parsePortions(text: string, ediblePct: number): Serving[] {
  if (!text || text.trim() === '-') return []
  return text.split(/,\s*(?=\d)/).flatMap((part) => {
    const m = part.trim().match(/^(.+?)\s*=\s*([\d.]+)\s*(g|ml)$/i)
    if (!m) return []
    const label = m[1].replace(/\(s\)/g, '').replace(/\s+/g, ' ').trim()
    const amount = Number(m[2])
    const grams = round((amount * ediblePct) / 100)
    if (!(grams > 0)) return []
    // Add the volume to drink labels unless the label already states it: '1 glass (250ml)'.
    const statesVolume = new RegExp(`\\b${amount}\\s*ml\\b`, 'i').test(label)
    return [{ label: m[3].toLowerCase() === 'ml' && !statesVolume ? `${label} (${amount} ml)` : label, grams }]
  })
}

export function buildSgFoods(rows: Row[]): Food[] {
  return rows.map((r) => {
    const edible = value(r.ediblePortion) ?? 100
    return {
      id: `sg:${r.crId}`,
      name: r.name.trim(),
      source: 'sg',
      per100g: sgNutrients(r),
      servings: [...parsePortions(r.defaultPortion, edible), ...parsePortions(r.alternativePortions, edible)],
    }
  })
}
