import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { EPA_DHA, NUTRIENTS, type Food, type Per100g } from './nutrients'
import { buildFoodDb } from './foods'
import type { Groups } from './gapfill'
import { flagFor, targetsFor } from './targets'
import { analyte, refRange } from './labReport'
import { dayTotals } from './nutrition'
import { buildWeek } from './weekly'
import { mapNutriments } from './barcode'
import { db, type DiaryEntry } from './db'
import { makeSupplement } from './supplements'

// Made-up foods and logs; no real health data.
const blank = (): Per100g => Object.fromEntries(NUTRIENTS.map((n) => [n.id, null]))
const food = (id: string, name: string, values: Per100g, est100g?: Per100g): Food => ({ id, name, source: id.split(':')[0] as Food['source'], per100g: { ...blank(), ...values }, ...(est100g ? { est100g } : {}), servings: [] })
const bundled = [
  food('usda:1', 'Test egg, boiled', { 1008: 150, 1180: 290, 1103: 30, 1051: 75 }),
  food('sg:1', 'Test kopi', { 1008: 60, 1051: 88 }, { 1057: 33 }),
  food('usda:2', 'Test salmon', { 1008: 200, [EPA_DHA]: 1800, 1180: 90 }),
]
const foods = buildFoodDb(bundled)
const groups: Groups = { medians: { all: { 1180: 0.5, 1103: 0.1, 1057: 0, 1098: 1 } }, foods: {} }

vi.mock('./foods', async (orig) => ({ ...(await orig<typeof import('./foods')>()), loadFoods: async () => foods }))
vi.mock('./gapfill', async (orig) => ({ ...(await orig<typeof import('./gapfill')>()), loadGroups: async () => groups }))
const { m17Values, backfillM17, M17_IDS } = await import('./backfill')

const old = (over: Partial<DiaryEntry>): DiaryEntry => ({ date: '2026-12-01', meal: 'breakfast', foodId: 'usda:1', name: 'Test egg, boiled', grams: 100, quantity: 100, serving: null, nutrients: { 1008: 150 }, loggedAt: 1, ...over })

describe('M17 targets', () => {
  const male = targetsFor({ sex: 'male', birthYear: 1996 }, new Date('2026-12-01')).ranges
  const female = targetsFor({ sex: 'female', birthYear: 1996 }, new Date('2026-12-01')).ranges
  it('uses the table’s DRIs and limits', () => {
    expect(male[1098]).toEqual({ min: 900, max: 10000 })
    expect(male[1101]).toEqual({ min: 2.3, max: 11 })
    expect(male[1103]).toEqual({ min: 55, max: 400 })
    expect(male[1170]).toEqual({ min: 5 })
    expect(male[1180]).toEqual({ min: 550, max: 3500 })
    expect(male[1269]).toEqual({ min: 17 })
    expect(male[EPA_DHA]).toEqual({ min: 250 })
    expect(male[1057]).toEqual({ max: 400 })
    expect(female[1180].min).toBe(425)
    expect(female[1101].min).toBe(1.8)
    expect(female[1269].min).toBe(12)
  })
  it('gives no range, so never a flag, to mono and poly fat, alcohol and water', () => {
    for (const id of [1292, 1293, 1018, 1051]) expect(male[id]).toBeUndefined()
    expect(analyte({ value: 2000, withData: 1, entries: 1, estimated: false }, male[1051], 0)).toMatchObject({ flag: null, percent: null })
  })
  it('flags trans fat at 2 g, not only above it, judged on the value as printed', () => {
    expect(flagFor(1.9, male[1257])).toBeNull()
    expect(flagFor(2, male[1257])).toBe('H')
    expect(analyte({ value: 1.96, withData: 1, entries: 1, estimated: false }, male[1257], 1)).toMatchObject({ flag: 'H' }) // prints 2.0
    expect(refRange(male[1257])).toBe('(< 2)')
    expect(flagFor(400, male[1057])).toBeNull() // caffeine: over 400 mg
    expect(flagFor(401, male[1057])).toBe('H')
  })
})

