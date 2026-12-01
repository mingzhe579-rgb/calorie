// The tracked nutrient set (SPEC.md "Tracked nutrient set (v1)").
// Keyed by USDA FoodData Central nutrient ID; every food source maps onto these IDs.

export type NutrientId = number

export type Nutrient = { id: NutrientId; name: string; unit: 'kcal' | 'g' | 'mg' | 'µg' }

/** App-only ID: omega-3 has no single FDC nutrient, so it is ALA + EPA + DPA + DHA. */
export const OMEGA_3 = 9001

export const NUTRIENTS: readonly Nutrient[] = [
  { id: 1008, name: 'Energy', unit: 'kcal' },
  { id: 1003, name: 'Protein', unit: 'g' },
  { id: 1004, name: 'Fat', unit: 'g' },
  { id: 1258, name: 'Saturated fat', unit: 'g' },
  { id: 1005, name: 'Carbohydrate', unit: 'g' },
  { id: 2000, name: 'Sugars', unit: 'g' },
  { id: 1079, name: 'Fibre', unit: 'g' },
  { id: 1253, name: 'Cholesterol', unit: 'mg' },
  { id: 1093, name: 'Sodium', unit: 'mg' },
  { id: 1092, name: 'Potassium', unit: 'mg' },
  { id: 1087, name: 'Calcium', unit: 'mg' },
  { id: 1089, name: 'Iron', unit: 'mg' },
  { id: 1090, name: 'Magnesium', unit: 'mg' },
  { id: 1095, name: 'Zinc', unit: 'mg' },
  { id: 1091, name: 'Phosphorus', unit: 'mg' },
  { id: 1106, name: 'Vitamin A', unit: 'µg' }, // RAE
  { id: 1162, name: 'Vitamin C', unit: 'mg' },
  { id: 1114, name: 'Vitamin D', unit: 'µg' },
  { id: 1109, name: 'Vitamin E', unit: 'mg' }, // alpha-tocopherol
  { id: 1185, name: 'Vitamin K', unit: 'µg' }, // phylloquinone
  { id: 1165, name: 'Thiamin (B1)', unit: 'mg' },
  { id: 1166, name: 'Riboflavin (B2)', unit: 'mg' },
  { id: 1167, name: 'Niacin (B3)', unit: 'mg' },
  { id: 1175, name: 'Vitamin B6', unit: 'mg' },
  { id: 1178, name: 'Vitamin B12', unit: 'µg' },
  { id: 1190, name: 'Folate', unit: 'µg' }, // DFE
  { id: OMEGA_3, name: 'Omega-3', unit: 'g' },
]

/** Nutrient values per 100 g. `null` means no data, never zero. */
export type Per100g = Record<NutrientId, number | null>

export type Serving = { label: string; grams: number }

export type Food = {
  id: string // 'usda:171705', 'sg:1234'
  name: string
  source: 'usda' | 'sg' | 'off' | 'custom'
  per100g: Per100g
  servings: Serving[]
}
