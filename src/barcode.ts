// Barcode lookup: the local cache first, then the Open Food Facts v2 product API.
// OFF reports every nutriment "_100g" value in grams (energy in kcal/kJ), so
// mg and µg nutrients are scaled here. Values are per 100 g (or 100 ml for drinks).
import { NUTRIENTS, OMEGA_3, type Food, type NutrientId, type Per100g } from './nutrients'
import type { CustomFood } from './db'

const MG = 1000
const UG = 1_000_000

// [OFF key, tracked id, factor from OFF's unit to ours]
const MAP: [string, NutrientId, number][] = [
  ['proteins', 1003, 1],
  ['fat', 1004, 1],
  ['saturated-fat', 1258, 1],
  ['carbohydrates', 1005, 1],
  ['sugars', 2000, 1],
  ['fiber', 1079, 1],
  ['cholesterol', 1253, MG],
  ['potassium', 1092, MG],
  ['calcium', 1087, MG],
  ['iron', 1089, MG],
  ['magnesium', 1090, MG],
  ['zinc', 1095, MG],
  ['phosphorus', 1091, MG],
  ['vitamin-a', 1106, UG],
  ['vitamin-c', 1162, MG],
  ['vitamin-d', 1114, UG],
  ['vitamin-e', 1109, MG],
  ['vitamin-k', 1185, UG],
  ['vitamin-b1', 1165, MG],
  ['vitamin-b2', 1166, MG],
  ['vitamin-pp', 1167, MG],
  ['vitamin-b6', 1175, MG],
  ['vitamin-b12', 1178, UG],
  ['omega-3-fat', OMEGA_3, 1],
  // M17
  ['trans-fat', 1257, 1],
  ['monounsaturated-fat', 1292, 1],
  ['polyunsaturated-fat', 1293, 1],
  ['caffeine', 1057, MG],
  ['alcohol', 1018, 0.789], // OFF gives % vol; × ethanol's density 0.789 ≈ g per 100 ml (100 g of a drink)
  ['copper', 1098, UG],
  ['selenium', 1103, UG],
  ['manganese', 1101, MG],
]

type Nutriments = Record<string, number | string | undefined>
export type OffResponse = {
  status?: number
  product?: {
    product_name?: string
    product_name_en?: string
    brands?: string
    serving_size?: string
    serving_quantity?: number | string
    nutriments?: Nutriments
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000

function num(n: Nutriments, key: string): number | null {
  const v = n[`${key}_100g`]
  const x = typeof v === 'string' ? Number(v) : v
  return typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : null
}

export function mapNutriments(n: Nutriments): Per100g {
  const out: Per100g = Object.fromEntries(NUTRIENTS.map((x) => [x.id, null]))
  // Energy: kcal if given, else kJ ÷ 4.184.
  const kcal = num(n, 'energy-kcal')
  const kj = num(n, 'energy-kj') ?? num(n, 'energy')
  out[1008] = kcal ?? (kj === null ? null : round(kj / 4.184))
  for (const [key, id, factor] of MAP) {
    const v = num(n, key)
    if (v !== null) out[id] = round(v * factor)
  }
  // Sodium: given directly, else from salt (salt = sodium × 2.5).
  const sodium = num(n, 'sodium')
  const salt = num(n, 'salt')
  out[1093] = sodium !== null ? round(sodium * MG) : salt !== null ? round((salt / 2.5) * MG) : null
  const folate = num(n, 'vitamin-b9') ?? num(n, 'folates')
  out[1190] = folate === null ? null : round(folate * UG)
  return out
}

export function productName(p: NonNullable<OffResponse['product']>): string {
  const name = (p.product_name_en || p.product_name || '').trim()
  const brand = (p.brands ?? '').split(',')[0].trim()
  if (!name) return brand
  return brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${name}` : name
}

export type Lookup =
  | { kind: 'found'; food: CustomFood; from: 'cache' | 'off' }
  | { kind: 'no-nutrition'; name: string } // on OFF, but without a nutrition panel
  | { kind: 'not-found' }
  | { kind: 'offline' }

/** OFF JSON → a cacheable food, or why it can't be one. */
export function fromOff(code: string, json: OffResponse, now = Date.now()): Lookup {
  if (json.status !== 1 || !json.product) return { kind: 'not-found' }
  const p = json.product
  const per100g = mapNutriments(p.nutriments ?? {})
  const name = productName(p)
  if ([1008, 1003, 1004, 1005].every((id) => per100g[id] === null)) return { kind: 'no-nutrition', name }
  const qty = Number(p.serving_quantity)
  const size = (p.serving_size ?? '').trim()
  // A bare weight like "27.6 g" makes a poor label; call it a serving.
  const label = !size || /^[\d.,]+\s*(g|ml)$/i.test(size) ? '1 serving' : size
  return {
    kind: 'found',
    from: 'off',
    food: {
      id: `off:${code}`,
      name: name || `Product ${code}`,
      source: 'off',
      per100g,
      servings: qty > 0 ? [{ label, grams: round(qty) }] : [],
      barcode: code,
      createdAt: now,
    },
  }
}

export const cleanCode = (raw: string) => raw.replace(/\D/g, '')
export const validCode = (code: string) => /^\d{8}$|^\d{12,14}$/.test(code)

export const offUrl = (code: string) =>
  `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,serving_size,serving_quantity,nutriments`

/** Cache first, then OFF. A found OFF product is saved so a rescan works offline. */
export async function lookupBarcode(
  code: string,
  deps: {
    cached: (code: string) => Promise<Food | undefined>
    fetchJson: (url: string) => Promise<OffResponse>
    save: (food: CustomFood) => Promise<unknown>
  },
): Promise<Lookup> {
  const hit = await deps.cached(code)
  if (hit) return { kind: 'found', food: hit as CustomFood, from: 'cache' }
  let json: OffResponse
  try {
    json = await deps.fetchJson(offUrl(code))
  } catch {
    return { kind: 'offline' }
  }
  const result = fromOff(code, json)
  if (result.kind === 'found') await deps.save(result.food)
  return result
}