describe('M17 backfill', () => {
  it('adds only the new IDs from a bundled food: measured values, then its estimates', () => {
    const egg = m17Values(old({ grams: 50 }), foods, groups)!
    expect(egg.nutrients[1180]).toBe(145)
    expect(egg.nutrients[1051]).toBe(37.5)
    expect(egg.nutrients[1008]).toBeUndefined() // not a new ID
    const kopi = m17Values(old({ foodId: 'sg:1', name: 'Test kopi', grams: 250 }), foods, groups)!
    expect(kopi.estimated[1057]).toBeCloseTo(82.5)
    expect(kopi.nutrients[1057]).toBeUndefined()
    for (const id of [...Object.keys(egg.nutrients), ...Object.keys(egg.estimated), ...Object.keys(kopi.estimated)]) expect(M17_IDS).toContain(Number(id))
  })
  it('never touches a key the entry already has, measured or estimated', () => {
    const v = m17Values(old({ nutrients: { 1008: 150, 1180: 1 }, estimated: { 1103: 2 } }), foods, groups)!
    expect(v.nutrients[1180]).toBeUndefined()
    expect(v.nutrients[1103]).toBeUndefined()
    expect(v.estimated[1103]).toBeUndefined()
  })
  it('gap-fills a custom food’s new IDs from its own snapshot, and gives supplements 0', () => {
    const custom = m17Values(old({ foodId: 'custom:x', name: 'Zqxv cake', grams: 100, nutrients: { 1008: 300 } }), foods, groups)!
    expect(custom.estimated[1180]).toBeCloseTo(150) // 0.5 per kcal × 300 kcal
    expect(Object.keys(custom.nutrients)).toEqual([])
    const supp = m17Values(old({ foodId: 'supp:1', name: 'Vitamin D', grams: 1, nutrients: { 1114: 25 } }), foods, groups)!
    expect(Object.values(supp.nutrients).every((v) => v === 0)).toBe(true)
    expect(Object.keys(supp.nutrients).length).toBe(M17_IDS.length)
  })
  it('runs once on the database, keeping every existing value and updating saved supplements', async () => {
    const before = old({ nutrients: { 1008: 150, 1003: 12.6, 1180: 5 }, estimated: { 1162: 0.1 } })
    const id = (await db.diary.add(before)) as number
    const supp = makeSupplement({ name: 'Old D3', unit: 'softgel', perUnit: { 1114: 25 } })
    for (const k of M17_IDS) delete supp.per100g[k] // saved before M17
    await db.customFoods.put(supp)

    await backfillM17()
    const after = (await db.diary.get(id))!
    expect(after.nutrients).toMatchObject({ 1008: 150, 1003: 12.6, 1180: 5 }) // unchanged
    expect(after.estimated?.[1162]).toBe(0.1)
    expect(after.nutrients[1103]).toBe(30) // added
    expect((await db.customFoods.get(supp.id))!.per100g[1180]).toBe(0)
    expect((await db.settings.get('me'))?.nutrientsBackfilled).toBe(17)

    await db.diary.update(id, { nutrients: { ...after.nutrients, 1103: 99 } })
    await backfillM17() // done already: nothing runs again
    expect((await db.diary.get(id))!.nutrients[1103]).toBe(99)
  })
})

describe('Open Food Facts (M17)', () => {
  it('maps trans, mono and poly fat, caffeine, alcohol, copper, selenium and manganese', () => {
    const p = mapNutriments({ 'trans-fat_100g': 0.2, 'monounsaturated-fat_100g': 3, 'polyunsaturated-fat_100g': 1.5, caffeine_100g: 0.032, alcohol_100g: 5, copper_100g: 0.0002, selenium_100g: 0.00001, manganese_100g: 0.0004 })
    expect([p[1257], p[1292], p[1293]]).toEqual([0.2, 3, 1.5])
    expect(p[1057]).toBe(32) // mg
    expect(p[1018]).toBeCloseTo(3.945) // 5 % vol
    expect(p[1098]).toBe(200) // µg
    expect(p[1103]).toBe(10) // µg
    expect(p[1101]).toBe(0.4) // mg
    expect(mapNutriments({ 'energy-kcal_100g': 10 })[1057]).toBeNull()
  })
})

describe('hidden report sections', () => {
  it('change no total, range or weekly flag', () => {
    const entries = [
      { date: '2026-11-23', name: 'Kopi', foodId: 'sg:1', meal: 'breakfast' as const, nutrients: { 1008: 150, 1057: 500, 1257: 3 }, loggedAt: 1 },
      { date: '2026-11-24', name: 'Kopi', foodId: 'sg:1', meal: 'breakfast' as const, nutrients: { 1008: 150, 1057: 500, 1257: 3 }, loggedAt: 2 },
    ]
    const profile = { sex: 'male' as const, birthYear: 1996, heightCm: 175, activityLevel: 1.375 }
    const shown = buildWeek('2026-11-23', entries, [], profile, '2026-11-29')
    const hidden = buildWeek('2026-11-23', entries, [], { ...profile, reportSections: { lipids: 'hidden', other: 'hidden' } } as typeof profile, '2026-11-29')
    expect(hidden.rows).toEqual(shown.rows)
    expect(shown.rows[1057].avg).toMatchObject({ flag: 'H' })
    expect(shown.rows[1257].range).toEqual({ max: 2, strictMax: true }) // averaged ranges keep the strict limit
    expect(dayTotals(entries, [1057])[1057].value).toBe(1000)
  })
})
