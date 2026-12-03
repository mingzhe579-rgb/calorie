// Supplements (SPEC.md M15): custom foods entered per unit (a tablet, a capsule), logged in their
// own Diary section and counted in the day's totals.
import { NUTRIENTS, type Food, type Per100g } from './nutrients'
import { dayTotals, type Nutrients } from './nutrition'
import { SUPPLEMENT_UL } from './targets'
import type { CustomFood } from './db'

/**
 * A unit is stored as a nominal 1 g, so per-unit values sit in `per100g` × 100 and the usual
 * scaling works; the grams are never shown. Nutrients the label doesn't list are 0, not "no
 * data": a vitamin D tablet has no vitamin C, and a blank must not turn the day's total into ND.
 */
export const UNIT_GRAMS = 1

export const isSupplement = (f: Pick<Food, 'source'> | string) => (typeof f === 'string' ? f.startsWith('supp:') : f.source === 'supplement')

export function makeSupplement({ id, name, unit, perUnit, createdAt }: { id?: string; name: string; unit: string; perUnit: Record<number, number | null>; createdAt?: number }): CustomFood {
  const per100g: Per100g = {}
  for (const n of NUTRIENTS) per100g[n.id] = Math.round((perUnit[n.id] ?? 0) * 100 * 1000) / 1000
  return {
    id: id ?? `supp:${crypto.randomUUID()}`,
    name: name.trim(),
    source: 'supplement',
    per100g,
    servings: [{ label: `1 ${unit.trim() || 'tablet'}`, grams: UNIT_GRAMS }],
    createdAt: createdAt ?? Date.now(),
  }
}

/** A saved supplement's values per unit, for editing. */
export function perUnit(f: Food): Record<number, number> {
  const out: Record<number, number> = {}
  for (const n of NUTRIENTS) out[n.id] = Math.round(((f.per100g[n.id] ?? 0) * UNIT_GRAMS) / 100 * 1000) / 1000
  return out
}

export const unitOf = (f: Food) => f.servings[0]?.label.replace(/^1 /, '') ?? 'tablet'

type Logged = { foodId: string; nutrients: Nutrients; estimated?: Nutrients }

export type SupplementShare = { id: number; food: number; supplements: number; overLimit: number | null }

/**
 * Nutrients the supplements in these entries contribute to, with the food and supplement
 * amounts (divided by `days`, for a weekly daily average). `overLimit` is the supplement-only
 * upper limit when the supplement amount exceeds it.
 */
export function supplementShares(entries: Logged[], days = 1): SupplementShare[] {
  const supp = entries.filter((e) => isSupplement(e.foodId))
  if (!supp.length) return []
  const ids = NUTRIENTS.map((n) => n.id)
  const s = dayTotals(supp, ids)
  const f = dayTotals(entries.filter((e) => !isSupplement(e.foodId)), ids)
  return ids
    .filter((id) => (s[id].value ?? 0) > 0)
    .map((id) => {
      const supplements = (s[id].value ?? 0) / days
      const ul = SUPPLEMENT_UL[id]
      return { id, food: (f[id].value ?? 0) / days, supplements, overLimit: ul && supplements > ul.max ? ul.max : null }
    })
}
