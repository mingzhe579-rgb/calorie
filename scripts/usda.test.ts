import { describe, expect, it } from 'vitest'
import { readCsv } from './csv'
import { buildUsdaFoods, pickNutrients, portionLabel, type UsdaTables } from './usda'
import { NUTRIENTS, OMEGA_3 } from '../src/nutrients'

// Fixtures use the real FoodData Central CSV layout (every field quoted).
const food = readCsv(`"fdc_id","data_type","description","food_category_id","publication_date"
"173944","sr_legacy_food","Bananas, raw","9","2019-04-01"
"1105314","foundation_food","Bananas, ripe and slightly ripe, raw","9","2020-04-01"
"790991","foundation_food","Bananas, ripe and slightly ripe, raw","9","2020-04-01"
"2000001","sub_sample_food","BANANAS, SAMPLE 1","9","2020-04-01"
`)

const foodNutrient = readCsv(`"id","fdc_id","nutrient_id","amount","data_points","derivation_id","min","max","median","footnote","min_year_acquired"
"1","173944","1008","89","","","","","","",""
"2","173944","1003","1.09","","","","","","",""
"3","173944","1162","8.7","","","","","","",""
"4","173944","1114","0","","","","","","",""
"5","173944","1270","0.027","","","","","","",""
"6","1105314","2047","97","","","","","","",""
"7","1105314","2048","98","","","","","","",""
"8","1105314","1050","23","","","","","","",""
"9","1105314","1063","15.8","","","","","","",""
"10","1105314","1177","14","","","","","","",""
"11","1105314","1162","","","","","","","",""
"12","2000001","1008","999","","","","","","",""
`)

const foodPortion = readCsv(`"id","fdc_id","seq_num","amount","measure_unit_id","portion_description","modifier","gram_weight","data_points","footnote","min_year_acquired"
"1","173944","1","1","9999","","cup, sliced","150","","",""
"2","173944","2","1","9999","","medium (7"" to 7-7/8"" long)","118","","",""
"3","1105314","","2.0","1001","","","35.8","","",""
"4","1105314","","1.0","1001","","","0","","",""
`)

const measureUnit = readCsv(`"id","name"
"1001","tablespoon"
"9999","undetermined"
`)

const tables = (listing: string): UsdaTables => ({ listing: readCsv(listing), food, foodNutrient, foodPortion, measureUnit })
const sr = buildUsdaFoods(tables(`"fdc_id","NDB_number"\n"173944","9040"\n`))
const fd = buildUsdaFoods(tables(`"fdc_id","NDB_number","footnote"\n"1105314","9040",""\n`))

describe('buildUsdaFoods', () => {
  it('keeps only foods named in the dataset listing', () => {
    expect(sr.map((f) => f.id)).toEqual(['usda:173944'])
    expect(fd.map((f) => f.id)).toEqual(['usda:1105314']) // not the superseded 790991 or the sub-sample
  })

  it('parses quoted names containing commas', () => {
    expect(sr[0].name).toBe('Bananas, raw')
    expect(sr[0].source).toBe('usda')
  })

  it('outputs every tracked nutrient, with null for missing and 0 kept as 0', () => {
    const p = sr[0].per100g
    expect(Object.keys(p).map(Number).sort()).toEqual(NUTRIENTS.map((n) => n.id).sort())
    expect(p[1008]).toBe(89)
    expect(p[1003]).toBe(1.09)
    expect(p[1114]).toBe(0) // measured zero
    expect(p[1087]).toBeNull() // never reported
  })

  it('treats an empty amount as missing, not zero', () => {
    expect(fd[0].per100g[1162]).toBeNull()
  })

  it('falls back to Foundation equivalents for energy, carbs, sugars and folate', () => {
    const p = fd[0].per100g
    expect(p[1008]).toBe(97) // 2047 Atwater general before 2048 specific
    expect(p[1005]).toBe(23) // 1050 carbohydrate by summation
    expect(p[2000]).toBe(15.8) // 1063 sugars, total
    expect(p[1190]).toBe(14) // 1177 folate, total
  })

  it('labels SR Legacy portions from the modifier and Foundation portions from the unit', () => {
    expect(sr[0].servings).toEqual([
      { label: '1 cup, sliced', grams: 150 },
      { label: '1 medium (7" to 7-7/8" long)', grams: 118 },
    ])
    expect(fd[0].servings).toEqual([{ label: '2 tablespoon', grams: 35.8 }]) // 0 g portion dropped
  })
})

describe('pickNutrients', () => {
  it('sums omega-3 from ALA, EPA, DPA and DHA', () => {
    const p = pickNutrients(new Map([[1404, 0.1], [1278, 0.2], [1280, 0.05], [1272, 0.3]]))
    expect(p[OMEGA_3]).toBe(0.65)
  })

  it('uses undifferentiated 18:3 for ALA when 1404 is absent', () => {
    expect(pickNutrients(new Map([[1270, 0.027]]))[OMEGA_3]).toBe(0.027)
  })

  it('leaves omega-3 null when no part has data', () => {
    expect(pickNutrients(new Map([[1003, 1]]))[OMEGA_3]).toBeNull()
  })

  it('converts vitamin D from IU when only IU is reported', () => {
    expect(pickNutrients(new Map([[1110, 400]]))[1114]).toBe(10)
  })

  it('prefers the tracked ID over its fallback', () => {
    expect(pickNutrients(new Map([[1008, 50], [2047, 60]]))[1008]).toBe(50)
  })
})

describe('portionLabel', () => {
  it('drops trailing .0 and the "undetermined" unit', () => {
    expect(portionLabel({ amount: '1.0', portion_description: '', modifier: 'serving' }, 'undetermined')).toBe('1 serving')
  })
})
