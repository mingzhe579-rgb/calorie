// Estimating the micronutrients SG FoodID doesn't list (pure functions; estimate-sg.ts does I/O).
// Measured values are never touched: estimates only fill nutrients the source left null,
// and are stored apart from them (Food.est100g).
import { NUTRIENTS, type NutrientId, type Per100g } from '../src/nutrients'

const MACROS: { id: NutrientId; tol: (t: number) => number }[] = [
  { id: 1008, tol: (t) => Math.max(0.03 * t, 3) }, // energy: within 3% or 3 kcal
  { id: 1003, tol: (t) => Math.max(0.05 * t, 0.3) }, // protein
  { id: 1004, tol: (t) => Math.max(0.05 * t, 0.3) }, // fat
  { id: 1005, tol: (t) => Math.max(0.05 * t, 0.3) }, // carbohydrate
]

const round = (n: number) => Math.round(n * 1000) / 1000

/** Euclidean projection onto the probability simplex (x ≥ 0, Σx = 1). */
export function projectSimplex(v: number[]): number[] {
  const u = [...v].sort((a, b) => b - a)
  let css = 0
  let theta = 0
  for (let i = 0; i < u.length; i++) {
    css += u[i]
    const t = (css - 1) / (i + 1)
    if (u[i] - t > 0) theta = t
  }
  return v.map((x) => Math.max(x - theta, 0))
}

export type Part = { per100g: Per100g; grams: number; free?: boolean } // free: water/oil the fit may add

export type Fit = { x: number[]; k: number } // weight fractions, and evaporation factor k (≥ 1)

/** Cooking concentrates a dish as water evaporates; k > 1 scales the mix up by up to 1.6×. */
const K_MAX = 1.6

/**
 * Weight fractions (and evaporation) for a recipe whose energy, protein, fat and carbohydrate
 * per 100 g match the target, staying as close as possible to the recipe's own proportions.
 * Minimises Σ((k·m_j − t_j)/tol_j)² + Σ ridge_i (x_i − x0_i)² over the simplex with
 * accelerated projected gradient (FISTA), alternating with the closed-form best k.
 */
export function fitRecipe(parts: Part[], target: Per100g): Fit {
  const total = parts.reduce((s, p) => s + p.grams, 0) || 1
  const x0 = parts.map((p) => p.grams / total)
  const ridge = parts.map((p) => (p.free ? 0.2 : 1))
  const macros = MACROS.filter((m) => target[m.id] != null)
  const n = parts.map((p) => macros.map((m) => p.per100g[m.id] ?? 0))
  const t = macros.map((m) => target[m.id]!)
  const s = macros.map((m, j) => m.tol(t[j]))
  const mix = (x: number[]) => macros.map((_, j) => x.reduce((acc, xi, i) => acc + xi * n[i][j], 0))

  let x = projectSimplex(x0)
  let k = 1
  for (let round = 0; round < 6; round++) {
    // Lipschitz constant of the gradient: 2·λmax(AᵀA + diag(ridge)), by power iteration.
    const A = macros.map((_, j) => parts.map((_, i) => (k * n[i][j]) / s[j]))
    const H = (v: number[]) => v.map((_, i) => A.reduce((acc, row) => acc + row[i] * row.reduce((a, r, l) => a + r * v[l], 0), 0) + ridge[i] * v[i])
    let v = parts.map(() => 1)
    let lambda = 1
    for (let it = 0; it < 50; it++) {
      const w = H(v)
      lambda = Math.hypot(...w) / Math.hypot(...v)
      v = w.map((wi) => wi / Math.hypot(...w))
    }
    const step = 1 / (2 * lambda)
    const grad = (y: number[]) => {
      const m = mix(y)
      return y.map((yi, i) => m.reduce((acc, mj, j) => acc + (2 * k * (k * mj - t[j]) * n[i][j]) / s[j] ** 2, 0) + 2 * ridge[i] * (yi - x0[i]))
    }
    let y = [...x]
    let tk = 1
    for (let it = 0; it < 4000; it++) {
      const g = grad(y)
      const next = projectSimplex(y.map((yi, i) => yi - step * g[i]))
      const tNext = (1 + Math.sqrt(1 + 4 * tk * tk)) / 2
      y = next.map((xi, i) => xi + ((tk - 1) / tNext) * (xi - x[i]))
      x = next
      tk = tNext
    }
    // Best evaporation for these proportions, kept within 1…K_MAX.
    const m = mix(x)
    const num = m.reduce((acc, mj, j) => acc + (mj * t[j]) / s[j] ** 2, 0)
    const den = m.reduce((acc, mj, j) => acc + (mj * mj) / s[j] ** 2, 0)
    k = Math.min(K_MAX, Math.max(1, den ? num / den : 1))
  }
  return { x, k }
}

/** Nutrients per 100 g of the fitted dish; null where no ingredient has the nutrient. */
export function mixNutrients(parts: Part[], { x, k }: Fit): Per100g {
  const out: Per100g = {}
  for (const { id } of NUTRIENTS) {
    let sum = 0
    let any = false
    parts.forEach((p, i) => {
      const v = p.per100g[id]
      if (v != null) {
        sum += k * x[i] * v
        any = true
      }
    })
    out[id] = any ? round(sum) : null
  }
  return out
}

/** Median of nutrient ÷ energy over reference foods with at least 20 kcal per 100 g. */
export function medianPerKcal(foods: Per100g[]): Record<NutrientId, number | null> {
  const out: Record<NutrientId, number | null> = {}
  for (const { id } of NUTRIENTS) {
    const ratios = foods
      .filter((f) => (f[1008] ?? 0) >= 20 && f[id] != null)
      .map((f) => f[id]! / f[1008]!)
      .sort((a, b) => a - b)
    out[id] = ratios.length ? ratios[Math.floor(ratios.length / 2)] : null
  }
  return out
}

/**
 * Estimates for the nutrients `measured` lacks: from `primary` first (a fitted recipe),
 * then `perKcal × energy` (food-group median). Never includes a nutrient that was measured.
 */
export function fillEstimates(measured: Per100g, primary: Per100g | null, perKcal: Record<NutrientId, number | null> | null): Per100g {
  const est: Per100g = {}
  const kcal = measured[1008]
  for (const { id } of NUTRIENTS) {
    if (measured[id] != null || id === 1008) continue
    const fromRecipe = primary?.[id]
    if (fromRecipe != null) est[id] = round(fromRecipe)
    else if (perKcal?.[id] != null && kcal != null) est[id] = round(perKcal[id]! * kcal)
  }
  return est
}

/** How far the fitted mix's macros are from the target, as the worst relative error. */
export function fitError(parts: Part[], fit: Fit, target: Per100g): number {
  const m = mixNutrients(parts, fit)
  return Math.max(...MACROS.filter((k) => target[k.id] != null).map((k) => Math.abs((m[k.id] ?? 0) - target[k.id]!) / Math.max(target[k.id]!, k.id === 1008 ? 50 : 3)))
}
