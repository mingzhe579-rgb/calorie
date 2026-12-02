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

/**
 * A day's total for one nutrient. `value` sums measured values and, where a food's
 * value was missing, its estimate; `estimated` says whether any estimate went in.
 * `withData` counts entries with a measured or estimated value.
 */
export type Total = { value: number | null; withData: number; entries: number; estimated: boolean }

type Logged = { nutrients: Nutrients; estimated?: Nutrients }

export function dayTotals(entries: Logged[], ids: number[]): Record<number, Total> {
  const out: Record<number, Total> = {}
  for (const id of ids) {
    let value: number | null = null
    let withData = 0
    let estimated = false
    for (const e of entries) {
      const measured = e.nutrients[id]
      const v = measured ?? e.estimated?.[id] ?? null
      if (v == null) continue
      if (measured == null) estimated = true
      value = (value ?? 0) + v
      withData++
    }
    out[id] = { value: value === null ? null : round(value), withData, entries: entries.length, estimated }
  }
  return out
}
