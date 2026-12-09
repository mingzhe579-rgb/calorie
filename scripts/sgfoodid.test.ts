import { describe, expect, it } from 'vitest'
import { readCsv } from './csv'
import { buildSgFoods, parsePortions, sgNutrients } from './sgfoodid'
import { EPA_DHA, NUTRIENTS, OMEGA_3 } from '../src/nutrients'

// Trimmed to the columns the parser reads; the real export has ~90 more.
const rows = readCsv(`﻿crId,name,ediblePortion,defaultWeight,defaultPortion,alternativePortions,energy_per100g,protein_per100g,sodium_per100g,vitA_per100g,vitC_per100g,vitD_per100g,folicAcid_per100g,omega3EPADHA_per100g
D01,"Chicken rice, roasted",100,363,1 plate(s) = 363g,-,178,9.1,322,,,,,-1
D02,"Canned pink salmon, in brine (drained)",77,245,1 can(s) = 245g,-,138,23,381,20,0,580,4,1077
D03,Iced Kopi,100,400,1 regular cup(s) = 400ml,1 large cup(s) = 500ml,15,0.4,8,,-1,,,
`)
const [rice, salmon, kopi] = buildSgFoods(rows)

describe('buildSgFoods', () => {
  it('builds ids and names, including quoted names with commas', () => {
    expect(rice.id).toBe('sg:D01')
    expect(rice.name).toBe('Chicken rice, roasted')
    expect(rice.source).toBe('sg')
  })

  it('outputs every tracked nutrient, null where SG FoodID has no column or no value', () => {
    expect(Object.keys(rice.per100g).map(Number).sort()).toEqual(NUTRIENTS.map((n) => n.id).sort())
    expect(rice.per100g[1008]).toBe(178)
    expect(rice.per100g[1106]).toBeNull() // empty cell
    expect(rice.per100g[1090]).toBeNull() // magnesium is not in SG FoodID
  })

  it('treats the export’s -1 code as no data', () => {
    expect(rice.per100g[OMEGA_3]).toBeNull()
    expect(kopi.per100g[1162]).toBeNull()
  })

  it('keeps a measured zero as 0', () => {
    expect(salmon.per100g[1162]).toBe(0)
  })

  it('converts vitamin D from IU and omega-3 from mg', () => {
    expect(salmon.per100g[1114]).toBe(14.5)
    expect(salmon.per100g[OMEGA_3]).toBe(1.077)
  })

  it('scales serving weights to the edible portion', () => {
    expect(salmon.servings).toEqual([{ label: '1 can', grams: 188.65 }]) // 245 g × 77%
    expect(rice.servings).toEqual([{ label: '1 plate', grams: 363 }])
  })
})

describe('parsePortions', () => {
  it('reads several portions and keeps ml in the label', () => {
    expect(kopi.servings).toEqual([
      { label: '1 regular cup (400 ml)', grams: 400 },
      { label: '1 large cup (500 ml)', grams: 500 },
    ])
    expect(parsePortions('1 teaspoon(s) = 5g, 1 cup(s) = 218g', 100)).toEqual([
      { label: '1 teaspoon', grams: 5 },
      { label: '1 cup', grams: 218 },
    ])
  })

  it('does not repeat a volume the label already gives', () => {
    expect(parsePortions('1 small cup (150ml) = 150ml', 100)).toEqual([{ label: '1 small cup (150ml)', grams: 150 }])
  })

  it('keeps commas inside a portion name and ignores "-"', () => {
    expect(parsePortions('1 whole (small, peeled) = 45g', 100)).toEqual([{ label: '1 whole (small, peeled)', grams: 45 }])
    expect(parsePortions('-', 100)).toEqual([])
  })
})

describe('sgNutrients', () => {
  it('ignores columns outside the tracked set', () => {
    expect(sgNutrients({ selenium_per100g: '12' })[1008]).toBeNull()
  })
})

describe('M17 columns', () => {
  const [row] = buildSgFoods(
    readCsv(`crId,name,ediblePortion,defaultWeight,defaultPortion,alternativePortions,energy_per100g,omega3EPADHA_per100g,transFat_per100g,monounsaturatedFat_per100g,polyunsaturatedFat_per100g,selenium_per100g,water_per100g
D09,Test fish,100,100,-,-,150,1077,0.1,4,2.5,40,70
`),
  )
  it('maps trans, mono and poly fat, selenium and water, and EPA + DHA in mg next to omega-3', () => {
    expect([row.per100g[1257], row.per100g[1292], row.per100g[1293], row.per100g[1103], row.per100g[1051]]).toEqual([0.1, 4, 2.5, 40, 70])
    expect(row.per100g[EPA_DHA]).toBe(1077)
    expect(row.per100g[OMEGA_3]).toBe(1.077) // unchanged
    expect(row.per100g[1057]).toBeNull() // no caffeine column
  })
})
