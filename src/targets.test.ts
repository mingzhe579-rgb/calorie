import { describe, expect, it } from 'vitest'
import { bmr, driTargets, energyTarget, flagFor, percentOf, targetsFor } from './targets'
import { OMEGA_3 } from './nutrients'

const now = new Date(2026, 11, 1)
const man = { sex: 'male' as const, birthYear: 1996, heightCm: 175, weightKg: 70, activityLevel: 1.375 }

describe('energy', () => {
  it('uses Mifflin–St Jeor', () => {
    // 10×70 + 6.25×175 − 5×30 + 5 = 1648.75
    expect(bmr(man, now)).toBe(1648.75)
    expect(bmr({ ...man, sex: 'female' }, now)).toBe(1482.75)
  })
  it('multiplies by activity and applies the goal', () => {
    expect(energyTarget(man, now)).toBe(2267)
    expect(energyTarget({ ...man, goal: { kind: 'lose', kcalPerDay: 300 } }, now)).toBe(1967)
  })
  it('is null until the profile is complete', () => {
    expect(energyTarget({ ...man, weightKg: undefined }, now)).toBeNull()
  })
})

describe('DRI targets', () => {
  it('looks values up by sex and age band', () => {
    expect(driTargets('female', 30)[1089]).toEqual({ min: 18, max: 45 })
    expect(driTargets('female', 55)[1089]).toEqual({ min: 8, max: 45 })
    expect(driTargets('male', 30)[1087]).toEqual({ min: 1000, max: 2500 })
    expect(driTargets('male', 75)[1087]).toEqual({ min: 1200, max: 2000 })
    expect(driTargets('male', 30)[OMEGA_3]).toEqual({ min: 1.6 })
  })
  it('only applies upper limits that cover food intake', () => {
    const t = driTargets('male', 30)
    for (const id of [1106, 1190, 1090, 1167, 1109]) expect(t[id].max).toBeUndefined()
    expect(t[1093]).toEqual({ max: 2000 }) // HPB sodium limit
    expect(t[1253]).toEqual({ max: 300 }) // HPB cholesterol limit
  })
})

describe('targetsFor', () => {
  it('derives protein from weight and fat ranges from energy', () => {
    const t = targetsFor(man, now)
    expect(t.ranges[1003]).toEqual({ min: 56 })
    expect(t.ranges[1004]).toEqual({ min: 50, max: 88 }) // 20–35% of 2267 kcal
    expect(t.ranges[1258]).toEqual({ max: 25 })
    expect(t.ranges[2000]).toEqual({ max: 57 }) // sugars < 10% of 2267 kcal at 4 kcal/g
  })
  it('lets overrides replace a target', () => {
    expect(targetsFor({ ...man, targetOverrides: { 1093: { max: 1800 } } }, now).ranges[1093]).toEqual({ max: 1800 })
  })
  it('has no ranges without sex and birth year', () => {
    expect(targetsFor({}, now)).toEqual({ energy: null, ranges: {}, complete: false })
  })
})

describe('flags and percent', () => {
  it('flags L under the minimum and H over the maximum', () => {
    expect(flagFor(5, { min: 8, max: 45 })).toBe('L')
    expect(flagFor(20, { min: 8, max: 45 })).toBeNull()
    expect(flagFor(50, { min: 8, max: 45 })).toBe('H')
    expect(flagFor(30, { max: 25 })).toBe('H')
    expect(flagFor(3, undefined)).toBeNull()
  })
  it('measures against the minimum, or the limit when only a limit exists', () => {
    expect(percentOf(4, { min: 8 })).toBe(50)
    expect(percentOf(20, { max: 25 })).toBe(80)
    expect(percentOf(5, undefined)).toBeNull()
  })
})

import { exerciseKcal } from './targets'

describe('exercise and the day', () => {
  it('computes exercise energy with net MET: (MET − 1) × kg × hours', () => {
    expect(exerciseKcal(9.8, 70, 30)).toBe(308) // 8.8 × 70 × 0.5
    expect(exerciseKcal(4.3, 65, 45)).toBe(161) // 3.3 × 65 × 0.75 = 160.9
    expect(exerciseKcal(10, 70, 90)).toBe(945) // a 23–25 km/h ride: 9 × 70 × 1.5
  })
  it('adds the day’s exercise and uses the day’s weight', () => {
    expect(targetsFor(man, now, { exerciseKcal: 343 }).energy).toBe(2267 + 343)
    // 72 kg: BMR 1668.75 × 1.375 = 2294.53 → 2295; protein 0.8 × 72
    const t = targetsFor(man, now, { weightKg: 72 })
    expect(t.energy).toBe(2295)
    expect(t.ranges[1003]).toEqual({ min: 58 })
  })
})

describe('energyTarget with measured maintenance', () => {
  it('is measured maintenance ± goal, instead of the formula', () => {
    const p = { sex: 'male' as const, birthYear: 1996, heightCm: 175, weightKg: 70, activityLevel: 1.375, goal: { kind: 'lose' as const, kcalPerDay: 300 } }
    expect(energyTarget(p, new Date(2026, 11, 1), 0, 2450)).toBe(2150)
    expect(energyTarget(p, new Date(2026, 11, 1))).not.toBe(2150)
  })
})
