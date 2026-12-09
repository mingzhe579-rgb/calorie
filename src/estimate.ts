// "Let Claude estimate" (SPEC.md M14): for a dish the database lacks, Claude breaks the photo's
// portion into ingredients with grams, and gives energy, protein, carbs, fat and fibre for each.
// Every other nutrient is gap-filled ingredient by ingredient from the bundled foods.
import type { CustomFood, DiaryEntry } from './db'
import type { FoodDb } from './foods'
import { gapFill, type Groups } from './gapfill'
import { NUTRIENTS, type Food, type Per100g } from './nutrients'

/** One ingredient of the portion; the nutrients are for its `grams`, not per 100 g. */
export type Ingredient = { name: string; grams: number; kcal: number; protein: number; carbs: number; fat: number; fibre: number }

/** The nutrients Claude gives, with their tracked-nutrient IDs. */
export const ESTIMATED = [
  { key: 'kcal', id: 1008, label: 'Energy', unit: 'kcal', decimals: 0 },
  { key: 'protein', id: 1003, label: 'Protein', unit: 'g', decimals: 1 },
  { key: 'carbs', id: 1005, label: 'Carbohydrate', unit: 'g', decimals: 1 },
  { key: 'fat', id: 1004, label: 'Fat', unit: 'g', decimals: 1 },
  { key: 'fibre', id: 1079, label: 'Fibre', unit: 'g', decimals: 1 },
] as const

export const CLAUDE_PREFIX = 'claude:'
export const isClaudeEstimate = (foodId: string) => foodId.startsWith(CLAUDE_PREFIX)

const MAX_INGREDIENTS = 12
const round = (n: number) => Math.round(n * 1000) / 1000

export const ESTIMATE_SCHEMA = {
  type: 'object',
  properties: {
    ingredients: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          grams: { type: 'number' },
          kcal: { type: 'number' },
          protein: { type: 'number' },
          carbs: { type: 'number' },
          fat: { type: 'number' },
          fibre: { type: 'number' },
        },
        required: ['name', 'grams', 'kcal', 'protein', 'carbs', 'fat', 'fibre'],
        additionalProperties: false,
      },
    },
  },
  required: ['ingredients'],
  additionalProperties: false,
} as const

export function estimatePrompt(dishName: string, grams: number): string {
  return `This photo shows "${dishName}"${grams ? `, a portion of about ${grams} g` : ''}, eaten in Singapore.
Break the portion in the photo into its ingredients as served: cooked weights (cooked rice, not raw rice), and include cooking oil, sauces, gravy and soup.
For each ingredient give:
- name: a plain food name a nutrition database would use (e.g. "white rice, cooked", "chicken thigh, steamed, with skin", "sesame oil").
- grams: its weight in this portion. ${grams ? `The grams must add up to ${grams}.` : 'Estimate the total weight of the portion from the photo.'}
- kcal, protein, carbs, fat, fibre: for those grams, not per 100 g. Protein, carbs, fat and fibre in grams.
At most ${MAX_INGREDIENTS} ingredients, largest first.`
}

/** Scale an ingredient to new grams, keeping its nutrients per gram. */
export function withGrams(ing: Ingredient, grams: number): Ingredient {
  const f = ing.grams > 0 ? grams / ing.grams : 0
  return { ...ing, grams, kcal: ing.kcal * f, protein: ing.protein * f, carbs: ing.carbs * f, fat: ing.fat * f, fibre: ing.fibre * f }
}

/**
 * Read Claude's JSON. Drops malformed ingredients, clamps negative nutrients to 0, and, when the
 * portion's weight is known, rescales the ingredients so their grams add up to it exactly.
 */
export function parseEstimate(text: string, totalGrams: number): Ingredient[] {
  let data: unknown
  try {
    data = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/g, ''))
  } catch {
    throw new Error('The reply wasn’t JSON.')
  }
  const list = (data as { ingredients?: unknown })?.ingredients
  if (!Array.isArray(list)) throw new Error('The reply had no ingredients.')
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0)
  const out: Ingredient[] = []
  for (const i of list as Record<string, unknown>[]) {
    if (!i || typeof i.name !== 'string' || !i.name.trim() || !(num(i.grams) > 0)) continue
    out.push({ name: i.name.trim(), grams: num(i.grams), kcal: num(i.kcal), protein: num(i.protein), carbs: num(i.carbs), fat: num(i.fat), fibre: num(i.fibre) })
    if (out.length === MAX_INGREDIENTS) break
  }
  if (!out.length) throw new Error('The reply had no ingredients.')
  const sum = out.reduce((s, i) => s + i.grams, 0)
  if (totalGrams > 0 && Math.abs(sum - totalGrams) > 0.5) return out.map((i) => withGrams(i, (i.grams * totalGrams) / sum))
  return out
}

/** The portion's weight and Claude's five nutrients, summed over the ingredients. */
export function ingredientTotals(ingredients: Ingredient[]) {
  const t = { grams: 0, kcal: 0, protein: 0, carbs: 0, fat: 0, fibre: 0 }
  for (const i of ingredients) for (const k of Object.keys(t) as (keyof typeof t)[]) t[k] += i[k]
  return t
}

/**
 * The dish as a reusable custom food tagged "Claude estimate": Claude's five nutrients per 100 g
 * in `per100g`, and every other nutrient in `est100g`, gap-filled for each ingredient by its own
 * name and summed (an ingredient with no estimate for a nutrient adds nothing). One serving is
 * the whole portion.
 */
export function estimateFood(name: string, ingredients: Ingredient[], db: FoodDb, groups: Groups, now = Date.now()): CustomFood {
  const parts = ingredients.filter((i) => i.grams > 0)
  const total = ingredientTotals(parts)
  const per100g: Per100g = Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
  for (const m of ESTIMATED) per100g[m.id] = round((total[m.key] * 100) / total.grams)

  const sums: Record<number, number> = {}
  for (const ing of parts) {
    const own: Per100g = Object.fromEntries(ESTIMATED.map((m) => [m.id, (ing[m.key] * 100) / ing.grams]))
    const food: Food = { id: `${CLAUDE_PREFIX}ingredient`, name: ing.name, source: 'claude', per100g: own, servings: [] }
    const est = gapFill(food, db, groups)
    for (const [id, v] of Object.entries(est)) if (v != null) sums[+id] = (sums[+id] ?? 0) + (v * ing.grams) / 100
  }
  const est100g: Per100g = {}
  for (const [id, v] of Object.entries(sums)) est100g[+id] = round((v * 100) / total.grams)

  return {
    id: `${CLAUDE_PREFIX}${crypto.randomUUID()}`,
    name: name.trim(),
    source: 'claude',
    per100g,
    ...(Object.keys(est100g).length ? { est100g } : {}),
    servings: [{ label: '1 portion', grams: round(total.grams) }],
    createdAt: now,
  }
}

/** For the lab report's "‡": the nutrients a Claude-estimated entry adds a value to, and those entries' names. */
export function claudeShares(entries: Pick<DiaryEntry, 'foodId' | 'name' | 'nutrients' | 'estimated'>[]) {
  const claude = entries.filter((e) => isClaudeEstimate(e.foodId))
  const ids = new Set(NUTRIENTS.filter((n) => claude.some((e) => (e.nutrients[n.id] ?? e.estimated?.[n.id]) != null)).map((n) => n.id))
  return { ids, names: [...new Set(claude.map((e) => e.name))] }
}
