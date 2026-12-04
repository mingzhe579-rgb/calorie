// One-time backfill: entries logged before runtime gap-filling have no estimates, so their
// gaps printed as ND. Estimate them from the entry's own snapshot (not today's food, which may
// have changed), exactly as at log time. Measured values are never changed.
import { db, type DiaryEntry } from './db'
import { loadFoods, type FoodDb } from './foods'
import { gapFill, loadGroups, type Groups } from './gapfill'
import type { Food } from './nutrients'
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
