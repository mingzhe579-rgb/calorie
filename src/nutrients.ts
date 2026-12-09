// The tracked nutrient set (SPEC.md "Tracked nutrient set (v1)").
// Keyed by USDA FoodData Central nutrient ID; every food source maps onto these IDs.

export type NutrientId = number

export type Group = 'energy' | 'macro' | 'mineral' | 'vitamin'

export type Nutrient = {
  id: NutrientId
  name: string
  unit: 'kcal' | 'g' | 'mg' | 'µg'
  group: Group
  symbol: string // periodic-table tile symbol
  decimals: number // display precision
}

/** App-only ID: omega-3 has no single FDC nutrient, so it is ALA + EPA + DPA + DHA. */
export const OMEGA_3 = 9001

export const NUTRIENTS: readonly Nutrient[] = [
  { id: 1008, name: 'Energy', unit: 'kcal', group: 'energy', symbol: 'En', decimals: 0 },
  { id: 1003, name: 'Protein', unit: 'g', group: 'macro', symbol: 'Pr', decimals: 1 },
  { id: 1004, name: 'Fat', unit: 'g', group: 'macro', symbol: 'Ft', decimals: 1 },
  { id: 1258, name: 'Saturated fat', unit: 'g', group: 'macro', symbol: 'Sf', decimals: 1 },
  { id: 1005, name: 'Carbohydrate', unit: 'g', group: 'macro', symbol: 'Cb', decimals: 1 },
  { id: 2000, name: 'Sugars', unit: 'g', group: 'macro', symbol: 'Sg', decimals: 1 },
  { id: 1079, name: 'Fibre', unit: 'g', group: 'macro', symbol: 'Fb', decimals: 1 },
  { id: 1253, name: 'Cholesterol', unit: 'mg', group: 'macro', symbol: 'Ch', decimals: 0 },
  { id: 1093, name: 'Sodium', unit: 'mg', group: 'mineral', symbol: 'Na', decimals: 0 },
  { id: 1092, name: 'Potassium', unit: 'mg', group: 'mineral', symbol: 'K', decimals: 0 },
  { id: 1087, name: 'Calcium', unit: 'mg', group: 'mineral', symbol: 'Ca', decimals: 0 },
  { id: 1089, name: 'Iron', unit: 'mg', group: 'mineral', symbol: 'Fe', decimals: 1 },
  { id: 1090, name: 'Magnesium', unit: 'mg', group: 'mineral', symbol: 'Mg', decimals: 0 },
  { id: 1095, name: 'Zinc', unit: 'mg', group: 'mineral', symbol: 'Zn', decimals: 1 },
  { id: 1091, name: 'Phosphorus', unit: 'mg', group: 'mineral', symbol: 'P', decimals: 0 },
  { id: 1106, name: 'Vitamin A', unit: 'µg', group: 'vitamin', symbol: 'A', decimals: 0 }, // RAE
  { id: 1162, name: 'Vitamin C', unit: 'mg', group: 'vitamin', symbol: 'C', decimals: 0 },
  { id: 1114, name: 'Vitamin D', unit: 'µg', group: 'vitamin', symbol: 'D', decimals: 1 },
  { id: 1109, name: 'Vitamin E', unit: 'mg', group: 'vitamin', symbol: 'E', decimals: 1 }, // alpha-tocopherol
  { id: 1185, name: 'Vitamin K', unit: 'µg', group: 'vitamin', symbol: 'K₁', decimals: 0 }, // phylloquinone
  { id: 1165, name: 'Thiamin (B1)', unit: 'mg', group: 'vitamin', symbol: 'B1', decimals: 2 },
  { id: 1166, name: 'Riboflavin (B2)', unit: 'mg', group: 'vitamin', symbol: 'B2', decimals: 2 },
  { id: 1167, name: 'Niacin (B3)', unit: 'mg', group: 'vitamin', symbol: 'B3', decimals: 1 },
  { id: 1175, name: 'Vitamin B6', unit: 'mg', group: 'vitamin', symbol: 'B6', decimals: 2 },
  { id: 1178, name: 'Vitamin B12', unit: 'µg', group: 'vitamin', symbol: 'B12', decimals: 1 },
  { id: 1190, name: 'Folate', unit: 'µg', group: 'vitamin', symbol: 'B9', decimals: 0 }, // DFE
  { id: OMEGA_3, name: 'Omega-3', unit: 'g', group: 'macro', symbol: 'ω3', decimals: 2 },
]

/** Nutrient values per 100 g. `null` means no data, never zero. */
export type Per100g = Record<NutrientId, number | null>

export type Serving = { label: string; grams: number }

export type Food = {
  id: string // 'usda:171705', 'sg:1234'
  name: string
  source: 'usda' | 'sg' | 'off' | 'custom' | 'recipe' | 'supplement' | 'claude' // claude: a Claude estimate from a photo
  per100g: Per100g // measured values only
  est100g?: Per100g // estimates for nutrients the source left blank; never overlaps per100g
  servings: Serving[]
}
