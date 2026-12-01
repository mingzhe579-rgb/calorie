import { describe, expect, it } from 'vitest'
import { cleanCode, fromOff, lookupBarcode, mapNutriments, validCode, type OffResponse } from './barcode'
import { OMEGA_3 } from './nutrients'

// Trimmed from real Open Food Facts v2 responses (December 2026).
const pringles: OffResponse = {
  status: 1,
  product: {
    product_name: 'pringles saucy bbq 134g',
    brands: 'Pringles',
    serving_size: '1 serving (25 g)',
    serving_quantity: 25,
    nutriments: { 'carbohydrates_100g': 64, 'energy-kcal_100g': 520, 'energy-kj_100g': 2241.2, 'energy_100g': 2241.2, 'fat_100g': 28, 'fiber_100g': 3.6, 'proteins_100g': 5.2, 'saturated-fat_100g': 12.4, 'sodium_100g': 0.552, 'sugars_100g': 5.6 },
  },
}
const mars: OffResponse = {
  status: 1,
  product: {
    product_name: 'Mars',
    brands: 'Mars, Mars Wrigley',
    serving_size: '100 g',
    serving_quantity: 100,
    nutriments: { 'calcium_100g': 0.158193, 'cholesterol_100g': 0.019251, 'energy-kcal_100g': 450, 'iron_100g': 0.001967, 'vitamin-a_100g': 4.9383e-5, 'vitamin-k_100g': 4.771e-6, 'sodium_100g': 0.168, 'proteins_100g': 4.04 },
  },
}
const fnDrink: OffResponse = { status: 1, product: { product_name: 'F&N', nutriments: {} } }

describe('mapNutriments', () => {
  it('converts OFF grams to mg and µg', () => {
    const p = mapNutriments(mars.product!.nutriments!)
    expect(p[1093]).toBe(168) // sodium 0.168 g → mg
    expect(p[1087]).toBe(158.193) // calcium
    expect(p[1253]).toBe(19.251) // cholesterol
    expect(p[1089]).toBe(1.967) // iron
    expect(p[1106]).toBe(49.383) // vitamin A → µg
    expect(p[1185]).toBe(4.771) // vitamin K → µg
    expect(p[1162]).toBeNull() // not reported
    expect(p[OMEGA_3]).toBeNull()
  })
  it('falls back to kJ for energy and salt for sodium', () => {
    const p = mapNutriments({ 'energy_100g': 418.4, 'salt_100g': 1 })
    expect(p[1008]).toBe(100)
    expect(p[1093]).toBe(400)
  })
})

describe('fromOff', () => {
  it('builds a cacheable food with its serving', () => {
    const r = fromOff('8886467100109', pringles, 1)
    expect(r.kind).toBe('found')
    if (r.kind !== 'found') return
    expect(r.food).toMatchObject({ id: 'off:8886467100109', name: 'pringles saucy bbq 134g', source: 'off', barcode: '8886467100109', servings: [{ label: '1 serving (25 g)', grams: 25 }] })
    expect(r.food.per100g[1008]).toBe(520)
  })
  it('names a product with its brand once', () => {
    const r = fromOff('5000159407236', mars)
    expect(r.kind === 'found' && r.food.name).toBe('Mars')
    expect(r.kind === 'found' && r.food.servings[0].label).toBe('1 serving') // "100 g" is just a weight
  })
  it('reports a product without a nutrition panel', () => {
    expect(fromOff('9556570312049', fnDrink)).toEqual({ kind: 'no-nutrition', name: 'F&N' })
  })
  it('reports an unknown code', () => {
    expect(fromOff('9556156040011', { status: 0 })).toEqual({ kind: 'not-found' })
  })
})

describe('lookupBarcode', () => {
  const saved: unknown[] = []
  const deps = (over = {}) => ({ cached: async () => undefined, fetchJson: async () => pringles, save: async (f: unknown) => saved.push(f), ...over })

  it('uses the cache before the network', async () => {
    let fetched = false
    const cachedFood = { id: 'off:1', name: 'Cached', source: 'off' as const, per100g: {}, servings: [] }
    const r = await lookupBarcode('1', deps({ cached: async () => cachedFood, fetchJson: async () => ((fetched = true), pringles) }))
    expect(r).toMatchObject({ kind: 'found', from: 'cache' })
    expect(fetched).toBe(false)
  })
  it('saves a product found online so a rescan works offline', async () => {
    const r = await lookupBarcode('8886467100109', deps())
    expect(r).toMatchObject({ kind: 'found', from: 'off' })
    expect(saved).toHaveLength(1)
  })
  it('reports offline when the request fails', async () => {
    expect(await lookupBarcode('123', deps({ fetchJson: async () => Promise.reject(new Error('offline')) }))).toEqual({ kind: 'offline' })
  })
})

describe('codes', () => {
  it('cleans and validates EAN/UPC codes', () => {
    expect(cleanCode(' 888 6467-100109 ')).toBe('8886467100109')
    expect(validCode('8886467100109')).toBe(true)
    expect(validCode('012345678905')).toBe(true) // UPC-A
    expect(validCode('12345')).toBe(false)
  })
})
