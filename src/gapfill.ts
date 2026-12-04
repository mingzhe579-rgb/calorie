// Runtime gap-filling for foods without build-time estimates (custom foods, Open Food Facts
// products, recipes, USDA items): each missing nutrient is estimated from the closest bundled
// food that has it, scaled per kcal; with no close match, from the food-group median (M9) of
// the nearest bundled food. Measured values are never touched: estimates go to est100g only.
import { loadFoods, type FoodDb } from './foods'
import { NUTRIENTS, type Food, type Per100g } from './nutrients'

/** public/data/groups.json (scripts/build-groups.ts). */
export type Groups = { medians: Record<string, Record<number, number>>; foods: Record<string, string> }

let loadingGroups: Promise<Groups> | null = null

export function loadGroups(): Promise<Groups> {
  loadingGroups ??= fetch(import.meta.env.BASE_URL + 'data/groups.json').then((res) => {
    if (!res.ok) throw new Error(`Could not load groups.json (${res.status})`)
    return res.json() as Promise<Groups>
  })
  loadingGroups.catch(() => (loadingGroups = null))
  return loadingGroups
}

const round = (n: number) => Math.round(n * 1000) / 1000
const MIN_KCAL = 20 // per 100 g: ratios from near-zero-energy foods would blow up
const CLOSE = 5 // close matches to try per nutrient

const valueOf = (f: Food, id: number) => f.per100g[id] ?? f.est100g?.[id] ?? null

/**
 * The food's estimates per 100 g: its own (build-time) estimates, plus one for every nutrient
 * it has neither measured nor estimated. Supplements get none: an unlisted nutrient is 0.
 * Needs the food's energy (estimates scale per kcal); without it, nothing is added.
 */
export function gapFill(food: Food, db: FoodDb, groups: Groups): Per100g {
  const est: Per100g = { ...food.est100g }
  if (food.source === 'supplement') return est
  const missing = NUTRIENTS.filter((n) => n.id !== 1008 && food.per100g[n.id] == null && est[n.id] == null)
  const kcal = food.per100g[1008] ?? est[1008]
  const q = food.name.trim()
  if (!missing.length || kcal == null || !q) return est

  const fuzzy = (term: string) => (term.length > 4 ? 0.2 : false)
  const usable = (id: string) => {
    const f = db.byId.get(id)
    return f && f.id !== food.id && (f.per100g[1008] ?? 0) >= MIN_KCAL ? f : undefined
  }
  const hits = (combineWith: 'AND' | 'OR') =>
    db.index
      .search(q, { fuzzy, combineWith })
      .map((h) => usable(h.id as string))
      .filter((f): f is Food => f !== undefined)
  // A close match has every word of the name; otherwise the nearest food only picks the group.
  const close = hits('AND').slice(0, CLOSE)
  const nearest = close[0] ?? hits('OR')[0]
  const median = groups.medians[(nearest && groups.foods[nearest.id]) ?? 'all'] ?? groups.medians.all

  for (const { id } of missing) {
    const match = close.find((f) => valueOf(f, id) != null)
    const perKcal = match ? valueOf(match, id)! / match.per100g[1008]! : (median[id] ?? groups.medians.all[id])
    if (perKcal != null) est[id] = round(perKcal * kcal)
  }
  return est
}

/** est100g for logging `food`, gap-filled. Falls back to the food's own estimates if the data can't load. */
export async function estimatesFor(food: Food): Promise<Per100g | undefined> {
  try {
    const [db, groups] = await Promise.all([loadFoods(), loadGroups()])
    const est = gapFill(food, db, groups)
    return Object.keys(est).length ? est : undefined
  } catch {
    return food.est100g
  }
}
