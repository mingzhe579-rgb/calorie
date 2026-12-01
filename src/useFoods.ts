import { useEffect, useMemo, useState } from 'react'
import MiniSearch from 'minisearch'
import { useLiveQuery } from 'dexie-react-hooks'
import type { Food } from './nutrients'
import { db } from './db'
import { loadFoods, searchFoods } from './foods'
import { recipeToFood } from './custom'

type FoodDb = Awaited<ReturnType<typeof loadFoods>>

/**
 * Every food the app can log: bundled (USDA + SG FoodID), custom foods, and recipes
 * (computed from their ingredients on read, never stored as numbers).
 */
export function useFoods() {
  const [state, setState] = useState<{ bundled?: FoodDb; error?: boolean }>({})
  const load = () => {
    setState({})
    loadFoods().then((bundled) => setState({ bundled }), () => setState({ error: true }))
  }
  useEffect(load, [])

  const custom = useLiveQuery(() => db.customFoods.orderBy('name').toArray(), [])
  const recipeRows = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [])

  const value = useMemo(() => {
    const customMap = new Map<string, Food>((custom ?? []).map((f) => [f.id, f]))
    const base = (id: string) => customMap.get(id) ?? state.bundled?.byId.get(id)
    const recipes = (recipeRows ?? []).map((r) => recipeToFood(r, base))
    const recipeMap = new Map(recipes.map((f) => [f.id, f]))
    const lookup = (id: string) => base(id) ?? recipeMap.get(id)

    const mine = new MiniSearch<Food>({ fields: ['name'], idField: 'id', searchOptions: { prefix: true, combineWith: 'AND', fuzzy: 0.2 } })
    mine.addAll([...(custom ?? []), ...recipes])

    /** Custom foods and recipes first, then bundled foods. */
    const search = (query: string, { recipes: withRecipes = true } = {}) => {
      if (!query.trim()) return []
      const own = mine
        .search(query)
        .map((h) => lookup(h.id as string)!)
        .filter((f) => withRecipes || f.source !== 'recipe')
      return [...own, ...(state.bundled ? searchFoods(state.bundled, query) : [])]
    }

    return { ready: Boolean(state.bundled && custom && recipeRows), count: (state.bundled?.byId.size ?? 0) + customMap.size, custom: custom ?? [], recipes, recipeRows: recipeRows ?? [], lookup, search }
  }, [state.bundled, custom, recipeRows])

  return { ...value, error: state.error, retry: load }
}

/** Find any food by id, for editing an entry outside the hook (custom and recipe included). */
export async function resolveFood(id: string): Promise<Food | undefined> {
  const bundled = await loadFoods().catch(() => undefined)
  if (id.startsWith('recipe:')) {
    const r = await db.recipes.get(id.slice('recipe:'.length))
    if (!r) return undefined
    const custom = new Map((await db.customFoods.toArray()).map((f) => [f.id, f as Food]))
    return recipeToFood(r, (fid) => custom.get(fid) ?? bundled?.byId.get(fid))
  }
  return (await db.customFoods.get(id)) ?? bundled?.byId.get(id)
}
