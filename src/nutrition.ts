import type { Per100g } from './nutrients'

/** Nutrient amounts for a logged quantity, keyed like Per100g. `null` stays `null`. */
export type Nutrients = Per100g

const round = (n: number) => Math.round(n * 1000) / 1000

export function scaleNutrients(per100g: Per100g, grams: number): Nutrients {
  const out: Nutrients = {}
  for (const [id, v] of Object.entries(per100g)) out[Number(id)] = v === null ? null : round((v * grams) / 100)
  return out
}

/** Sum of one nutrient over entries; null when no entry has data for it. */
export function sumNutrient(entries: { nutrients: Nutrients }[], id: number): number | null {
  let total: number | null = null
  for (const e of entries) {
    const v = e.nutrients[id]
    if (v != null) total = (total ?? 0) + v
  }
  return total === null ? null : round(total)
}

export type Total = { value: number | null; withData: number; entries: number }

/** Per-nutrient day totals with data coverage: how many entries had a value. */
export function dayTotals(entries: { nutrients: Nutrients }[], ids: number[]): Record<number, Total> {
  const out: Record<number, Total> = {}
  for (const id of ids) {
    out[id] = {
      value: sumNutrient(entries, id),
      withData: entries.filter((e) => e.nutrients[id] != null).length,
      entries: entries.length,
    }
  }
  return out
}
