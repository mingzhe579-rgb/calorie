// One-time backfill: entries logged before runtime gap-filling have no estimates, so their
// gaps printed as ND. Estimate them from the entry's own snapshot (not today's food, which may
// have changed), exactly as at log time. Measured values are never changed.
import { db, type DiaryEntry } from './db'
import { loadFoods, type FoodDb } from './foods'
import { gapFill, loadGroups, type Groups } from './gapfill'
import { EPA_DHA, type Food } from './nutrients'
import { scaleNutrients, type Nutrients } from './nutrition'
import { isSupplement } from './supplements'

/** The estimates to store on an entry that has none, or undefined when there is nothing to add. */
export function entryEstimates(e: DiaryEntry, foods: FoodDb, groups: Groups): Nutrients | undefined {
  if (e.estimated && Object.keys(e.estimated).length) return undefined
  if (!(e.grams > 0)) return undefined
  const food: Food = {
    id: e.foodId,
    name: e.name,
    source: isSupplement(e.foodId) ? 'supplement' : (e.foodId.split(':')[0] as Food['source']), // 'supp:…' ids
    per100g: scaleNutrients(e.nutrients, 10000 / e.grams),
    servings: [],
  }
  const est = gapFill(food, foods, groups)
  return Object.keys(est).length ? scaleNutrients(est, e.grams) : undefined
}

export async function backfillEstimates() {
  if ((await db.settings.get('me'))?.estimatesBackfilled) return
  const [foods, groups] = await Promise.all([loadFoods(), loadGroups()])
  const entries = await db.diary.toArray()
  const updates = entries.flatMap((e) => {
    const estimated = entryEstimates(e, foods, groups)
    return estimated ? [{ key: e.id!, changes: { estimated } }] : []
  })
  await db.transaction('rw', db.diary, db.settings, async () => {
    if (updates.length) await db.diary.bulkUpdate(updates)
    if (!(await db.settings.update('me', { estimatesBackfilled: 1 }))) await db.settings.put({ id: 'me', estimatesBackfilled: 1 })
  })
}

/** The nutrients M17 added. Entries logged before it have none of these keys. */
export const M17_IDS = [1098, 1101, 1103, 1170, 1180, 1257, 1292, 1293, 1269, EPA_DHA, 1057, 1018, 1051]

const absent = (e: Pick<DiaryEntry, 'nutrients' | 'estimated'>, id: number) => e.nutrients[id] === undefined && e.estimated?.[id] === undefined

/**
 * Values for the M17 nutrients an entry doesn't have yet; never any other nutrient, and never a
 * key the entry already has. A bundled food (usda:/sg:) gives its measured values and estimates
 * as logging it today would; anything else (custom, OFF, recipe, Claude estimate) is gap-filled
 * from the entry's own snapshot; a supplement gets 0 (unlisted nutrients are 0, M15).
 */
export function m17Values(e: DiaryEntry, foods: FoodDb, groups: Groups): { nutrients: Nutrients; estimated: Nutrients } | undefined {
  const ids = M17_IDS.filter((id) => absent(e, id))
  if (!ids.length || !(e.grams > 0)) return undefined
  const nutrients: Nutrients = {}
  const estimated: Nutrients = {}
  if (isSupplement(e.foodId)) {
    for (const id of ids) nutrients[id] = 0
    return { nutrients, estimated }
  }
  const bundled = /^(usda|sg):/.test(e.foodId) ? foods.byId.get(e.foodId) : undefined
  const food: Food = bundled ?? {
    id: e.foodId,
    name: e.name,
    source: e.foodId.split(':')[0] as Food['source'],
    per100g: scaleNutrients(e.nutrients, 10000 / e.grams),
    servings: [],
  }
  const measured = bundled ? scaleNutrients(bundled.per100g, e.grams) : {}
  const est = scaleNutrients(gapFill(food, foods, groups), e.grams)
  for (const id of ids) {
    if (measured[id] != null) nutrients[id] = measured[id]
    else if (est[id] != null) estimated[id] = est[id]
  }
  return Object.keys(nutrients).length || Object.keys(estimated).length ? { nutrients, estimated } : undefined
}

/** Once (M17): add the new nutrients to old entries and saved supplements, without changing any value they have. */
export async function backfillM17() {
  if (((await db.settings.get('me'))?.nutrientsBackfilled ?? 0) >= 17) return
  const [foods, groups] = await Promise.all([loadFoods(), loadGroups()])
  const entries = await db.diary.toArray()
  const updates = entries.flatMap((e) => {
    const v = m17Values(e, foods, groups)
    if (!v) return []
    const changes: Partial<DiaryEntry> = { nutrients: { ...v.nutrients, ...e.nutrients } } // existing keys win
    if (Object.keys(v.estimated).length) changes.estimated = { ...v.estimated, ...e.estimated }
    return [{ key: e.id!, changes }]
  })
  const supplements = (await db.customFoods.toArray()).filter((f) => isSupplement(f))
  await db.transaction('rw', db.diary, db.customFoods, db.settings, async () => {
    if (updates.length) await db.diary.bulkUpdate(updates)
    for (const f of supplements) {
      const per100g = { ...f.per100g }
      for (const id of M17_IDS) per100g[id] ??= 0
      await db.customFoods.update(f.id, { per100g })
    }
    if (!(await db.settings.update('me', { nutrientsBackfilled: 17 }))) await db.settings.put({ id: 'me', nutrientsBackfilled: 17 })
  })
}
