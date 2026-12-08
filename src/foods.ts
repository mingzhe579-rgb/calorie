import MiniSearch from 'minisearch'
import type { Food } from './nutrients'

// Bundled foods (USDA + SG FoodID) and their offline search index, loaded once.

export type FoodDb = { byId: Map<string, Food>; index: MiniSearch<Food> }

let loading: Promise<FoodDb> | null = null

export function loadFoods(): Promise<FoodDb> {
  loading ??= (async () => {
    const files = ['data/sg.json', 'data/usda.json']
    const lists = await Promise.all(
      files.map(async (f) => {
        const res = await fetch(import.meta.env.BASE_URL + f)
        if (!res.ok) throw new Error(`Could not load ${f} (${res.status})`)
        return (await res.json()) as Food[]
      }),
    )
    return buildFoodDb(lists.flat())
  })()
  loading.catch(() => (loading = null)) // allow a retry after a failed fetch
  return loading
}

export function buildFoodDb(foods: Food[]): FoodDb {
  const index = new MiniSearch<Food>({ fields: ['name'], idField: 'id', searchOptions: { prefix: true, combineWith: 'AND' } })
  index.addAll(foods)
  return { byId: new Map(foods.map((f) => [f.id, f])), index }
}

export function searchFoods({ byId, index }: FoodDb, query: string, limit = 50): Food[] {
  const q = query.trim()
  if (!q) return []
  const fuzzy = (term: string) => (term.length > 4 ? 0.2 : false)
  let hits = index.search(q, { fuzzy })
  if (!hits.length) hits = index.search(q, { fuzzy, combineWith: 'OR' })
  return hits.slice(0, limit).map((h) => byId.get(h.id as string)!)
}

export const SOURCE_LABEL: Record<Food['source'], string> = { usda: 'USDA', sg: 'SG FoodID', off: 'Open Food Facts', custom: 'Custom', recipe: 'Recipe', supplement: 'Supplement', claude: 'Claude estimate' }
